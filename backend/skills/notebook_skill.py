from typing import Literal

from pydantic import Field
from sqlalchemy import select

from backend.core.database import Note
from backend.core.schemas import Input, Result

from .base import BaseSkill


class NoteArgs(Input):
    action: Literal["list", "read", "create", "move"]
    note_id: int | None = Field(default=None, gt=0)
    folder: str = Field(default="Inbox", min_length=1, max_length=100)
    title: str = Field(default="", max_length=240)
    body: str = Field(default="", max_length=12000)


class Notebook(BaseSkill):
    name = "notebook"
    description = "Organize local text documents, pasted message threads, meeting notes and research in profile folders. List, read, create or move an item."
    parameters_schema = NoteArgs

    async def execute(self, args, ctx):
        query = select(Note).where(Note.user_id == ctx.user_id)
        if args.action == "create":
            if not args.title.strip() or not args.body.strip():
                raise ValueError("Supply a title and document text.")
            row = Note(
                user_id=ctx.user_id,
                folder=args.folder,
                title=args.title,
                body=args.body,
            )
            ctx.db.add(row)
            await ctx.db.flush()
            return Result(message="Document saved.", data={"id": row.id})
        if args.action == "list":
            rows = await ctx.db.scalars(query.order_by(Note.id.desc()).limit(100))
            return Result(
                message="Local documents.",
                data={
                    "items": [
                        dict(id=r.id, title=r.title, folder=r.folder) for r in rows
                    ]
                },
            )
        row = await ctx.db.scalar(query.where(Note.id == args.note_id))
        if row is None:
            raise ValueError("Choose an existing document.")
        if args.action == "move":
            row.folder = args.folder
            return Result(message=f"Moved {row.title} to {row.folder}.")
        return Result(message=row.title, data={"body": row.body})
