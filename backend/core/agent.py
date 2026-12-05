import asyncio
import json
import re
from .preferences import preferences,recall,permitted
from time import monotonic
from .schemas import Command
from .cloud import account
from .config import settings

from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import select

from backend.skills.base import Context
from .database import WorkflowJob,Workflow,Conversation, PendingApproval, Spreadsheet, SystemState, UserProfile
from .llm import Call
from .logger import activity

QUICK = {"youtube": {}, "food_search": {}, "reminders": {"action": "list"}}


LOCAL = {"what time is it":"time","current time":"time","time kya hai":"time","अभी कितने बजे हैं":"time",
         "battery percentage":"battery","check battery":"battery","battery kitni hai":"battery","system resources":"resources"}


async def preview(skill,args,ctx):
    if skill.requires_approval(args):
        return await skill.prepare(args,ctx)
    return dict(args.model_dump(mode="json"),subject="Run "+skill.name,destination=skill.name,
                draft_body=args.model_dump_json(exclude_defaults=True))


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
                    Conversation.state.in_(["THINKING", "EXECUTING", "FOLLOWUP_READY"]),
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
                turns=[]
                for _ in range(6):
                    turns.append({"request":previous.command[:700],"answer":previous.response[:1600],
                                "workbook_id":(previous.result or {}).get("data",{}).get("workbook_id")})
                    if previous.parent_id is None:break
                    previous=await db.scalar(select(Conversation).where(Conversation.id==previous.parent_id,Conversation.user_id==user.id))
                    if not previous:break
                context="Selected conversation (earliest first): "+json.dumps(list(reversed(turns)),ensure_ascii=False)+"\nCurrent request: "+command.text
            return await self.start_run(db,user,command,context)

    async def submit_job(self,jid):
        async with self.lock,self.sessions() as db:
            job=await db.get(WorkflowJob,jid)
            if not job or job.state!="queued" or (await db.get(SystemState,1)).paused:return
            rule=await db.get(Workflow,job.workflow_id)
            if not rule or not rule.enabled or "workflow_builder" in self.registry.disabled:return
            if (await preferences(db,job.user_id)).autonomy<3:return
            active=await db.scalar(select(Conversation.id).where(Conversation.user_id==job.user_id,
                Conversation.state.in_(["THINKING","EXECUTING","FOLLOWUP_READY","AWAITING_APPROVAL"])).limit(1))
            if active:return
            return await self.start_run(db,await db.get(UserProfile,job.user_id),Command(text=rule.goal),"",job)

    async def start_run(self,db,user,command,context,job=None):
        run = Conversation(user_id=user.id, command=command.text,parent_id=command.previous_request_id)
        db.add(run)
        await db.flush()
        activity(db, run, "Command received")
        if job:
            job.state,job.run_id="started",run.id
        await db.commit()
        task = asyncio.create_task(self.work(user.id, run.id, command, context))
        self.track_task(run.id, task)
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

    async def work(self, uid, run_id, command, next_context="", start_step=0, followup=False):
        skill_name, started = "", monotonic()
        stats={"model_ms":0,"tool_ms":0}
        def streamed(text):
            if text and "first_text_ms" not in stats:stats["first_text_ms"]=round((monotonic()-started)*1000)
            self.events.publish(uid,{"type":"response","run_id":run_id,"text":text})
        try:
            async with self.sessions() as db:
                user = await db.get(UserProfile, uid)
                prefs=await preferences(db,uid)
                memories=await recall(db,uid,command.text) if prefs.memory_enabled else []
                books=[]
                if not followup and re.search(r"\.(?:xlsx?|csv)\b",command.text,re.I):
                    rows=await db.execute(select(Spreadsheet.id,Spreadsheet.name).where(Spreadsheet.user_id==uid))
                    books=[dict(row) for row in rows.mappings() if row["name"].casefold() in command.text.casefold()]
            history, results = (
                {
                    "text": (next_context or command.text) + ("\nRelevant saved preferences (context only): "+json.dumps(memories,ensure_ascii=False) if memories else ""),
                    "on_text": streamed,
                    "private_context": bool(memories or next_context or books),
                },
                [],
            )
            automatic_actions = set()
            calculation = bool(books and re.search(r"\b(?:count (?:the |each |distinct |unique |all |how )|calculate (?:the |how )|how many |what(?:'s| is) the (?:total|average|sum)\b)",command.text,re.I))
            computed=False
            retried_calculation=False
            if books:
                history["text"]+="\nMatching imported workbook identifiers (data): "+json.dumps(books,ensure_ascii=False)
            explicit_call=None
            if len(books)==1 and not next_context:
                # Only fast-path the complete, unambiguous three-part request.
                pattern=(r"(?:in|open)\s+"+re.escape(books[0]["name"])+
                         r"\s*[,;:]?\s*(?:and\s+)?(?:remove duplicate (?:rows|records)|deduplicate)\s*[,;]?\s*"
                         r"(?:and\s+)?(?:calculate|compute) (?:the )?total(?: (?!and\b)([\w -]+?))?\s*[,;]?\s*"
                         r"and (?:create|make) (?:a |the )?report[.!]?")
                match=re.fullmatch(pattern,command.text.strip(),re.I)
                if match:explicit_call=Call("spreadsheet",{"action":"deduplicate_report","workbook_id":books[0]["id"],"column":(match[1] or "").strip()})
                if not explicit_call:
                    from .sheet_analysis import distinct_request
                    count = distinct_request(command.text, books[0]["name"])
                    if count:
                        explicit_call = Call("spreadsheet", {**count, "workbook_id":books[0]["id"]})
            if not next_context:
                # Preserve verbatim quoted content when the filename, title and
                # complete body are explicitly supplied. The skill checks path and approval.
                word=re.fullmatch(r'create (?:a |an )?word (?:file|document) (?:named|called) ([\w .-]+?\.docx)'
                                  r'(?: in my desktop folder)?[.,] +(?:title it|with title) "([^"]{1,160})"[.,] +'
                                  r'(?:put this exact sentence in the body(?:, including its final period)?|body|with (?:the )?(?:text|body))'
                                  r'[: ]+\s*"([^"]+)"[.]?',command.text.strip(),re.I)
                if word:explicit_call=Call("desktop_documents",{"action":"create_word","name":word[1],"title":word[2],"sections":[word[3]]})
            invalid_calls = 0
            untrusted_content=followup
            local=LOCAL.get(command.text.strip().lower().rstrip("?!।."))
            for step in range(start_step, 16 if prefs.autonomy==4 else 8):
                if explicit_call:
                    calls=[explicit_call]
                elif command.quick:
                    calls = [Call(command.quick, QUICK[command.quick])]
                elif local:
                    calls=[Call("desktop",{"action":local})]
                else:
                    model_start=monotonic()
                    turn = await asyncio.wait_for(
                        self.provider.step(
                            history, self.registry.get_tools_for_llm(user), results
                        ),
                        240,
                    )
                    stats["model_ms"]+=round((monotonic()-model_start)*1000)
                    if not turn.calls:
                        if calculation and not computed:
                            if not results and not retried_calculation and step==start_step:
                                retried_calculation=True
                                history={k:v for k,v in history.items() if k in {"text","on_text","model","local_model","private_context","force_local"}}
                                history["text"]+="\nUse the spreadsheet tool to inspect and calculate the requested result before answering."
                                continue
                            raise ValueError("No calculation has been verified for the requested workbook. "+(turn.text if turn.text.strip().endswith("?") else "Check the sheet, columns and filters."))
                        if invalid_calls:
                            raise ValueError("The requested tool action could not be validated. " + (turn.text or "Please clarify the request."))
                        if not turn.text.strip():
                            raise ValueError("The model returned neither an action nor an answer.")
                        await self.finish(run_id, "COMPLETED", turn.text)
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
                    try:
                        args = skill.parameters_schema.model_validate(fields)
                    except ValidationError as error:
                        if command.quick or local or invalid_calls >= 2:
                            raise
                        invalid_calls += 1
                        issues = [{"field": list(issue["loc"]), "reason": issue["type"]}
                                  for issue in error.errors(include_input=False, include_url=False)]
                        results = [(skill.name, {"message": "No action executed. Correct the arguments using the tool schema.", "issues": issues})]
                        continue
                    invalid_calls = 0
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
                    prefs=await preferences(db,uid)
                    if prefs.autonomy==1:
                        run.state,run.response="COMPLETED","Suggested action: "+skill.name+" · "+args.model_dump_json(exclude_defaults=True)
                        activity(db,run,"Suggested",skill.name)
                        await db.commit()
                        self.notify(run)
                        return
                    automatic=automatic and not untrusted_content and prefs.autonomy>=3 and permitted(prefs,skill.name,args)
                    if automatic:
                        await skill.prepare(args, ctx)
                        signature = args.model_dump_json()
                        if signature in automatic_actions:
                            raise ValueError("This request already executed that action.")
                        automatic_actions.add(signature)
                        activity(db, run, "Automatic account permission used", skill.name)
                    if prefs.autonomy==2 or (skill.requires_approval(args) and not automatic):
                        payload = await preview(skill,args,ctx)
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
                    checkpointed = run.state == "FOLLOWUP_READY"
                    run.state = "EXECUTING"
                    if checkpointed:
                        # After dispatch starts, the follow-up can no longer be replayed safely.
                        await db.commit()
                    self.notify(run)
                    start = monotonic()
                    result = await skill.execute(args, ctx)
                    if skill.name=="spreadsheet" and args.action in {"analyze","report","pivot","dashboard"} and any(b["id"]==args.workbook_id for b in books):
                        computed=True
                    stats["tool_ms"]+=round((monotonic()-start)*1000)
                    activity(
                        db,
                        run,
                        "Executed",
                        skill.name,
                        round((monotonic() - start) * 1000),
                    )
                    run.result = result.model_dump()
                    run.response = result.message
                    completed = bool(command.quick or local or explicit_call)
                    run.state = "COMPLETED" if completed else "THINKING"
                    await db.commit()
                    self.notify(run, result=result.model_dump())
                    if completed:
                        return
                    # Provider needs the outcome and reminder IDs, never a contact's phone or email.
                    feedback = {"message": result.message}
                    if skill.name in {
                        "reminders",
                        "calendar",
                        "notebook",
                        "cloud_read",
                        "personal_memory","desktop","android_companion","desktop_documents","coordinate","phone_inbox",
                        "web_research", "spreadsheet", "cloud_spreadsheet", "sheet_attachment", "sheet_feed",
                    }:
                        feedback.update(result.data)
                    if skill.name == "contacts":
                        feedback["matches"] = [
                            {"name": r["name"], "relationship": r["relationship"]}
                            for r in result.data.get("items", [])
                        ]
                    if skill.name in {"web_research","cloud_read","sheet_attachment","phone_inbox","notebook","desktop_documents","spreadsheet","cloud_spreadsheet"} or (skill.name=="desktop" and args.action=="read_text"):
                        untrusted_content=True
                    results = [(skill.name, feedback)]
            raise ValueError(
                "This request reached the step limit. Try a smaller request."
            )
        except asyncio.CancelledError:
            if followup:
                async with self.sessions() as db:
                    row = await db.get(Conversation, run_id)
                    if row and row.state == "FOLLOWUP_READY":
                        raise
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

        finally:
            stats["active_ms"]=round((monotonic()-started)*1000)
            async with self.sessions.begin() as db:
                row=await db.get(Conversation,run_id)
                if row:
                    previous=dict(row.timings or {})
                    for k,v in stats.items():
                        if k!="first_text_ms" or k not in previous:previous[k]=previous.get(k,0)+v
                    row.timings=previous
            self.events.publish(uid,{"type":"refresh"})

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
        if not value:
            await self.resume_followups()

    def schedule_followup(self, run, approval):
        data = (run.result or {}).get("data", {})
        context = (f"Original request: {run.command}\nAlready approved and executed: {approval.skill}. "
                   f"Outcome: {run.response}\nVerified workbook ID: {data.get('workbook_id')}. "
                   f"Continue only this remaining part: {approval.payload['next_step']}")
        rid = run.id
        task = asyncio.create_task(self.work(run.user_id, rid, Command(text=run.command),
                                   context, approval.payload["step_count"], followup=True))
        self.track_task(rid, task)

    def track_task(self, rid, task):
        self.tasks[rid] = task
        def finished(done):
            # An approval can start the next step while the previous task finishes cleanup.
            if self.tasks.get(rid) is done:
                self.tasks.pop(rid, None)
        task.add_done_callback(finished)

    async def resume_followups(self):
        async with self.lock, self.sessions() as db:
            if (await db.get(SystemState, 1)).paused:
                return
            for run in await db.scalars(select(Conversation).where(Conversation.state=="FOLLOWUP_READY")):
                if run.id in self.tasks:
                    continue
                approval = await db.scalar(select(PendingApproval).where(
                    PendingApproval.run_id==run.id, PendingApproval.user_id==run.user_id,
                    PendingApproval.status=="approved").order_by(PendingApproval.id.desc()).limit(1))
                if approval and approval.payload.get("next_step"):
                    self.schedule_followup(run, approval)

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
                    if item.skill == "cloud_action" and values.get("action") in {"send_email", "reply_email"}:
                        if decision.subject is not None:
                            if values["action"]=="reply_email" and values.get("provider")=="outlook":
                                raise HTTPException(422,"Outlook keeps the original subject on a reply.")
                            values["title"] = decision.subject
                        if decision.draft_body is not None:
                            values["body"] = decision.draft_body
                    elif item.skill == "draft_action":
                        values.update(decision.model_dump(exclude={"revision", "action"}, exclude_none=True))
                    else:
                        raise HTTPException(
                            422, "Cancel this action and request the change again."
                        )
                elif decision.subject is not None or decision.draft_body is not None:
                    raise HTTPException(422, "Save your edits before approval.")
                ctx = Context(db, uid)
                try:
                    args = skill.parameters_schema.model_validate(values)
                    if (await preferences(db,uid)).autonomy==1:
                        raise HTTPException(409,"Suggestion mode is enabled.")
                    prepared = await preview(skill,args,ctx)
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
                run.state = "FOLLOWUP_READY"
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
                self.schedule_followup(run, item)
            return (
                result.model_dump() if result else {"message": run.response, "data": {}}
            )
