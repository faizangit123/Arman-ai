import asyncio
from time import monotonic
from .schemas import Command
from .cloud import account
from .config import settings

from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import select

from backend.skills.base import Context
from .database import Conversation, PendingApproval, SystemState, UserProfile
from .llm import Call
from .logger import activity

QUICK = {"youtube": {}, "food_search": {}, "reminders": {"action": "list"}}


class AgentOrchestrator:
    def __init__(self, sessions, provider, registry, events):
        self.sessions, self.provider, self.registry, self.events = (
            sessions,
            provider,
            registry,
            events,
        )
        self.lock = asyncio.Lock()
        self.tasks = {}

    async def check_pause(self, db):
        if (await db.get(SystemState, 1)).paused:
            raise HTTPException(409, "Arman is paused.")

    async def submit(self, user, command):
        async with self.lock, self.sessions() as db:
            await self.check_pause(db)
            active = await db.scalar(
                select(Conversation.id)
                .where(
                    Conversation.user_id == user.id,
                    Conversation.state.in_(["THINKING", "EXECUTING"]),
                )
                .limit(1)
            )
            if active:
                raise HTTPException(409, "Wait for your current command to finish.")
            context = ""
            if command.previous_request_id and not command.quick:
                previous = await db.scalar(
                    select(Conversation).where(
                        Conversation.user_id == user.id,
                        Conversation.id == command.previous_request_id,
                    )
                )
                if previous is None:
                    raise HTTPException(404, "Previous request not found.")
                context = (
                    f"Previous request for context: {previous.command}\nArman's previous response: "
                    f"{previous.response[:5000]}\nWorkbook ID from previous result: "
                    f"{(previous.result or {}).get('data',{}).get('workbook_id','')}\nCurrent user request: {command.text}"
                )
            run = Conversation(user_id=user.id, command=command.text)
            db.add(run)
            await db.flush()
            activity(db, run, "Command received")
            await db.commit()
            task = asyncio.create_task(self.work(user.id, run.id, command, context))
            self.tasks[run.id] = task
            task.add_done_callback(lambda _: self.tasks.pop(run.id, None))
            self.notify(run)
            return run.id

    def notify(self, run, **extra):
        self.events.publish(
            run.user_id, dict(type="run", run_id=run.id, state=run.state, **extra)
        )

    async def finish(
        self, run_id, state, message, error_type="", skill_name="", latency_ms=0
    ):
        async with self.sessions() as db:
            run = await db.get(Conversation, run_id)
            if run.state in {"COMPLETED", "AWAITING_APPROVAL", "ERROR"}:
                return
            run.state, run.response = state, message
            activity(
                db,
                run,
                "Completed"
                if state == "COMPLETED"
                else (f"Failed ({error_type})" if error_type else "Stopped"),
                skill_name,
                latency_ms,
            )
            await db.commit()
            self.notify(run)

    async def work(self, uid, run_id, command, next_context="", start_step=0):
        skill_name, started = "", monotonic()
        try:
            async with self.sessions() as db:
                user = await db.get(UserProfile, uid)
            history, results = (
                {
                    "text": next_context or command.text,
                    "on_text": lambda text: self.events.publish(
                        uid, {"type": "response", "run_id": run_id, "text": text}
                    ),
                },
                [],
            )
            automatic_actions = set()
            for step in range(start_step, 8):
                if command.quick:
                    calls = [Call(command.quick, QUICK[command.quick])]
                else:
                    turn = await asyncio.wait_for(
                        self.provider.step(
                            history, self.registry.get_tools_for_llm(user), results
                        ),
                        100,
                    )
                    if not turn.calls:
                        await self.finish(run_id, "COMPLETED", turn.text or "Done.")
                        return
                    calls = turn.calls
                if len(calls) != 1:
                    raise ValueError("Please request one action at a time.")
                call = calls[0]
                skill_name = call.name if call.name in self.registry.skills else ""
                async with self.lock, self.sessions() as db:
                    await self.check_pause(db)
                    user = await db.get(UserProfile, uid)
                    skill = self.registry.require(call.name, user)
                    fields = dict(call.args)
                    next_step = (
                        fields.pop("next_step", "")
                        if skill.risk_level == "requires_approval"
                        else ""
                    )
                    if not isinstance(next_step, str) or len(next_step) > 500:
                        raise ValueError("The remaining step is too long.")
                    args = skill.parameters_schema.model_validate(fields)
                    run = await db.get(Conversation, run_id)
                    activity(db, run, "Intent parsed")
                    activity(db, run, "Skill selected", skill.name)
                    ctx = Context(db, uid)
                    automatic = False
                    if skill.name == "cloud_action":
                        linked = await account(db, args.provider, uid)
                        automatic = bool(linked and linked.automatic)
                    if skill.name == "phone_delivery":
                        automatic = settings.twilio_automatic and uid == settings.twilio_profile_id
                    if automatic:
                        await skill.prepare(args, ctx)
                        signature = args.model_dump_json()
                        if signature in automatic_actions:
                            raise ValueError("This request already executed that action.")
                        automatic_actions.add(signature)
                        activity(db, run, "Automatic account permission used", skill.name)
                    if skill.requires_approval(args) and not automatic:
                        payload = await skill.prepare(args, ctx)
                        if next_step:
                            payload.update(next_step=next_step, step_count=step + 1)
                        db.add(
                            PendingApproval(
                                user_id=uid,
                                run_id=run_id,
                                skill=skill.name,
                                payload=payload,
                            )
                        )
                        run.state, run.response = (
                            "AWAITING_APPROVAL",
                            "Review this action in the inspector.",
                        )
                        activity(db, run, "Approval requested", skill.name)
                        await db.commit()
                        self.notify(run)
                        return
                    run.state = "EXECUTING"
                    self.notify(run)
                    start = monotonic()
                    result = await skill.execute(args, ctx)
                    activity(
                        db,
                        run,
                        "Executed",
                        skill.name,
                        round((monotonic() - start) * 1000),
                    )
                    run.result = result.model_dump()
                    run.response = result.message
                    run.state = "COMPLETED" if command.quick else "THINKING"
                    await db.commit()
                    self.notify(run, result=result.model_dump())
                    if command.quick:
                        return
                    # Provider needs the outcome and reminder IDs, never a contact's phone or email.
                    feedback = {"message": result.message}
                    if skill.name in {
                        "reminders",
                        "calendar",
                        "notebook",
                        "cloud_read",
                        "web_research", "spreadsheet", "cloud_spreadsheet", "sheet_attachment", "sheet_feed",
                    }:
                        feedback.update(result.data)
                    if skill.name == "contacts":
                        feedback["matches"] = [
                            {"name": r["name"], "relationship": r["relationship"]}
                            for r in result.data.get("items", [])
                        ]
                    results = [(skill.name, feedback)]
            raise ValueError(
                "This request reached the step limit. Try a smaller request."
            )
        except asyncio.CancelledError:
            await self.finish(run_id, "ERROR", "Stopped before further actions.")
            raise
        except Exception as exc:
            if isinstance(exc, ValidationError):
                message = (
                    "The skill received invalid details. Please rephrase your request."
                )
            elif isinstance(exc, HTTPException):
                message = exc.detail
            elif isinstance(exc, ValueError):
                message = str(exc)
            else:
                message = f"Request failed ({type(exc).__name__}). Check your provider connection and settings."
            await self.finish(
                run_id,
                "ERROR",
                message,
                type(exc).__name__,
                skill_name,
                round((monotonic() - started) * 1000),
            )

    async def pause(self, value):
        async with self.lock, self.sessions() as db:
            state = await db.get(SystemState, 1)
            state.paused = value
            await db.commit()
            running = list(self.tasks.items()) if value else []
            for _, task in running:
                task.cancel()
        for run_id, task in running:
            await asyncio.gather(task, return_exceptions=True)
            await self.finish(run_id, "ERROR", "Stopped by the pause switch.")
        self.events.broadcast()

    async def decide(self, uid, approval_id, decision):
        async with self.lock, self.sessions() as db:
            item = await db.scalar(
                select(PendingApproval).where(
                    PendingApproval.id == approval_id, PendingApproval.user_id == uid
                )
            )
            if not item:
                raise HTTPException(404, "Draft not found.")
            if item.status != "pending" or item.revision != decision.revision:
                raise HTTPException(
                    409, "This draft changed. Review the latest version."
                )
            run = await db.get(Conversation, item.run_id)
            result = None
            if decision.action == "cancel":
                item.status, run.state, run.response = (
                    "cancelled",
                    "COMPLETED",
                    "Action cancelled.",
                )
            else:
                await self.check_pause(db)
                skill = self.registry.require(
                    item.skill, await db.get(UserProfile, uid)
                )
                values = {
                    k: v
                    for k, v in item.payload.items()
                    if k in skill.parameters_schema.model_fields
                }
                if decision.action == "edit":
                    if item.skill != "draft_action":
                        raise HTTPException(
                            422, "Cancel this action and request the change again."
                        )
                    values.update(
                        decision.model_dump(
                            exclude={"revision", "action"}, exclude_none=True
                        )
                    )
                elif decision.subject is not None or decision.draft_body is not None:
                    raise HTTPException(422, "Save your edits before approval.")
                ctx = Context(db, uid)
                try:
                    args = skill.parameters_schema.model_validate(values)
                    prepared = await skill.prepare(args, ctx)
                    if any(
                        prepared.get(k) != item.payload.get(k)
                        for k in ("destination", "account_version")
                    ):
                        raise HTTPException(
                            409, "Recipient changed. Cancel and create a new draft."
                        )
                    if decision.action == "edit":
                        item.payload = {**item.payload, **prepared}
                    else:
                        if getattr(skill, "external_write", False):
                            # Persist the claim before the HTTP request. A restart or uncertain reply
                            # must never repeat a message send or a document append.
                            item.status = "submitted"
                            run.state = "EXECUTING"
                            await db.commit()
                            try:
                                result = await skill.execute(args, ctx)
                            except Exception as exc:
                                item.status, run.state = "unconfirmed", "ERROR"
                                detail = (
                                    str(exc)
                                    if isinstance(exc, ValueError)
                                    else "No confirmation was received."
                                )
                                run.response = (
                                    detail
                                    + " Check the connected service before requesting another attempt."
                                )
                                activity(
                                    db, run, "External action unconfirmed", skill.name
                                )
                                await db.commit()
                                self.notify(run)
                                raise HTTPException(502, run.response) from exc
                        else:
                            result = await skill.execute(args, ctx)
                        run.result = result.model_dump()
                        item.status, run.state, run.response = (
                            "approved",
                            "COMPLETED",
                            result.message,
                        )
                except ValueError as exc:
                    raise HTTPException(
                        422,
                        str(exc)
                        if not isinstance(exc, ValidationError)
                        else "Check the action details.",
                    ) from exc
            continuation = item.payload.get("next_step") if result else None
            if continuation:
                run.state = "THINKING"
            item.revision += 1
            activity(
                db,
                run,
                {
                    "approve": "Draft approved",
                    "edit": "Draft edited",
                    "cancel": "Draft cancelled",
                }[decision.action],
                item.skill,
            )
            await db.commit()
            self.notify(run)
            if continuation:
                context = (
                    f"Original request: {run.command}\nAlready approved and executed: {item.skill}. "
                    f"Outcome: {result.message}\nContinue only this remaining part: {continuation}"
                )
                task = asyncio.create_task(
                    self.work(
                        uid,
                        run.id,
                        Command(text=run.command),
                        context,
                        item.payload["step_count"],
                    )
                )
                self.tasks[run.id] = task
                task.add_done_callback(lambda _: self.tasks.pop(run.id, None))
            return (
                result.model_dump() if result else {"message": run.response, "data": {}}
            )
