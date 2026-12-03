"""Check opt-in inboxes while the local backend is running."""

import asyncio
import logging

from sqlalchemy import select

from . import cloud
from .routines import run_due
from .database import CloudAccount, SystemState


async def check_inbox(agent, account_id):
    async with agent.sessions() as db:
        row = await db.get(CloudAccount, account_id)
        if (
            not row
            or not row.watch
            or (await db.get(SystemState, 1)).paused
            or "cloud_read" in agent.registry.disabled
        ):
            return
        uid, provider, version = row.user_id, row.provider, row.version
        refreshed = await cloud.tokens(
            provider, grant_type="refresh_token", refresh_token=row.refresh_token
        )
        if provider == "google":
            data = await cloud.request(
                refreshed["access_token"],
                "GET",
                cloud.GOOGLE + "/gmail/v1/users/me/messages",
                params={"labelIds": "INBOX", "maxResults": 1},
            )
            latest = data.get("messages", [])
        else:
            data = await cloud.request(
                refreshed["access_token"],
                "GET",
                cloud.GRAPH + "/mailFolders/inbox/messages",
                params={
                    "$top": 1,
                    "$orderby": "receivedDateTime desc",
                    "$select": "id",
                },
            )
            latest = data.get("value", [])
        message = latest[0]["id"] if latest else "-"
    async with agent.lock, agent.sessions.begin() as db:
        row = await db.get(CloudAccount, account_id)
        if (
            not row
            or not row.watch
            or row.version != version
            or (await db.get(SystemState, 1)).paused
        ):
            return
        changed = bool(
            row.last_message and message != "-" and message != row.last_message
        )
        if changed:
            row.notice = (
                f"New mail in {provider.title()} · Ask Arman to summarize your inbox."
            )
        row.last_message = message
        if refreshed.get("refresh_token"):
            row.refresh_token = refreshed["refresh_token"]
    if changed:
        agent.events.publish(uid, {"type": "refresh"})


async def monitor(agent):
    while True:
        await asyncio.sleep(60)
        await run_due(agent)
        from .sheet_monitor import refresh_dashboards
        await refresh_dashboards(agent)
        from backend.skills.sheet_feed_skill import update_feeds
        await update_feeds(agent)
        async with agent.sessions() as db:
            ids = list(
                await db.scalars(
                    select(CloudAccount.id).where(CloudAccount.watch.is_(True))
                )
            )
        for account_id in ids:
            try:
                await check_inbox(agent, account_id)
            except Exception as exc:
                logging.getLogger(__name__).warning(
                    "Inbox check failed (%s)", type(exc).__name__
                )
