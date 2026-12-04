import asyncio
from contextlib import asynccontextmanager
from alembic import command
from alembic.config import Config
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.trustedhost import TrustedHostMiddleware
from sqlalchemy import select, update

from .api import workflows, mobile, preferences, spreadsheets, documents, connections, approvals, commands, profiles, skills, system, voice
from .api.workspace import router as workspace
from .core.agent import AgentOrchestrator
from .core.config import ROOT, settings
from .core.database import (
    Conversation,
    SkillSetting,
    Routine,
    SystemState,
    UserProfile,
    engine,
    sessions,
)
from .core.events import Events
from .core.monitor import monitor
from .core.llm import Gemini, Ollama
from .core.voice import Voice
from .api.engine import router as engine_router
from .skills.registry import SkillRegistry


def migrate(connection):
    cfg = Config(str(ROOT / "alembic.ini"))
    cfg.attributes["connection"] = connection
    command.upgrade(cfg, "head")


@asynccontextmanager
async def lifespan(app):
    async with engine.begin() as connection:
        await connection.run_sync(migrate)
    from .core.vault import PREFIX, seal
    from .core.database import CloudAccount
    registry = SkillRegistry().discover()
    async with sessions.begin() as db:
        for row in await db.scalars(select(CloudAccount)):
            if not row.refresh_token.startswith(PREFIX):
                row.refresh_token=seal(row.refresh_token)
        if not await db.scalar(select(UserProfile.id).limit(1)):
            db.add(UserProfile(name="Me", role="admin", plan_tier="unlimited"))
        if not await db.get(SystemState, 1):
            db.add(SystemState(id=1))
        await db.execute(update(Routine).where(Routine.status=="running").values(status="unconfirmed",
            last_result="Delivery interrupted. Check the connected account before scheduling again."))
        registry.disabled.update(
            await db.scalars(
                select(SkillSetting.name).where(SkillSetting.enabled.is_(False))
            )
        )
        await db.execute(
            update(Conversation)
            .where(Conversation.state.in_(["THINKING", "EXECUTING"]))
            .values(state="ERROR", response="Interrupted by server restart.")
        )
    provider = Gemini()
    provider.managed = True
    agent = AgentOrchestrator(sessions, provider, registry, Events())
    app.state.sessions, app.state.agent, app.state.voice = sessions, agent, Voice()
    app.state.bridge=mobile.Bridge(agent)
    async with sessions() as db:
        from .core.database import PhoneDevice
        if await db.scalar(select(PhoneDevice.id).limit(1)):
            try:
                app.state.bridge.start()
            except HTTPException:
                import logging
                logging.getLogger(__name__).warning("Companion port unavailable; retry pairing when it is free.")
    await agent.resume_followups()
    watcher = asyncio.create_task(monitor(agent))
    try:
        yield
    finally:
        tasks = [watcher, *agent.tasks.values()]
        if getattr(app.state,"download_task",None):tasks.append(app.state.download_task)
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
        await app.state.bridge.close()
        from .core.cloud import close_client
        await close_client()
        await agent.provider.close()
        await engine.dispose()


app = FastAPI(title="Arman AI", lifespan=lifespan)
app.add_middleware(
    TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1", "testserver"]
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.origins,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Content-Type", "X-Profile-Id"],
)
for router in (
    engine_router,
    workflows.router,
    mobile.router,
    preferences.router,
    spreadsheets.router,
    documents.router,
    connections.router,
    profiles.router,
    commands.router,
    system.router,
    skills.router,
    approvals.router,
    voice.router,
    workspace,
):
    app.include_router(router, prefix="/api")



@app.get("/api/health")
async def health():
    return {"status": "ok"}
