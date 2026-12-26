"""Optional chat-only service for the owner's always-on HTTPS host."""
import asyncio
import hashlib
import hmac
import os
import time

from fastapi import FastAPI, Header, HTTPException, Request
import httpx

from .managed_chat import router as managed_router
from .core.schemas import MobileChat

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
app.include_router(managed_router)
inference = asyncio.Lock()


@app.post("/chat")
async def chat(body: MobileChat, request: Request, authorization: str = Header("")):
    if request.url.scheme != "https":
        raise HTTPException(403, "HTTPS required.")
    expected = os.environ.get("ARMAN_MOBILE_PASS_HASH", "")
    try:
        expires = int(os.environ.get("ARMAN_MOBILE_PASS_EXPIRES", "0"))
    except ValueError:
        expires = 0
    scheme, _, token = authorization.partition(" ")
    if (scheme != "Bearer" or len(token) < 32 or not 0 < expires - time.time() <= 7*86400
            or not hmac.compare_digest(hashlib.sha256(token.encode()).hexdigest(), expected)):
        raise HTTPException(401, "Renew the mobile access pass.")
    if os.environ.get("ARMAN_BILLING_DISABLED") != "confirmed":
        raise HTTPException(503, "The service owner must confirm that project billing is disabled.")
    if inference.locked():
        raise HTTPException(429, "A conversation is already running.")
    # Do not initialize the desktop database or legacy provider when
    # serving the managed public-chat application.
    from google.genai import errors, types
    from .core.llm import Gemini
    async with inference:
        provider=Gemini(allow_local=False)
        model="gemini-3.5-flash-lite"
        try:
            if not provider.client:raise ValueError("Provider unavailable")
            await provider.verify_cloud_model(model)
            contents=[types.Content(role="model" if t.role=="assistant" else "user",
                      parts=[types.Part.from_text(text=t.content)]) for t in body.history]
            contents.append(types.Content(role="user",parts=[types.Part.from_text(text=body.text)]))
            turn=await provider.cloud_step({"text":body.text,"contents":contents,"model":model,"no_cloud_fallback":True},[],[])
            if not turn.text.strip():raise ValueError("Empty response")
            return {"text":turn.text,"model":model}
        except (errors.APIError,ValueError,httpx.HTTPError,TimeoutError):
            raise HTTPException(503,"Online conversation is unavailable.") from None
        finally:
            await provider.close()
