from datetime import UTC, datetime

from sqlalchemy import select

from backend.skills.phone_skill import channels
from .config import settings
from .database import ReplyWatch, Appointment, CloudAccount, Note, Reminder, Routine, Spreadsheet, DashboardLink, SheetFeed


async def planner(db, uid, paused):
    now = int(datetime.now(UTC).timestamp())
    rows = await db.scalars(
        select(Appointment)
        .where(Appointment.user_id == uid, Appointment.end > now)
        .order_by(Appointment.start)
        .limit(50)
    )
    appointments = [
        dict(id=r.id, title=r.title, start=r.start, end=r.end) for r in rows
    ]
    alerts = []
    from .preferences import preferences,quiet
    muted=quiet(await preferences(db,uid))
    if not paused and not muted:
        alerts = [
            "Starting soon · " + r["title"]
            for r in appointments
            if now <= r["start"] <= now + 900
        ]
        reminders = await db.scalars(
            select(Reminder).where(Reminder.user_id == uid, Reminder.done.is_(False))
        )
        for r in reminders:
            try:
                due = datetime.fromisoformat(r.due).timestamp()
            except (ValueError, OSError, OverflowError):
                continue
            if due <= now + 3600:
                alerts.append(("Overdue · " if due < now else "Due soon · ") + r.title)
    notes = (
        await db.execute(
            select(Note.id, Note.folder, Note.title)
            .where(Note.user_id == uid)
            .order_by(Note.id.desc())
            .limit(100)
        )
    ).mappings()
    services = await db.scalars(select(CloudAccount).where(CloudAccount.user_id == uid))
    accounts = list(services)
    if not paused and not muted:
        alerts.extend(await db.scalars(select(DashboardLink.notice).join(Spreadsheet,Spreadsheet.id==DashboardLink.report_id)
            .where(Spreadsheet.user_id==uid,DashboardLink.notice!="")))
        alerts.extend(a.notice for a in accounts if a.watch and a.notice)
    return dict(
        sheet_feeds=[dict(r) for r in (await db.execute(select(SheetFeed.id,SheetFeed.source,SheetFeed.enabled,SheetFeed.notice)
            .where(SheetFeed.user_id==uid))).mappings()],
        spreadsheets=[dict(r) for r in (await db.execute(select(Spreadsheet.id,Spreadsheet.name,Spreadsheet.revision)
            .where(Spreadsheet.user_id==uid).order_by(Spreadsheet.id.desc()))).mappings()],
        phone_channels=channels(uid),
        phone_automatic=settings.twilio_automatic and bool(channels(uid)),
        automatic=[a.provider for a in accounts if a.automatic],
        routines=[dict(id=r.id, label=r.label, next_run=r.next_run, status=r.status, last_result=r.last_result)
                  for r in await db.scalars(select(Routine).where(Routine.user_id==uid).order_by(Routine.id.desc()))],
        reply_checks=[dict(id=r.id,subject=r.subject,recipient=r.recipient,due=r.due,status=r.status)
                      for r in await db.scalars(select(ReplyWatch).where(ReplyWatch.user_id==uid)
                                                .order_by(ReplyWatch.id.desc()).limit(100))],
        watching=[a.provider for a in accounts if a.watch],
        appointments=appointments,
        alerts=alerts,
        notes=list(notes),
        connections=[a.provider for a in accounts],
    )
