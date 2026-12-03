import asyncio
from sqlalchemy import select
from backend.skills.spreadsheet_skill import SheetCommand
from . import workbooks, sheet_analysis
from .database import DashboardLink, Spreadsheet, SystemState


async def refresh_dashboards(agent):
    async with agent.sessions() as db:
        ids = list(
            await db.scalars(
                select(DashboardLink.report_id)
                .join(Spreadsheet, Spreadsheet.id == DashboardLink.source_id)
                .where(Spreadsheet.revision != DashboardLink.source_revision)
                .limit(15)
            )
        )
    for rid in ids:
        async with agent.lock, agent.sessions.begin() as db:
            if (
                await db.get(SystemState, 1)
            ).paused or "spreadsheet" in agent.registry.disabled:
                return
            link = await db.get(DashboardLink, rid)
            source = await db.get(Spreadsheet, link.source_id)
            target = await db.get(Spreadsheet, rid)
            if (
                source.user_id != target.user_id
                or source.revision == link.source_revision
            ):
                continue
            raw = await workbooks.contents(db, source)
            args = SheetCommand.model_validate(link.options)
            try:

                def generate():
                    frame = sheet_analysis.select_rows(
                        sheet_analysis.frame(raw, args.sheet), args
                    )
                    return sheet_analysis.report(frame, args)

                data = await asyncio.to_thread(generate)
                workbooks.version(db, target, data, "Dashboard refreshed")
                link.notice = (
                    f"{target.name} refreshed from {source.name} v{source.revision}."
                )
            except Exception:
                link.notice = (
                    f"{target.name} refresh failed. Check source headers and filters."
                )
            link.source_revision = source.revision
        agent.events.publish(target.user_id, {"type": "refresh"})
