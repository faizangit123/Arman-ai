from datetime import UTC, datetime
from typing import Literal

from pydantic import AwareDatetime, Field
from sqlalchemy import select

from backend.core.database import Appointment
from backend.core.schemas import Input, Result, Short

from .base import BaseSkill


def instant(stamp):
    return datetime.fromtimestamp(stamp, UTC).isoformat()


class CalendarQuery(Input):
    start: AwareDatetime
    end: AwareDatetime
    duration_minutes: int = Field(default=30, ge=1, le=1440)


class Calendar(BaseSkill):
    name = "calendar"
    description = "List local appointments and suggest the first available slot in an explicit time window."
    parameters_schema = CalendarQuery

    async def execute(self, args, ctx):
        start, end = int(args.start.timestamp()), int(args.end.timestamp())
        if end <= start:
            raise ValueError("Choose an end after the start.")
        rows = await ctx.db.scalars(
            select(Appointment)
            .where(
                Appointment.user_id == ctx.user_id,
                Appointment.start < end,
                Appointment.end > start,
            )
            .order_by(Appointment.start)
        )
        cursor, slot, items = start, None, []
        duration = args.duration_minutes * 60
        for row in rows:
            if slot is None and cursor + duration <= row.start:
                slot = instant(cursor)
            cursor = max(cursor, row.end)
            items.append(
                dict(
                    id=row.id,
                    title=row.title,
                    start=instant(row.start),
                    end=instant(row.end),
                )
            )
        if slot is None and cursor + duration <= end:
            slot = instant(cursor)
        return Result(
            message="Checked the local calendar.",
            data=dict(items=items, first_available=slot),
        )


class Booking(Input):
    action: Literal["book", "move", "cancel"]
    appointment_id: int | None = Field(default=None, gt=0)
    title: Short = "Appointment"
    start: AwareDatetime | None = None
    end: AwareDatetime | None = None


class Schedule(BaseSkill):
    name = "schedule"
    description = (
        "Book, move or cancel an appointment on the local calendar after approval."
    )
    parameters_schema = Booking
    risk_level = "requires_approval"

    async def prepare(self, args, ctx):
        row = None
        if args.action != "book":
            row = await ctx.db.scalar(
                select(Appointment).where(
                    Appointment.user_id == ctx.user_id,
                    Appointment.id == args.appointment_id,
                )
            )
            if not row:
                raise ValueError("Choose an appointment from this calendar.")
        title = row.title if row else args.title
        detail = (
            f"{title} · {instant(row.start)} to {instant(row.end)}" if row else title
        )
        if args.action != "cancel":
            if not args.start or not args.end or args.end <= args.start:
                raise ValueError(
                    "Give the appointment a start and a later end, including the time zone."
                )
            query = select(Appointment.id).where(
                Appointment.user_id == ctx.user_id,
                Appointment.start < args.end.timestamp(),
                Appointment.end > args.start.timestamp(),
            )
            if row:
                query = query.where(Appointment.id != row.id)
            if await ctx.db.scalar(query.limit(1)):
                raise ValueError(
                    "That time overlaps another appointment. Ask for an available slot."
                )
            detail += f" → {args.start.isoformat()} to {args.end.isoformat()}"
        return dict(
            args.model_dump(mode="json"),
            destination=detail,
            subject=args.action.capitalize() + " local appointment",
        )

    async def execute(self, args, ctx):
        await self.prepare(args, ctx)
        if args.action == "book":
            ctx.db.add(
                Appointment(
                    user_id=ctx.user_id,
                    title=args.title,
                    start=int(args.start.timestamp()),
                    end=int(args.end.timestamp()),
                )
            )
        else:
            row = await ctx.db.get(Appointment, args.appointment_id)
            if args.action == "cancel":
                await ctx.db.delete(row)
            else:
                row.start, row.end = (
                    int(args.start.timestamp()),
                    int(args.end.timestamp()),
                )
        return Result(message="Local calendar updated.")
