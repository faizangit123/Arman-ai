from datetime import UTC, datetime

from sqlalchemy import select

from .database import Appointment, CloudAccount, Note, Reminder, Routine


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
    if not paused:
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
    if not paused:
        alerts.extend(a.notice for a in accounts if a.watch and a.notice)
    return dict(
        automatic=[a.provider for a in accounts if a.automatic],
        routines=[dict(id=r.id, label=r.label, next_run=r.next_run, status=r.status, last_result=r.last_result)
                  for r in await db.scalars(select(Routine).where(Routine.user_id==uid).order_by(Routine.id.desc()))],
        watching=[a.provider for a in accounts if a.watch],
        appointments=appointments,
        alerts=alerts,
        notes=list(notes),
        connections=[a.provider for a in accounts],
    )
