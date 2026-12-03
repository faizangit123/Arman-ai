import asyncio
import base64
from pathlib import Path
from typing import Literal
from pydantic import Field
from backend.core import cloud, workbooks
from backend.core.schemas import Input, Result
from .base import BaseSkill


class Attachment(Input):
    provider: Literal["google", "outlook"]
    message_id: str = Field(pattern=r"^[A-Za-z0-9_+=-]{1,512}$")
    attachment_id: str = Field(default="", pattern=r"^[A-Za-z0-9_+=-]{0,1024}$")


class SheetAttachment(BaseSkill):
    name = "sheet_attachment"
    description = "List spreadsheet attachments on a specified Gmail or Outlook message, then import a selected attachment as a new local versioned workbook."
    parameters_schema = Attachment

    async def execute(self, a, ctx):
        token = await cloud.access(ctx, a.provider)
        gmail = a.provider == "google"
        base = (
            cloud.GOOGLE + "/gmail/v1/users/me/messages/"
            if gmail
            else cloud.GRAPH + "/messages/"
        ) + a.message_id
        if gmail:
            data = await cloud.request(
                token, "GET", base, params={"format": "full", "fields": "payload"}
            )

            def attachments(part):
                body = part.get("body", {})
                if body.get("attachmentId"):
                    yield dict(
                        id=body["attachmentId"],
                        name=part.get("filename", ""),
                        size=body.get("size", 0),
                    )
                for child in part.get("parts", []):
                    yield from attachments(child)

            items = list(attachments(data.get("payload", {})))
        else:
            items = (
                await cloud.request(
                    token,
                    "GET",
                    base + "/attachments",
                    params={"$select": "id,name,size"},
                )
            ).get("value", [])
        items = [
            r
            for r in items
            if Path(r["name"]).suffix.lower() in {".xlsx", ".xls", ".csv"}
        ]
        if not a.attachment_id:
            return Result(message="Spreadsheet attachments.", data={"items": items})
        selected = next((r for r in items if r["id"] == a.attachment_id), None)
        if not selected or selected["size"] > workbooks.MAX_BYTES:
            raise ValueError("Choose a listed attachment under 12 MB.")
        item = await cloud.request(
            token, "GET", base + "/attachments/" + a.attachment_id
        )
        encoded = item.get("data" if gmail else "contentBytes", "")
        if not encoded or len(encoded) > workbooks.MAX_BYTES * 1.4:
            raise ValueError("Attachment unavailable or too large.")
        raw = base64.urlsafe_b64decode(encoded + "===")
        name = Path(selected["name"]).name
        content = await asyncio.to_thread(workbooks.import_file, name, raw)
        book = await workbooks.create(
            ctx.db,
            ctx.user_id,
            name,
            content,
            "Imported mail attachment",
            raw if raw != content else None,
        )
        return Result(
            message="Imported the spreadsheet attachment.",
            data={"workbook_id": book.id},
        )
