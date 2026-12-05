import base64
import json
import time
import re
from datetime import UTC
from email.message import EmailMessage
from typing import Literal

from pydantic import AwareDatetime, Field

from backend.core import cloud
from backend.core.recipients import EMAIL, resolve
from backend.core.schemas import Input, Result, Short

from .base import BaseSkill


class Change(Input):
    provider: Literal["google", "outlook"]
    action: Literal[
        "send_email",
        "book_event",
        "create_task",
        "complete_task",
        "reply_email",
        "create_document",
        "append_document",
    ]
    title: Short
    body: str = Field(default="", max_length=12000)
    recipient: str = Field(default="", max_length=254)
    cc: list[Short] = Field(default_factory=list, max_length=20)
    bcc: list[Short] = Field(default_factory=list, max_length=20)
    item_id: str = Field(default="", pattern=r"^[A-Za-z0-9_+=-]{0,512}$")
    list_id: str = Field(default="", pattern=r"^[A-Za-z0-9_+=-]{0,512}$")
    activity_report_period: Literal["today", "last_7_days", "this_month"] | None = None
    workbook_id: int | None = Field(None, gt=0)
    workbook_revision: int | None = Field(None, gt=0)
    check_reply_after_hours: int | None = Field(None, ge=1, le=24*90)
    start: AwareDatetime | None = None
    end: AwareDatetime | None = None


class CloudAction(BaseSkill):
    name = "cloud_action"
    description = "After approval: send to a saved contact name, relationship or literal email address, or reply to a message ID, book a connected calendar event, complete or add a task to a listed task list, or create/append a Google Doc. For a Gmail recipient reply reminder, set check_reply_after_hours on send_email or reply_email. Check calendar availability first."
    risk_level = "requires_approval"
    parameters_schema = Change
    external_write = True

    async def prepare(self, args, ctx):
        row = await cloud.account(ctx.db, args.provider, ctx.user_id)
        if not row:
            raise ValueError(f"Connect {args.provider.title()} in Planner first.")
        if args.action in {"send_email", "reply_email"} and (
            not args.recipient or not args.body
        ):
            raise ValueError("Specify the email recipient and message.")
        copies = [*args.cc, *args.bcc]
        if copies and (args.action != "send_email" or any(not EMAIL.fullmatch(address) for address in copies)):
            raise ValueError("Use confirmed email addresses for CC and BCC on a new email.")
        if args.action in {"send_email", "reply_email"} and any(c in args.title for c in "\r\n"):
            raise ValueError("Use one line for the subject.")
        if args.action in {"append_document", "create_task"} and not args.item_id:
            raise ValueError("Choose a document or task list ID.")
        if args.action == "reply_email" and not args.item_id:
            raise ValueError("Select the original message ID for this reply.")
        if args.action == "complete_task" and not (args.list_id and args.item_id):
            raise ValueError("Choose the task list and task to complete.")
        if "document" in args.action and args.provider != "google":
            raise ValueError("Choose Google for Google Docs.")
        if args.action == "book_event" and (
            not args.start or not args.end or args.end <= args.start
        ):
            raise ValueError("Provide the start and end with time zones.")
        recipient = (
            await resolve(ctx, args.recipient, "email")
            if args.action in {"send_email", "reply_email"}
            else args.recipient
        )
        detail = " · ".join(filter(None, [recipient, args.list_id, args.item_id]))
        if args.check_reply_after_hours is not None:
            if args.provider!="google" or args.action not in {"send_email","reply_email"}:
                raise ValueError("Reply monitoring requires a Gmail send with a thread receipt.")
            detail += f" · check for a reply from {recipient} after {args.check_reply_after_hours} hours"
        if copies and len({addr.casefold() for addr in [recipient, *copies]}) != len(copies) + 1:
            raise ValueError("List each recipient only once across To, CC and BCC.")
        if args.cc:
            detail += " · CC: " + ", ".join(args.cc)
        if args.bcc:
            detail += " · BCC: " + ", ".join(args.bcc)
        if args.activity_report_period:
            if args.action != "send_email" or args.workbook_id:
                raise ValueError(
                    "Choose one workbook attachment or one generated activity report."
                )
            detail += " · generated activity report: " + args.activity_report_period
        if args.workbook_id:
            name, revision, _ = await attachment(args, ctx)
            detail += f" · attachment #{args.workbook_id}: {name} v{revision}"
        if args.action == "book_event":
            detail = f"{args.start.isoformat()} → {args.end.isoformat()}"
        return dict(
            args.model_dump(mode="json"),
            destination=f"{args.provider.title()} · {detail}",
            account_version=row.version,
            subject=f"{args.action.replace('_', ' ').title()} · {args.title}",
            draft_body=args.body,
        )

    async def execute(self, args, ctx):
        if args.activity_report_period:
            from .spreadsheet_skill import SheetCommand, SpreadsheetSkill

            report = await SpreadsheetSkill().execute(
                SheetCommand(
                    action="activity_report", period=args.activity_report_period
                ),
                ctx,
            )
            args = args.model_copy(update={"workbook_id": report.data["workbook_id"]})
        if args.action in {"send_email", "reply_email"}:
            args = args.model_copy(
                update={"recipient": await resolve(ctx, args.recipient, "email")}
            )
        watch_account = await cloud.account(ctx.db, "google", ctx.user_id) if args.check_reply_after_hours else None
        token = await cloud.access(ctx, args.provider)
        google = args.provider == "google"
        base = cloud.GOOGLE if google else cloud.GRAPH
        method = "POST"
        if args.action in {"send_email", "reply_email"}:
            if google:
                mail = EmailMessage()
                mail["To"], mail["Subject"] = args.recipient, args.title
                if args.cc:
                    mail["Cc"] = ", ".join(args.cc)
                if args.bcc:
                    mail["Bcc"] = ", ".join(args.bcc)
                original = None
                if args.action == "reply_email":
                    original = await cloud.request(
                        token,
                        "GET",
                        base + "/gmail/v1/users/me/messages/" + args.item_id,
                        params={"format": "metadata", "metadataHeaders": "Message-ID"},
                    )
                    headers = original.get("payload", {}).get("headers", [])
                    msg_id = next(
                        (
                            h["value"]
                            for h in headers
                            if h["name"].lower() == "message-id"
                        ),
                        None,
                    )
                    if not msg_id:
                        raise ValueError(
                            "The original email has no Message-ID for threading."
                        )
                    mail["In-Reply-To"] = mail["References"] = msg_id
                mail.set_content(args.body)
                if args.workbook_id:
                    name, _, raw = await attachment(args, ctx)
                    mail.add_attachment(
                        raw,
                        maintype="application",
                        subtype="vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                        filename=name,
                    )
                path, payload = (
                    "/gmail/v1/users/me/messages/send",
                    {"raw": base64.urlsafe_b64encode(mail.as_bytes()).decode()},
                )
                if original:
                    payload["threadId"] = original["threadId"]
            elif args.action == "reply_email":
                path = f"/messages/{args.item_id}/reply"
                payload = {
                    "message": {
                        "toRecipients": [{"emailAddress": {"address": args.recipient}}]
                    },
                    "comment": args.body,
                }
            else:
                path, payload = (
                    "/sendMail",
                    {
                        "message": {
                            "subject": args.title,
                            "body": {"contentType": "Text", "content": args.body},
                            "toRecipients": [
                                {"emailAddress": {"address": args.recipient}}
                            ],
                        }
                    },
                )
            if args.workbook_id and not google:
                name, _, raw = await attachment(args, ctx)
                payload["message"]["attachments"] = [
                    {
                        "@odata.type": "#microsoft.graph.fileAttachment",
                        "name": name,
                        "contentBytes": base64.b64encode(raw).decode(),
                    }
                ]
            if not google and args.action == "send_email":
                for key, addresses in [("ccRecipients", args.cc), ("bccRecipients", args.bcc)]:
                    if addresses:
                        payload["message"][key] = [{"emailAddress": {"address": address}} for address in addresses]
        elif args.action == "book_event":
            from .cloud_read_skill import check_cloud_availability

            await check_cloud_availability(args, token)
            if google:
                path, payload = (
                    "/calendar/v3/calendars/primary/events",
                    dict(
                        summary=args.title,
                        description=args.body,
                        start={"dateTime": args.start.isoformat()},
                        end={"dateTime": args.end.isoformat()},
                    ),
                )
            else:

                def utc(value):
                    return dict(
                        dateTime=value.astimezone(UTC).replace(tzinfo=None).isoformat(),
                        timeZone="UTC",
                    )

                path, payload = (
                    "/events",
                    dict(
                        subject=args.title,
                        body={"contentType": "Text", "content": args.body},
                        start=utc(args.start),
                        end=utc(args.end),
                    ),
                )
        elif args.action == "create_task":
            path = (
                f"/tasks/v1/lists/{args.item_id}/tasks"
                if google
                else f"/todo/lists/{args.item_id}/tasks"
            )
            payload = (
                dict(title=args.title, notes=args.body)
                if google
                else dict(
                    title=args.title, body={"contentType": "text", "content": args.body}
                )
            )
        elif args.action == "complete_task":
            method = "PATCH"
            path = (
                f"/tasks/v1/lists/{args.list_id}/tasks/{args.item_id}"
                if google
                else f"/todo/lists/{args.list_id}/tasks/{args.item_id}"
            )
            payload = {"status": "completed"}
        elif args.action == "create_document":
            # Drive converts the supplied plain text into a native Google Doc in one request.
            import uuid

            boundary = uuid.uuid4().hex
            metadata = json.dumps(
                {"name": args.title, "mimeType": "application/vnd.google-apps.document"}
            )
            content = (
                f"--{boundary}\r\nContent-Type: application/json\r\n\r\n{metadata}\r\n"
                f"--{boundary}\r\nContent-Type: text/plain; charset=utf-8\r\n\r\n{args.body}\r\n--{boundary}--\r\n"
            )
            await cloud.request(
                token,
                "POST",
                base + "/upload/drive/v3/files",
                params={"uploadType": "multipart"},
                content=content.encode(),
                content_type=f"multipart/related; boundary={boundary}",
            )
            return Result(message="Created the Google document.")
        else:
            base, path = (
                "https://docs.googleapis.com",
                f"/v1/documents/{args.item_id}:batchUpdate",
            )
            payload = {
                "requests": [
                    {"insertText": {"endOfSegmentLocation": {}, "text": args.body}}
                ]
            }
        is_outlook_send = not google and args.action in {"send_email", "reply_email"}
        response = await cloud.request(token, method, base + path, json=payload,
                                       **({"expected_status": 202} if is_outlook_send else {}))
        if args.action in {"send_email", "reply_email"}:
            if google:
                if not isinstance(response.get("id"), str) or not response["id"]:
                    raise ValueError("Gmail did not return a sent message ID.")
                message = "Gmail accepted the message."
                if args.check_reply_after_hours:
                    from backend.core.database import ReplyWatch
                    thread = response.get("threadId")
                    if watch_account and isinstance(thread,str) and re.fullmatch(r"[A-Za-z0-9_-]{1,256}",thread):
                        due=int(time.time())+args.check_reply_after_hours*3600
                        ctx.db.add(ReplyWatch(user_id=ctx.user_id,account_version=watch_account.version,
                            message_id=response["id"],thread_id=thread,recipient=args.recipient,
                            subject=args.title,due=due,next_check=due))
                        message += " The reply check is scheduled in Planner."
                    else:
                        message += " Gmail did not supply a usable thread receipt for the requested reply check."
                return Result(message=message, data={
                    "provider": "google", "message_id": response["id"], "thread_id": response.get("threadId"),
                })
            return Result(message="Outlook accepted the message for sending. Delivery is unconfirmed.",
                          data={"provider": "outlook", "status": "accepted"})
        return Result(
            message=f"{args.provider.title()} accepted the approved action: {args.action.replace('_', ' ')}."
        )


async def attachment(args, ctx):
    from pathlib import Path
    from backend.core import workbooks

    if args.action != "send_email":
        raise ValueError("Use send_email to attach a verified workbook.")
    book = await workbooks.lookup(ctx.db, ctx.user_id, args.workbook_id)
    revision = args.workbook_revision or book.revision
    data = await workbooks.contents(ctx.db, book, revision)
    if len(data) > 2_500_000:
        raise ValueError("Choose a workbook under 2.5 MB for direct email attachments.")
    return Path(book.name).stem + ".xlsx", revision, data
