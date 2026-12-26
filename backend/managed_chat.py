"""Fixed-destination owner-managed public answers. No user-supplied routes."""
import asyncio
import hmac
import json
import os
from pathlib import Path
import re
import time

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import JSONResponse
import httpx

from .managed_access import Ledger, Refused

router = APIRouter(prefix="/managed/v1")
PACKAGE = "ai.arman.personal"
BASE = "https://openrouter.ai/api/v1"
MODEL = "openrouter/free"
LANGUAGE = {
    "en": "Use natural spoken English.",
    "hi": "सहज बातचीत की हिंदी में जवाब दें।",
    "mixed": "Sirf Roman Hinglish mein baat karo. Roz ki Hindi ka andaaz rakho, English terms jahan natural lagein.",
}
INSTRUCTIONS = (
    "Answer the public question directly in one or two spoken sentences. Preserve the user's "
    "intent, roles, negation and restrictions. Give a practical step for advice. "
    "Output JSON only with kind (conversation or advice) and answer (string). "
    "Use kind local and an empty answer for private, risky, current, uncertain or action requests. "
    "You cannot perform tasks. Never claim an action or access to user data. "
)


def trusted(payload, nonce, signature, now):
    try:
        details = payload["requestDetails"]
        app = payload["appIntegrity"]
        certs = app["certificateSha256Digest"]
        devices = payload["deviceIntegrity"]["deviceRecognitionVerdict"]
        return (
            details["requestPackageName"] == PACKAGE and hmac.compare_digest(details["nonce"], nonce)
            and 0 <= now*1000-int(details["timestampMillis"]) <= 60000
            and app["packageName"] == PACKAGE and app["appRecognitionVerdict"] == "PLAY_RECOGNIZED"
            and isinstance(certs, list) and any(isinstance(c, str) and c.rstrip("=") == signature for c in certs)
            and isinstance(devices, list) and "MEETS_DEVICE_INTEGRITY" in devices
            and payload["accountDetails"]["appLicensingVerdict"] == "LICENSED"
        )
    except (ValueError, TypeError, KeyError):
        return False


def oauth():
    # Only the operator's service identity may decode a Play response.
    from google.oauth2.service_account import Credentials
    from google.auth.transport.requests import Request as Transport
    creds = Credentials.from_service_account_file(
        os.environ["ARMAN_INTEGRITY_SERVICE_FILE"],
        scopes=["https://www.googleapis.com/auth/playintegrity"],
    )
    creds.refresh(Transport())
    return creds.token


async def decode(client, token):
    auth = await asyncio.to_thread(oauth)
    url = f"https://playintegrity.googleapis.com/v1/{PACKAGE}:decodeIntegrityToken"
    response = await client.post(url, headers={"Authorization": "Bearer "+auth},
                                 json={"integrity_token": token})
    return response.raise_for_status().json()["tokenPayloadExternal"]


async def free_account(client, auth):
    response = await client.get(BASE+"/key", headers=auth)
    data = response.raise_for_status().json()["data"]
    if data.get("is_free_tier") is not True:
        raise Refused(402)


def public_request(data):
    if set(data) != {"text", "language"} or not isinstance(data["text"], str):
        raise Refused(400)
    if not isinstance(data["language"], str):
        raise Refused(400)
    text = data["text"].strip()
    if (not text or len(text) > 900 or len(text.encode()) > 2800 or
            re.search(r"[\x00-\x1f@]|://|\b(?:sk-|bearer\s)|\d{7}", text, re.I) or
            data["language"] not in LANGUAGE):
        raise Refused(400)
    system = INSTRUCTIONS + LANGUAGE[data["language"]]
    args = {
        "model": MODEL, "max_tokens": 320, "stream": False,
        "response_format": {"type": "json_object"},
        "provider": {"max_price": {"prompt": 0, "completion": 0, "request": 0},
                     "allow_fallbacks": False, "require_parameters": True,
                     "zdr": True, "data_collection": "deny"},
        "messages": [{"role": "system", "content": system}, {"role": "user", "content": text}],
    }
    return args, len(system.encode()) + len(text.encode()) + 256 + args["max_tokens"]


def receipt(value, reservation):
    usage = value["usage"]
    model = value["model"]
    if (type(usage.get("cost")) not in (int, float) or usage["cost"] != 0 or
            not re.fullmatch(r"[A-Za-z0-9._:/-]{1,120}", model) or model == MODEL):
        raise Refused(402)
    counts = [usage["prompt_tokens"], usage["completion_tokens"]]
    if not all(type(i) is int and i > 0 for i in counts) or sum(counts) > reservation:
        raise Refused(502)
    if value.get("error") or len(value["choices"]) != 1:
        raise Refused(502)
    choice = value["choices"][0]
    msg = choice["message"]
    if (choice["finish_reason"] != "stop" or msg.get("role") != "assistant" or
            any(msg.get(k) for k in ("refusal", "tool_calls", "function_call")) or
            not isinstance(msg["content"], str) or not 0 < len(msg["content"]) <= 4096):
        raise Refused(502)
    return {"model": model, "usage": {"cost": 0, "prompt_tokens": counts[0],
            "completion_tokens": counts[1]}, "choices": [{"finish_reason": "stop",
            "message": {"role": "assistant", "content": msg["content"]}}]}


async def execute(operation, data, token, db, client, auth, signature):
    if operation == "answer":
        args, budget = public_request(data)
        job = db.reserve(token, budget)
        try:
            await free_account(client, auth)
            if not db.active(job):
                raise Refused(401)
            response = await client.post(BASE+"/chat/completions", headers=auth, json=args)
            if response.status_code == 429:
                raise Refused(429)
            result = receipt(response.raise_for_status().json(), budget)
            if not db.active(job):
                raise Refused(401)
            return result
        finally:
            db.release(job)
    if operation == "enroll":
        if set(data) != {"attestation"} or not isinstance(data["attestation"], str):
            raise Refused(400)
        db.consume(token)
        verdict = await decode(client, data["attestation"])
        if not trusted(verdict, token, signature, time.time()):
            raise Refused()
        await free_account(client, auth)
        return db.issue()
    if data:
        raise Refused(400)
    if operation == "challenge":
        return {"nonce": db.challenge()}
    if operation == "renew":
        db.preflight(token)
        await free_account(client, auth)
        return db.issue(token)
    if operation == "revoke":
        db.revoke(token)
        return {"revoked": True}
    raise Refused(404)


@router.post("/{operation}")
async def handle(operation: str, request: Request):
    try:
        if operation not in {"challenge", "enroll", "renew", "answer", "revoke"}:
            raise Refused(404)
        if request.url.scheme != "https" or request.url.query:
            raise Refused()
        path = os.environ.get("ARMAN_ACCESS_DATABASE", "")
        if not path or not Path(path).is_absolute():
            raise Refused(503)
        signature = os.environ.get("ARMAN_PLAY_SIGNING_SHA256", "").rstrip("=")
        key = os.environ.get("ARMAN_FREE_ROUTER_KEY", "")
        if operation != "revoke" and (not key or not re.fullmatch(r"[\w-]{43}", signature, re.ASCII)
                or os.environ.get("ARMAN_BILLING_DISABLED") != "confirmed"):
            raise Refused(503)
        token = ""
        if operation != "challenge":
            match = re.fullmatch(r"Bearer ([A-Za-z0-9_-]{43})", request.headers.get("authorization", ""))
            if not match:
                raise Refused(401)
            token = match[1]
        if request.headers.get("content-type", "").split(";")[0].strip() != "application/json":
            raise Refused(415)
        limit = 24000 if operation == "enroll" else 5000
        raw = bytearray()
        async for block in request.stream():
            if len(raw)+len(block) > limit:
                raise Refused(413)
            raw.extend(block)
        data = json.loads(raw)
        if type(data) is not dict:
            raise Refused(400)
        db = Ledger(path)
        async with httpx.AsyncClient(trust_env=False, follow_redirects=False, timeout=4.5) as client:
            duration = 10 if operation == "enroll" else 5.8
            # Keep capabilities out of task result representations in debug logs.
            async with asyncio.timeout(duration):
                result = await execute(operation, data, token, db, client,
                                       {"Authorization": "Bearer "+key}, signature)
        return JSONResponse(result, headers={"Cache-Control": "no-store"})
    except Refused as err:
        raise HTTPException(err.status, "Service unavailable") from None
    except Exception:
        # Never reflect bearer headers, upstream errors, prompts or server paths.
        raise HTTPException(503, "Service unavailable") from None
