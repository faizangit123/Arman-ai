import re
from typing import Literal
from urllib.parse import quote, urlencode
from pydantic import Field
from sqlalchemy import func, or_, select
from backend.core.database import Contact
from backend.core.schemas import Input, Result, Short, Text
from .base import BaseSkill


class Draft(Input):
    recipient_name: Short
    channel: Literal["email", "message"]
    subject: str = Field(default="", max_length=200, pattern=r"^[^\r\n]*$")
    draft_body: Text


class DraftAction(BaseSkill):
    name = "draft_action"
    risk_level = "requires_approval"
    description = "Prepare a polished draft for a saved contact. Supply the complete draft in this call."
    parameters_schema = Draft

    async def prepare(self, args, ctx):
        term = args.recipient_name.lower()
        rows = (
            await ctx.db.scalars(
                select(Contact).where(
                    Contact.user_id == ctx.user_id,
                    or_(
                        func.lower(Contact.name) == term,
                        func.lower(Contact.relationship) == term,
                    ),
                )
            )
        ).all()
        if len(rows) != 1:
            raise ValueError("Choose a uniquely named saved contact for this draft.")
        person = rows[0]
        destination = person.email if args.channel == "email" else person.phone
        if not destination or (
            args.channel == "email"
            and not re.fullmatch(r"[^@\s,;?&<>]+@[^@\s,;?&<>]+", destination)
        ):
            raise ValueError("Save a valid destination for this contact first.")
        return dict(
            args.model_dump(), recipient_name=person.name, destination=destination
        )

    async def execute(self, args, ctx):
        payload = await self.prepare(args, ctx)
        data = {"text": args.draft_body, "destination": payload["destination"]}
        if args.channel == "email":
            data["mailto"] = (
                "mailto:"
                + quote(payload["destination"], safe="@")
                + "?"
                + urlencode(
                    {"subject": args.subject, "body": args.draft_body}, quote_via=quote
                )
            )
        return Result(message="Approved draft ready for handoff.", data=data)
