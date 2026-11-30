import asyncio
from fastapi import APIRouter, Depends, Request, WebSocket, WebSocketDisconnect
from backend.core.auth import get_current_user
from backend.core.config import settings
from backend.core.database import UserProfile
from backend.core.schemas import Command

router = APIRouter()


@router.post("/commands", status_code=202)
async def submit(body: Command, request: Request, user=Depends(get_current_user)):
    return {"run_id": await request.app.state.agent.submit(user, body)}


@router.websocket("/ws")
async def socket(ws: WebSocket):
    raw = ws.query_params.get("profile_id", "")
    if (
        ws.headers.get("origin") not in settings.origins
        or not raw.isdecimal()
        or len(raw) > 12
    ):
        await ws.close(code=1008)
        return
    uid = int(raw)
    async with ws.app.state.sessions() as db:
        if not await db.get(UserProfile, uid):
            await ws.close(code=1008)
            return
    with ws.app.state.agent.events.subscribe(uid) as queue:
        await ws.accept()
        try:
            await ws.send_json({"type": "refresh"})
            while True:
                try:
                    event = await asyncio.wait_for(queue.get(), 12)
                except TimeoutError:
                    event = {"type": "heartbeat"}
                await ws.send_json(event)
        except (WebSocketDisconnect, RuntimeError, OSError):
            pass
