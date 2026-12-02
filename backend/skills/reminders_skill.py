from typing import Literal
from pydantic import Field
from sqlalchemy import select
from backend.core.database import Reminder
from backend.core.schemas import Input, Result
from .base import BaseSkill


class ReminderArgs(Input):
    action: Literal["create", "list", "complete", "delete"]
    title: str = Field(default="", max_length=240)
    due: str = Field(default="", max_length=100)
    reminder_id: int | None = Field(default=None, gt=0)


class Reminders(BaseSkill):
    name = "reminders"
    description = "Create, list, complete or delete personal reminders. Use an exact title or ID for changes."
    parameters_schema = ReminderArgs

    def requires_approval(self, args):
        return args.action == "delete"

    async def prepare(self, args, ctx):
        target = Reminder.id == args.reminder_id if args.reminder_id else Reminder.title == args.title
        rows = (await ctx.db.scalars(select(Reminder).where(Reminder.user_id == ctx.user_id, target))).all()
        if len(rows) != 1:
            raise ValueError("Choose one reminder by ID.")
        return dict(args.model_dump(), reminder_id=rows[0].id, destination=rows[0].title, subject="Delete reminder")

    async def execute(self, args, ctx):
        query = select(Reminder).where(Reminder.user_id == ctx.user_id)
        if args.action == "list":
            rows = (await ctx.db.scalars(query.order_by(Reminder.id.desc()))).all()
            return Result(
                message=f"You have {sum(not r.done for r in rows)} open reminders.",
                data={
                    "items": [
                        dict(id=r.id, title=r.title, due=r.due, done=r.done)
                        for r in rows
                    ]
                },
            )
        if args.action == "create":
            if not args.title:
                raise ValueError("Give the reminder a title.")
            ctx.db.add(Reminder(user_id=ctx.user_id, title=args.title, due=args.due))
            return Result(message=f"Reminder saved: {args.title}")
        target = (
            Reminder.id == args.reminder_id
            if args.reminder_id
            else Reminder.title == args.title
        )
        rows = (await ctx.db.scalars(query.where(target))).all()
        if len(rows) != 1:
            raise ValueError("Choose one reminder by ID from your reminders list.")
        if args.action == "delete":
            await ctx.db.delete(rows[0])
        else:
            rows[0].done = True
        return Result(
            message=f"Reminder {'deleted' if args.action == 'delete' else 'completed'}: {rows[0].title}"
        )
