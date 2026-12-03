import time
from datetime import datetime
from sqlalchemy import select
from sqlalchemy.dialects.sqlite import insert
from .database import Notice,Reminder,Appointment,SystemState
from .preferences import preferences


async def notice(db,uid,key,title,priority):
    await db.execute(insert(Notice).values(user_id=uid,event_key=key,title=title,priority=priority,
        created=int(time.time()),dismissed=False).on_conflict_do_nothing(index_elements=["user_id","event_key"]))


async def deadlines(agent):
    now=int(time.time())
    async with agent.lock,agent.sessions.begin() as db:
        if (await db.get(SystemState,1)).paused:return
        for appt in await db.scalars(select(Appointment).where(Appointment.start>=now,Appointment.start<=now+1800)):
            if (await preferences(db,appt.user_id)).autonomy>=3:
                await notice(db,appt.user_id,f"appt:{appt.id}:{appt.start}",f"Meeting within 30 minutes · {appt.title}","high")
        for rem in await db.scalars(select(Reminder).where(Reminder.done.is_(False))):
            try:due=int(datetime.fromisoformat(rem.due).timestamp())
            except (ValueError,OverflowError,OSError):continue
            if due<=now+3600 and (await preferences(db,rem.user_id)).autonomy>=3:
                await notice(db,rem.user_id,f"rem:{rem.id}:{due}",f"Reminder · {rem.title}","high" if due<=now else "normal")
