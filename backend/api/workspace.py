from fastapi import APIRouter, Depends, Request, HTTPException
from sqlalchemy import select, or_, delete, text
from backend.core.planner import planner
from backend.core.llm import Gemini
from backend.core.schemas import Input
from backend.core.auth import get_current_user
from backend.core.database import (
    ActivityLog,
    Contact,
    Conversation,
    PendingApproval,
    Reminder,
    Routine,
    SystemState,
    UserProfile,
)

router = APIRouter()


@router.get("/workspace")
async def workspace(request: Request, user=Depends(get_current_user)):
    agent = request.app.state.agent
    async with agent.sessions() as db:

        await db.execute(text("BEGIN"))

        async def owned(model, limit=None, pending=False):
            query = (
                select(model).where(model.user_id == user.id).order_by(model.id.desc())
            )
            if model is Conversation:
                recent = select(Conversation.id).where(Conversation.user_id == user.id).order_by(Conversation.id.desc()).limit(20)
                query = query.where(or_(Conversation.pinned.is_(True), Conversation.id.in_(recent)))
            if pending:
                query = query.where(model.status == "pending")
            rows = await db.scalars(query.limit(limit))
            return [
                {
                    c.name: getattr(row, c.name)
                    for c in model.__table__.columns
                    if c.name != "user_id"
                }
                for row in rows
            ]

        paused = (await db.get(SystemState, 1)).paused
        return dict(
            planner=await planner(db, user.id, paused),
            provider="gemini" if isinstance(agent.provider, Gemini) else "ollama",
            history_hidden=user.history_hidden,
            gemini_configured=isinstance(agent.provider, Gemini) and agent.provider.client is not None,
            paused=paused,
            conversations=await owned(Conversation),
            activity=await owned(ActivityLog, 40),
            reminders=await owned(Reminder),
            contacts=await owned(Contact),
            approvals=await owned(PendingApproval, pending=True),
            skills=[
                dict(
                    name=s.name,
                    description=s.description,
                    risk_level=s.risk_level,
                    min_plan=s.min_plan,
                    enabled=s.name not in agent.registry.disabled,
                    allowed=agent.registry.allowed(s, user),
                )
                for s in agent.registry.skills.values()
            ],
        )

class PinRequest(Input):
    pinned: bool


@router.patch("/requests/{request_id}/pin")
async def pin_request(request_id: int, body: PinRequest, request: Request, user=Depends(get_current_user)):
    agent = request.app.state.agent
    async with agent.sessions.begin() as db:
        row = await db.scalar(select(Conversation).where(Conversation.id == request_id, Conversation.user_id == user.id))
        if row is None:
            raise HTTPException(404, "Request not found.")
        row.pinned = body.pinned
    agent.events.publish(user.id, {"type": "refresh"})
    return {"pinned": body.pinned}

class HistoryVisibility(Input):
    hidden: bool


@router.patch("/history/visibility")
async def history_visibility(body: HistoryVisibility, request: Request, user=Depends(get_current_user)):
    agent = request.app.state.agent
    async with agent.sessions.begin() as db:
        profile = await db.get(UserProfile, user.id)
        profile.history_hidden = body.hidden
    agent.events.publish(user.id, {"type": "refresh"})
    return {"hidden": body.hidden}


@router.delete("/requests/{request_id}")
async def delete_request(request_id: int, request: Request, user=Depends(get_current_user)):
    agent = request.app.state.agent
    async with agent.lock, agent.sessions.begin() as db:
        row = await db.scalar(select(Conversation).where(Conversation.id == request_id, Conversation.user_id == user.id))
        if row is None:
            raise HTTPException(404, "Request not found.")
        if request_id in agent.tasks or row.state in {"THINKING", "FOLLOWUP_READY", "EXECUTING"}:
            raise HTTPException(409, "Wait for the request to finish before deleting it.")
        for child in (PendingApproval, ActivityLog):
            await db.execute(delete(child).where(child.run_id == request_id, child.user_id == user.id))
        await db.delete(row)
    agent.events.publish(user.id, {"type": "refresh"})
    return {"deleted": request_id}


@router.post("/reply-checks/{watch_id}/stop")
async def stop_reply_check(watch_id:int,request:Request,user=Depends(get_current_user)):
    from backend.core.database import ReplyWatch
    agent = request.app.state.agent
    async with agent.lock, agent.sessions.begin() as db:
        row = await db.get(ReplyWatch, watch_id)
        if not row or row.user_id != user.id:
            raise HTTPException(404,"Reply check not found.")
        if row.status in ("watching","retrying"):
            row.status = "cancelled"
    agent.events.publish(user.id,{"type":"refresh"})
    return {"status":row.status}

@router.post("/routines/{routine_id}/stop")
async def stop_routine(routine_id: int, request: Request, user=Depends(get_current_user)):
    agent = request.app.state.agent
    async with agent.lock, agent.sessions.begin() as db:
        row = await db.scalar(select(Routine).where(Routine.user_id == user.id, Routine.id == routine_id))
        if not row:
            raise HTTPException(404, "Routine not found.")
        if row.status == "scheduled":
            row.status = "stopped"
    agent.events.publish(user.id, {"type":"refresh"})
    return {"message":"Routine stopped.", "data":{}}


class RoutineEdit(Input):
    label:str
    next_run:int


@router.patch("/routines/{routine_id}")
async def edit_routine(routine_id:int,body:RoutineEdit,request:Request,user=Depends(get_current_user)):
    import time
    if not body.label.strip() or len(body.label)>150 or not time.time()<body.next_run<253402300799:
        raise HTTPException(422,"Choose a title and a future time.")
    agent=request.app.state.agent
    async with agent.lock,agent.sessions.begin() as db:
        row=await db.scalar(select(Routine).where(Routine.user_id==user.id,Routine.id==routine_id))
        if not row:raise HTTPException(404,"Routine not found.")
        if row.status not in {"stopped","scheduled"}:raise HTTPException(409,"Create a new routine for this delivery.")
        await agent.check_pause(db)
        row.label,row.next_run,row.status=body.label.strip(),body.next_run,"scheduled"
    agent.events.publish(user.id,{"type":"refresh"})
    return {"saved":True}


@router.delete("/routines/{routine_id}")
async def delete_routine(routine_id:int,request:Request,user=Depends(get_current_user)):
    agent=request.app.state.agent
    async with agent.lock,agent.sessions.begin() as db:
        row=await db.scalar(select(Routine).where(Routine.user_id==user.id,Routine.id==routine_id))
        if not row:raise HTTPException(404,"Routine not found.")
        await db.delete(row)
    agent.events.publish(user.id,{"type":"refresh"})
    return {"deleted":True}
