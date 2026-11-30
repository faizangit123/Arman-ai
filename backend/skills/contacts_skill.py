from typing import Literal
from sqlalchemy import or_, select, func
from pydantic import Field
from backend.core.database import Contact
from backend.core.schemas import Input, Result
from .base import BaseSkill


class ContactArgs(Input):
    action: Literal["save", "search"]
    name: str = Field(default="", max_length=150)
    relationship: str = Field(default="", max_length=100)
    phone: str = Field(default="", max_length=50)
    email: str = Field(default="", max_length=254)


class Contacts(BaseSkill):
    name = "contacts"
    description = "Save or search personal contacts by name or relationship."
    parameters_schema = ContactArgs

    async def execute(self, args, ctx):
        if args.action == "save":
            if not args.name:
                raise ValueError("Give this contact a name.")
            ctx.db.add(
                Contact(user_id=ctx.user_id, **args.model_dump(exclude={"action"}))
            )
            return Result(message=f"Saved {args.name} to your contacts.")
        term = (args.name or args.relationship).lower()
        query = select(Contact).where(
            Contact.user_id == ctx.user_id,
            or_(
                func.lower(Contact.name).contains(term, autoescape=True),
                func.lower(Contact.relationship).contains(term, autoescape=True),
            ),
        )
        rows = (await ctx.db.scalars(query)).all()
        return Result(
            message=f"Found {len(rows)} contacts.",
            data={
                "items": [
                    dict(
                        name=r.name,
                        relationship=r.relationship,
                        email=r.email,
                        phone=r.phone,
                    )
                    for r in rows
                ]
            },
        )
