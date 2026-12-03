from datetime import datetime
from hashlib import sha256
from sqlalchemy import select
from sqlalchemy.dialects.sqlite import insert
from .database import Workflow,WorkflowJob,SystemState,UserProfile,Conversation
from .preferences import preferences
from .schemas import Command


async def enqueue(db,rule,key):
    await db.execute(insert(WorkflowJob).values(user_id=rule.user_id,workflow_id=rule.id,event_key=key,state="queued")
                     .on_conflict_do_nothing(index_elements=["workflow_id","event_key"]))


async def on_mail(db,uid,provider,version,message_id):
    now=datetime.now()
    rules=await db.scalars(select(Workflow).where(Workflow.user_id==uid,Workflow.enabled.is_(True),Workflow.trigger==provider+"_inbox"))
    for rule in rules:
        if now.weekday() in rule.weekdays:
            await enqueue(db,rule,sha256((version+":"+message_id).encode()).hexdigest())


async def tick(agent):
    now=datetime.now()
    async with agent.lock,agent.sessions.begin() as db:
        if (await db.get(SystemState,1)).paused or "workflow_builder" in agent.registry.disabled:return
        rules=await db.scalars(select(Workflow).where(Workflow.enabled.is_(True),Workflow.trigger=="daily",Workflow.minute<=now.hour*60+now.minute))
        for rule in rules:
            if now.weekday() in rule.weekdays and (await preferences(db,rule.user_id)).autonomy>=3:
                await enqueue(db,rule,now.date().isoformat())
        jobs=list(await db.scalars(select(WorkflowJob.id).where(WorkflowJob.state=="queued").order_by(WorkflowJob.id)))
    for jid in jobs:
        await agent.submit_job(jid)
