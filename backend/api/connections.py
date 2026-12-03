import secrets
import time
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import PlainTextResponse

from backend.core.vault import seal, unseal
from backend.core import cloud
from backend.core.auth import get_current_user
from backend.core.database import CloudAccount
from backend.core.schemas import Toggle

router = APIRouter(prefix="/connections")
Provider = Literal["google", "outlook"]


@router.post("/{provider}")
async def connect(provider: Provider, request: Request, user=Depends(get_current_user)):
    if not request.headers.get("X-Profile-Id"):
        raise HTTPException(403, "Connect from the local workspace.")
    try:
        return {"url": cloud.begin(provider, user.id)}
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc


@router.get("/{provider}/callback", response_class=PlainTextResponse)
async def complete(provider: Provider, state: str, request: Request, code: str = ""):
    entry = cloud.pending.pop(state, None)
    if not entry or entry[0] < time.monotonic() or provider != entry[1] or not code:
        raise HTTPException(
            400, "Connection expired or cancelled. Start again in Planner."
        )
    _, _, uid, verifier = entry
    try:
        token = await cloud.tokens(
            provider,
            grant_type="authorization_code",
            code=code,
            redirect_uri=cloud.callback(provider),
            code_verifier=verifier,
        )
        if not token.get("refresh_token"):
            raise ValueError(
                "Offline access is required. Reconnect and allow offline access."
            )
        agent = request.app.state.agent
        async with agent.lock, agent.sessions.begin() as db:
            row = await cloud.account(db, provider, uid)
            if not row:
                row = CloudAccount(user_id=uid, provider=provider)
                db.add(row)
            row.refresh_token = seal(token["refresh_token"])
            row.automatic = False
            row.watch, row.last_message, row.notice = False, "", ""
            row.version = secrets.token_hex(12)
        agent.events.publish(uid, {"type": "refresh"})
        return "Account connected. Return to Arman and close this tab."
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from exc


@router.delete("/{provider}")
async def disconnect(
    provider: Provider, request: Request, user=Depends(get_current_user)
):
    agent = request.app.state.agent
    async with agent.lock, agent.sessions.begin() as db:
        row = await cloud.account(db, provider, user.id)
        if row:
            await db.delete(row)
        for key, entry in list(cloud.pending.items()):
            if entry[1:3] == (provider, user.id):
                del cloud.pending[key]
    agent.events.publish(user.id, {"type": "refresh"})
    return {"message": "Account disconnected.", "data": {}}


@router.patch("/{provider}/watch")
async def watch(
    provider: Provider, request: Request, body: Toggle, user=Depends(get_current_user)
):
    agent = request.app.state.agent
    async with agent.lock, agent.sessions.begin() as db:
        row = await cloud.account(db, provider, user.id)
        if not row:
            raise HTTPException(404, "Connect the account first.")
        row.watch, row.last_message, row.notice = body.enabled, "", ""
    agent.events.publish(user.id, {"type": "refresh"})
    return {"message": "Inbox monitoring updated.", "data": {}}


@router.patch("/{provider}/automatic")
async def automatic(provider: Provider, request: Request, body: Toggle, user=Depends(get_current_user)):
    agent = request.app.state.agent
    async with agent.lock, agent.sessions.begin() as db:
        row = await cloud.account(db, provider, user.id)
        if not row:
            raise HTTPException(404, "Connect the account first.")
        if body.enabled:
            await agent.check_pause(db)
        row.automatic = body.enabled
    agent.events.publish(user.id, {"type":"refresh"})
    return {"message":"Account permission updated.", "data":{}}
