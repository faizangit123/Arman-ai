from fastapi import APIRouter, Depends, Request
from sqlalchemy import select
from backend.core.auth import require_admin
from backend.core.database import UserProfile
from backend.core.schemas import Profile

router = APIRouter()


@router.get("/profiles")
async def profiles(request: Request):
    async with request.app.state.sessions() as db:
        return [
            dict(id=p.id, name=p.name, role=p.role, plan_tier=p.plan_tier)
            for p in await db.scalars(select(UserProfile).order_by(UserProfile.id))
        ]


@router.post("/profiles", status_code=201)
async def create(body: Profile, request: Request, _=Depends(require_admin)):
    async with request.app.state.sessions() as db:
        profile = UserProfile(**body.model_dump())
        db.add(profile)
        await db.commit()
        return {"id": profile.id}
