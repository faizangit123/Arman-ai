"""Desktop OAuth clients. Provider hosts and callback addresses are fixed by the application."""

import asyncio
import base64
import hashlib
import os
import secrets
import time
from urllib.parse import urlencode

import httpx
from sqlalchemy import select

from backend.core.vault import seal, unseal
from .config import settings
from .database import CloudAccount

GOOGLE = "https://www.googleapis.com"
GRAPH = "https://graph.microsoft.com/v1.0/me"
MS = "https://login.microsoftonline.com/common/oauth2/v2.0"
SERVICES = {
    "google": (
        "https://accounts.google.com/o/oauth2/v2/auth",
        "https://oauth2.googleapis.com/token",
        " ".join(
            GOOGLE + "/auth/" + s
            for s in (
                "calendar.events",
                "gmail.modify",
                "calendar.freebusy",
                "gmail.send",
                "drive.file",
                "spreadsheets",
                "tasks",
            )
        ),
    ),
    "outlook": (
        MS + "/authorize",
        MS + "/token",
        "offline_access Mail.ReadWrite Mail.Send Calendars.ReadWrite Tasks.ReadWrite Files.ReadWrite",
    ),
}
pending = {}


def credentials(provider):
    return getattr(settings, provider + "_client_id"), getattr(
        settings, provider + "_client_secret"
    )


def callback(provider):
    port = int(os.environ.get("ARMAN_OAUTH_LOOPBACK_PORT", "8000"))
    if not 0 < port <= 65535:
        raise ValueError("Invalid local OAuth callback port.")
    return f"http://localhost:{port}/api/connections/{provider}/callback"


def begin(provider, uid):
    client, _ = credentials(provider)
    if not client:
        raise ValueError(
            f"Set {provider.upper()}_CLIENT_ID in backend/.env and restart Arman."
        )
    for key, entry in list(pending.items()):
        if entry[0] < time.monotonic() or entry[1:3] == (provider, uid):
            del pending[key]
    state, verifier = secrets.token_urlsafe(32), secrets.token_urlsafe(48)
    challenge = (
        base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest())
        .rstrip(b"=")
        .decode()
    )
    pending[state] = (time.monotonic() + 600, provider, uid, verifier)
    args = dict(
        client_id=client,
        redirect_uri=callback(provider),
        response_type="code",
        scope=SERVICES[provider][2],
        state=state,
        code_challenge=challenge,
        code_challenge_method="S256",
    )
    if provider == "google":
        args.update(access_type="offline", prompt="consent")
    return SERVICES[provider][0] + "?" + urlencode(args)


_http = None

def http_client():
    global _http
    if _http is None:_http=httpx.AsyncClient(timeout=15)
    return _http


async def close_client():
    global _http
    if _http:
        http,_http=_http,None
        await http.aclose()


async def tokens(provider, **grant):
    client, secret = credentials(provider)
    grant["client_id"] = client
    if secret:
        grant["client_secret"] = secret
    response = await http_client().post(SERVICES[provider][1], data=grant)
    if response.is_error:
        raise ValueError(
            f"{provider.title()} authorization failed. Reconnect the account."
        )
    return response.json()


async def account(db, provider, uid):
    return await db.scalar(
        select(CloudAccount).where(
            CloudAccount.user_id == uid, CloudAccount.provider == provider
        )
    )


async def access(ctx, provider):
    row = await account(ctx.db, provider, ctx.user_id)
    if not row:
        raise ValueError(f"Connect {provider.title()} in Planner first.")
    value = await tokens(
        provider, grant_type="refresh_token", refresh_token=unseal(row.refresh_token)
    )
    if value.get("refresh_token"):
        row.refresh_token = seal(value["refresh_token"])
    return value["access_token"]


async def request(token, method, url, **kwargs):
    expected_status = kwargs.pop("expected_status", None)
    headers = {
        "Authorization": "Bearer " + token,
        "Prefer": 'outlook.body-content-type="text"',
    }
    if content_type := kwargs.pop("content_type", None):
        headers["Content-Type"] = content_type
    http=http_client()
    for attempt in range(2 if method=="GET" else 1):
        try:
            res=await http.request(method,url,headers=headers,**kwargs)
        except (httpx.ConnectError,httpx.ReadTimeout):
            if method!="GET" or attempt:raise
            await asyncio.sleep(.25)
            continue
        if method=="GET" and not attempt and res.status_code in {429,502,503}:
            delay=res.headers.get("Retry-After","1")
            if delay.isdigit() and int(delay)<=3:
                await asyncio.sleep(int(delay))
                continue
        break
    if not res.is_success or (expected_status is not None and res.status_code != expected_status):
        raise ValueError(
            f"The connected service returned HTTP {res.status_code}. Check access and the selected item."
        )
    return res.json() if res.content else {}
