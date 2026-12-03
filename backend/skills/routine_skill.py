from datetime import datetime, UTC
from typing import Literal
from pydantic import AwareDatetime

from backend.core.database import Routine
from backend.core.schemas import Input, Result, Short
from .base import BaseSkill
from .cloud_action_skill import Change, CloudAction


class ScheduleRule(Input):
    label: Short
    first_run: AwareDatetime
    repeat: Literal["once", "every_24_hours", "every_7_days", "monthly"]
    operation: Change


class ScheduleRoutine(BaseSkill):
    name = "schedule_routine"
    description = "Schedule an exact connected-account action to run unattended once or every 24 hours or 7 days. Use for timed sends, calendar bookings, tasks and documents. Approve setup once."
    risk_level = "requires_approval"
    parameters_schema = ScheduleRule

    async def prepare(self, args, ctx):
        if args.first_run <= datetime.now(UTC):
            raise ValueError("Choose a future time for the first run.")
        action = await CloudAction().prepare(args.operation, ctx)
        return dict(
            args.model_dump(mode="json"),
            account_version=action["account_version"],
            subject=args.label,
            destination=action["destination"],
            draft_body=f"{action['subject']}\n{action['draft_body']}\n{args.first_run.isoformat()} · {args.repeat.replace('_', ' ')}",
        )

    async def execute(self, args, ctx):
        preview = await self.prepare(args, ctx)
        operation = args.operation
        if operation.action in {"send_email", "reply_email"}:
            from backend.core.recipients import resolve

            operation = operation.model_copy(
                update={"recipient": await resolve(ctx, operation.recipient, "email")}
            )
        ctx.db.add(
            Routine(
                user_id=ctx.user_id,
                label=args.label,
                next_run=int(args.first_run.timestamp()),
                interval_seconds={
                    "once": 0,
                    "every_24_hours": 86400,
                    "every_7_days": 604800,
                    "monthly": -args.first_run.astimezone().day,
                }[args.repeat],
                payload=operation.model_dump(mode="json"),
                account_version=preview["account_version"],
            )
        )
        return Result(
            message="Routine saved. See Planner for its next run and delivery status."
        )
