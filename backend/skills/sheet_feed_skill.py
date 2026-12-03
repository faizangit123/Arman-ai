import asyncio
import time
from typing import Literal
from email.utils import parseaddr
from datetime import datetime, UTC
from urllib.parse import quote
from io import BytesIO
import httpx
from openpyxl import Workbook
from pydantic import Field
from sqlalchemy import select
from backend.core import cloud, workbooks
from backend.core.config import settings
from backend.core.database import SheetFeed, FeedReceipt, SystemState
from backend.core.schemas import Input, Result
from .phone_skill import channels
from .base import BaseSkill, Context

HEADERS = ["Received", "Sender", "Subject", "Message", "Source ID"]


class FeedArgs(Input):
    source: Literal["google", "outlook", "whatsapp"]
    sender: str = Field("", max_length=254)
    name: str = Field(min_length=1, max_length=150)


class SheetFeedSkill(BaseSkill):
    name = "sheet_feed"
    description = "Set up a continuous spreadsheet log of new Gmail, Outlook or connected Twilio WhatsApp inbound messages. Optional exact sender filter. Creates a separate workbook and stores message excerpts locally."
    risk_level = "requires_approval"
    parameters_schema = FeedArgs

    async def prepare(self, a, ctx):
        if a.source == "whatsapp":
            if "whatsapp" not in channels(ctx.user_id):
                raise ValueError("Connect a WhatsApp Business sender first.")
            version = settings.twilio_account_sid + settings.twilio_whatsapp_from
        else:
            row = await cloud.account(ctx.db, a.source, ctx.user_id)
            if not row:
                raise ValueError("Connect this mail account first.")
            version = row.version
        return dict(
            a.model_dump(),
            destination=a.name,
            account_version=version,
            subject="Continuously log new messages",
            draft_body=f"{a.source} · {a.sender or 'all senders'} · received time, sender, subject and message excerpt",
        )

    async def execute(self, a, ctx):
        preview = await self.prepare(a, ctx)
        wb = Workbook()
        wb.active.append(HEADERS)
        book = await workbooks.create(
            ctx.db, ctx.user_id, a.name, workbooks.save(wb), "Started message feed"
        )
        ctx.db.add(
            SheetFeed(
                user_id=ctx.user_id,
                book_id=book.id,
                source=a.source,
                sender=a.sender,
                account_version=preview["account_version"],
                enabled=True,
                since=int(time.time()),
            )
        )
        return Result(
            message="Started the workbook feed.", data={"workbook_id": book.id}
        )


async def messages(feed, ctx):
    after = datetime.fromtimestamp(feed.since, UTC)
    if feed.source == "whatsapp":
        from email.utils import parsedate_to_datetime

        sid = settings.twilio_account_sid
        async with httpx.AsyncClient(timeout=15) as client:
            res = await client.get(
                f"https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json",
                params={
                    "To": "whatsapp:" + settings.twilio_whatsapp_from,
                    "PageSize": 50,
                },
                auth=(sid, settings.twilio_auth_token),
            )
            res.raise_for_status()
        return [
            (
                parsedate_to_datetime(m["date_created"]),
                m["from"].removeprefix("whatsapp:"),
                "",
                m["body"],
                m["sid"],
            )
            for m in res.json()["messages"]
            if m["direction"] == "inbound"
        ]
    token = await cloud.access(ctx, feed.source)
    if feed.source == "outlook":
        data = await cloud.request(
            token,
            "GET",
            cloud.GRAPH + "/mailFolders/inbox/messages",
            params={
                "$filter": "receivedDateTime ge " + after.isoformat(),
                "$orderby": "receivedDateTime asc",
                "$top": 50,
                "$select": "id,receivedDateTime,from,subject,bodyPreview",
            },
        )
        return [
            (
                datetime.fromisoformat(m["receivedDateTime"]),
                m.get("from", {}).get("emailAddress", {}).get("address", ""),
                m.get("subject", ""),
                m.get("bodyPreview", ""),
                m["id"],
            )
            for m in data.get("value", [])
        ]
    base = cloud.GOOGLE + "/gmail/v1/users/me/messages"
    data = await cloud.request(
        token,
        "GET",
        base,
        params={"q": f"in:inbox after:{feed.since - 1}", "maxResults": 50},
    )
    rows = []
    for item in data.get("messages", []):
        if await ctx.db.get(FeedReceipt, (feed.id, item["id"])):
            continue
        m = await cloud.request(
            token,
            "GET",
            base + "/" + quote(item["id"], safe=""),
            params={"format": "metadata"},
        )
        hdr = {
            h["name"].lower(): h["value"]
            for h in m.get("payload", {}).get("headers", [])
        }
        rows.append(
            (
                datetime.fromtimestamp(int(m["internalDate"]) / 1000, UTC),
                parseaddr(hdr.get("from", ""))[1],
                hdr.get("subject", ""),
                m.get("snippet", ""),
                m["id"],
            )
        )
    return rows


async def update_feeds(agent):
    async with agent.sessions() as db:
        ids = list(
            await db.scalars(select(SheetFeed.id).where(SheetFeed.enabled.is_(True)))
        )
    for fid in ids:
        async with agent.lock, agent.sessions.begin() as db:
            feed = await db.get(SheetFeed, fid)
            if not feed.enabled or (await db.get(SystemState, 1)).paused:
                continue
            if {
                "sheet_feed",
                "spreadsheet",
                ("phone_delivery" if feed.source == "whatsapp" else "cloud_read"),
            } & agent.registry.disabled:
                continue
            from backend.core.preferences import preferences
            if (await preferences(db,feed.user_id)).autonomy<3: continue
            ctx = Context(db, feed.user_id)
            try:
                check = await SheetFeedSkill().prepare(
                    FeedArgs(source=feed.source, sender=feed.sender, name="feed"), ctx
                )
                if check["account_version"] != feed.account_version:
                    raise ValueError("Account changed. Recreate this feed.")
                rows = await messages(feed, ctx)
                additions = []
                for stamp, sender, subject, body, mid in sorted(
                    rows, key=lambda r: r[0]
                ):
                    if int(stamp.timestamp()) < feed.since:
                        continue
                    if await db.get(FeedReceipt, (fid, mid)):
                        continue
                    db.add(FeedReceipt(feed_id=fid, message_id=mid))
                    if not feed.sender or sender.casefold() == feed.sender.casefold():
                        additions.append(
                            [stamp.isoformat(), sender, subject, body[:4000], mid]
                        )
                if additions:
                    book = await workbooks.lookup(db, feed.user_id, feed.book_id)
                    raw = await workbooks.contents(db, book)

                    def append():
                        wb = workbooks.writable(raw)
                        if [c.value for c in wb.active[1]] != HEADERS:
                            raise ValueError("The feed headers changed.")
                        for row in additions:
                            r = wb.active.max_row + 1
                            for c, v in enumerate(row, 1):
                                workbooks.store_value(wb.active.cell(r, c), v)
                        return workbooks.save(wb)

                    workbooks.version(
                        db, book, await asyncio.to_thread(append), "Received messages"
                    )
                    feed.notice = (
                        f"{len(additions)} new messages recorded in {book.name}."
                    )
                if rows:
                    feed.since = max(
                        feed.since, max(int(r[0].timestamp()) for r in rows)
                    )
            except Exception:
                feed.enabled = False
                feed.notice = "Message feed stopped. Check the account connection and workbook headers."
        agent.events.publish(feed.user_id, {"type": "refresh"})
