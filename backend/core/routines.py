import time
from datetime import datetime, timedelta
from calendar import monthrange
from fastapi import HTTPException
from sqlalchemy import select, update
from backend.skills.base import Context
from backend.skills.cloud_action_skill import Change
from .preferences import preferences,permitted
from .database import Routine, SystemState, UserProfile


async def run_due(agent):
    now = int(time.time())
    async with agent.sessions() as db:
        ids = list(
            await db.scalars(
                select(Routine.id)
                .where(Routine.status == "scheduled", Routine.next_run <= now)
                .order_by(Routine.next_run)

            )
        )
    for rid in ids:
        async with agent.lock, agent.sessions() as db:
            row = await db.get(Routine, rid)
            if not row or row.status != "scheduled" or row.next_run > now:
                continue
            if (await db.get(SystemState, 1)).paused:
                return
            ctx = Context(db, row.user_id)
            try:
                user = await db.get(UserProfile, row.user_id)
                agent.registry.require("schedule_routine", user)
                skill = agent.registry.require("cloud_action", user)
                args = Change.model_validate(row.payload)
                prefs=await preferences(db,row.user_id)
                if prefs.autonomy<3 or not permitted(prefs,skill.name,args):
                    continue
                preview = await skill.prepare(args, ctx)
                if preview["account_version"] != row.account_version:
                    raise ValueError("Account changed. Create a new routine.")
                claim = await db.execute(
                    update(Routine)
                    .where(
                        Routine.id == rid,
                        Routine.status == "scheduled",
                        Routine.next_run == row.next_run,
                    )
                    .values(status="running", last_result="Delivery in progress.")
                )
                if not claim.rowcount:
                    continue
                await db.commit()
                result = await skill.execute(args, ctx)
                row.last_result = result.message
                if row.interval_seconds:
                    if row.interval_seconds < 0:
                        local = datetime.fromtimestamp(row.next_run)
                        while int(local.timestamp()) <= now:
                            month = local.month % 12 + 1
                            year = local.year + int(month == 1)
                            local = local.replace(
                                year=year,
                                month=month,
                                day=min(
                                    -row.interval_seconds, monthrange(year, month)[1]
                                ),
                            )
                        offset = int(local.timestamp()) - row.next_run
                    else:
                        offset = (
                            (now - row.next_run) // row.interval_seconds + 1
                        ) * row.interval_seconds
                    row.next_run += offset
                    if args.action == "book_event":
                        args.start += timedelta(seconds=offset)
                        args.end += timedelta(seconds=offset)
                        row.payload = args.model_dump(mode="json")
                    row.status = "scheduled"
                else:
                    row.status = "completed"
            except (ValueError, HTTPException) as exc:
                row.status = "stopped"
                row.last_result = str(
                    exc.detail if isinstance(exc, HTTPException) else exc
                )
            except Exception:
                row.status = "unconfirmed"
                row.last_result = "Check the connected account. Arman will not retry this operation automatically."
            await db.commit()
            agent.events.publish(row.user_id, {"type": "refresh"})
