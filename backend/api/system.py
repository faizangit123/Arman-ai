from fastapi import APIRouter, Depends, Request
from backend.core.auth import require_admin
from backend.core.schemas import Pause

router = APIRouter()


@router.patch("/system/pause")
async def pause(body: Pause, request: Request, _=Depends(require_admin)):
    await request.app.state.agent.pause(body.paused)
    return body
