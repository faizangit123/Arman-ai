from fastapi import APIRouter, Depends, Request
from backend.core.auth import get_current_user
from backend.core.schemas import Decision

router = APIRouter()


@router.post("/approvals/{approval_id}")
async def decide(
    approval_id: int, body: Decision, request: Request, user=Depends(get_current_user)
):
    return await request.app.state.agent.decide(user.id, approval_id, body)
