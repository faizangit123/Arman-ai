from fastapi import Depends, HTTPException, Request
from .database import UserProfile


async def get_current_user(request: Request):
    raw = request.headers.get("X-Profile-Id") or request.query_params.get("profile_id")
    if not raw or not raw.isdecimal() or len(raw) > 12:
        raise HTTPException(401, "Select a local profile.")
    async with request.app.state.sessions() as db:
        user = await db.get(UserProfile, int(raw))
        if not user:
            raise HTTPException(401, "Unknown profile.")
        return user


async def require_admin(user=Depends(get_current_user)):
    if user.role != "admin":
        raise HTTPException(403, "Administrator access required.")
    return user
