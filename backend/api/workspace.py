from fastapi import APIRouter, Depends, Request, HTTPException
from sqlalchemy import select, or_
from backend.core.schemas import Input
from backend.core.auth import get_current_user
from backend.core.database import (
    ActivityLog,
    Contact,
    Conversation,
    PendingApproval,
    Reminder,
    SystemState,
)

router = APIRouter()


@router.get("/workspace")
async def workspace(request: Request, user=Depends(get_current_user)):
    agent = request.app.state.agent
    async with agent.sessions() as db:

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

        return dict(
            paused=(await db.get(SystemState, 1)).paused,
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
