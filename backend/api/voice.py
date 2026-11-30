from fastapi import APIRouter, Depends, Request, UploadFile
from backend.core.auth import get_current_user

router = APIRouter()


@router.post("/voice")
async def voice(file: UploadFile, request: Request, _=Depends(get_current_user)):
    async with request.app.state.sessions() as db:
        await request.app.state.agent.check_pause(db)
    return await request.app.state.voice.handle(file)
