"""Check a reviewed Gmail thread at its deadline while the desktop is running."""
import time
from email.utils import getaddresses
from urllib.parse import quote

import httpx
from sqlalchemy import select
from . import cloud
from .database import Note, ReplyWatch, SystemState
from .notices import notice
from .preferences import preferences
from .vault import unseal


def recipient_replied(thread, watch):
    if thread.get("id") != watch.thread_id:
        raise ValueError("The returned thread did not match the send receipt.")
    messages = thread.get("messages", [])
    sent = next((m for m in messages if m.get("id") == watch.message_id), None)
    if not sent or "SENT" not in sent.get("labelIds", []):
        raise ValueError("The original outgoing message is unavailable.")
    baseline = int(sent["internalDate"])
    for msg in messages:
        if msg["id"] == watch.message_id or int(msg["internalDate"]) < baseline:
            continue
        if {"DRAFT", "SENT"}.intersection(msg.get("labelIds", [])):
            continue
        headers = msg.get("payload", {}).get("headers", [])
        senders = [h["value"] for h in headers if h["name"].casefold() == "from"]
        if not senders:
            raise ValueError("The sender of a message could not be checked.")
        if any(addr.casefold() == watch.recipient.casefold() for _, addr in getaddresses(senders)):
            return True
    return False


async def run_reply_checks(agent):
    now = int(time.time())
    async with agent.sessions() as db:
        ids = (await db.scalars(select(ReplyWatch.id).where(
            ReplyWatch.status.in_(("watching","retrying")), ReplyWatch.next_check <= now
        ).order_by(ReplyWatch.next_check).limit(20))).all()
    for watch_id in ids:
        async with agent.sessions() as db:
            watch = await db.get(ReplyWatch, watch_id)
            if not watch or watch.status not in ("watching","retrying"):
                continue
            uid = watch.user_id
            if (await db.get(SystemState, 1)).paused or "cloud_read" in agent.registry.disabled or (await preferences(db,uid)).autonomy < 3:
                continue
            account = await cloud.account(db, "google", uid)
            status = "account changed"
            if account and account.version == watch.account_version:
                try:
                    grant = await cloud.tokens("google", grant_type="refresh_token", refresh_token=unseal(account.refresh_token))
                    thread = await cloud.request(grant["access_token"], "GET",
                        cloud.GOOGLE+"/gmail/v1/users/me/threads/"+quote(watch.thread_id,safe=""),
                        params={"format":"metadata","metadataHeaders":"From",
                                "fields":"id,messages(id,labelIds,internalDate,payload/headers)"})
                    status = "reply received" if recipient_replied(thread,watch) else "draft ready"
                except (ValueError, KeyError, TypeError, httpx.HTTPError):
                    status = "retrying"
        async with agent.lock, agent.sessions.begin() as db:
            row = await db.get(ReplyWatch,watch_id)
            if not row or row.status not in ("watching","retrying") or row.next_check > now:
                continue
            if (await db.get(SystemState,1)).paused or "cloud_read" in agent.registry.disabled or (await preferences(db,uid)).autonomy < 3:
                continue
            account = await cloud.account(db,"google",uid)
            row.status = status if account and account.version == row.account_version else "account changed"
            if row.status == "retrying":
                row.next_check = now + 900
            elif row.status == "draft ready":
                db.add(Note(user_id=uid,folder="Follow-ups",title=row.subject,
                    body=f"To: {row.recipient}\nSubject: {row.subject}\n\nHi,\n\nI’m following up on my email about {row.subject}. Could you let me know when you have an update?\n\nThank you."))
                await notice(db,uid,f"reply-watch:{row.id}","Follow-up draft ready · "+row.subject,"normal")
        agent.events.publish(uid,{"type":"refresh"})
