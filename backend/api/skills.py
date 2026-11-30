from fastapi import APIRouter, Depends, HTTPException, Request
from backend.core.auth import require_admin
from backend.core.database import SkillSetting
from backend.core.schemas import Toggle

router = APIRouter()


@router.patch("/skills/{name}")
async def toggle(name: str, body: Toggle, request: Request, _=Depends(require_admin)):
    agent = request.app.state.agent
    async with agent.lock, agent.sessions() as db:
        if name not in agent.registry.skills:
            raise HTTPException(404, "Unknown skill.")
        await db.merge(SkillSetting(name=name, enabled=body.enabled))
        await db.commit()
        if body.enabled:
            agent.registry.disabled.discard(name)
        else:
            agent.registry.disabled.add(name)
        agent.events.broadcast()
        return body
