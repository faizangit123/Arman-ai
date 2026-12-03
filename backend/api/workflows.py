from fastapi import APIRouter,Depends,HTTPException,Request
from sqlalchemy import delete,select
from backend.core.database import Workflow,WorkflowJob,Conversation
from backend.core.auth import get_current_user
from backend.core.schemas import Toggle
from backend.skills.workflow_skill import WorkflowSpec,WorkflowBuilder
from backend.skills.base import Context

router=APIRouter(prefix="/workflows")


@router.get("")
async def listing(request:Request,user=Depends(get_current_user)):
    async with request.app.state.sessions() as db:
        rules=await db.scalars(select(Workflow).where(Workflow.user_id==user.id).order_by(Workflow.id.desc()))
        result=[]
        for r in rules:
            job=await db.scalar(select(WorkflowJob).where(WorkflowJob.workflow_id==r.id).order_by(WorkflowJob.id.desc()).limit(1))
            run=await db.get(Conversation,job.run_id) if job and job.run_id else None
            result.append(dict(id=r.id,label=r.label,goal=r.goal,trigger=r.trigger,enabled=r.enabled,weekdays=r.weekdays,
                local_time=f"{r.minute//60:02}:{r.minute%60:02}",last=run.state if run else job.state if job else "Waiting"))
        return result


async def owned(db,uid,rid):
    row=await db.get(Workflow,rid)
    if not row or row.user_id!=uid:raise HTTPException(404,"Workflow not found.")
    return row


@router.patch("/{rid}")
async def change(rid:int,body:WorkflowSpec,request:Request,user=Depends(get_current_user)):
    agent=request.app.state.agent
    async with agent.lock,agent.sessions.begin() as db:
        row=await owned(db,user.id,rid)
        try:await WorkflowBuilder().prepare(body,Context(db,user.id))
        except ValueError as e:raise HTTPException(422,str(e)) from e
        row.label,row.goal,row.trigger,row.weekdays=body.label,body.goal,body.trigger,body.weekdays
        h,m=map(int,body.local_time.split(":"));row.minute=h*60+m
        await db.execute(delete(WorkflowJob).where(WorkflowJob.workflow_id==rid,WorkflowJob.state=="queued"))
    return {"saved":True}


@router.patch("/{rid}/enabled")
async def toggle(rid:int,body:Toggle,request:Request,user=Depends(get_current_user)):
    agent=request.app.state.agent
    async with agent.lock,agent.sessions.begin() as db:
        row=await owned(db,user.id,rid)
        row.enabled=body.enabled
        if not body.enabled:await db.execute(delete(WorkflowJob).where(WorkflowJob.workflow_id==rid,WorkflowJob.state=="queued"))
    return {"saved":True}


@router.delete("/{rid}")
async def remove(rid:int,request:Request,user=Depends(get_current_user)):
    agent=request.app.state.agent
    async with agent.lock,agent.sessions.begin() as db:
        row=await owned(db,user.id,rid)
        await db.execute(delete(WorkflowJob).where(WorkflowJob.workflow_id==rid))
        await db.delete(row)
    return {"deleted":True}
