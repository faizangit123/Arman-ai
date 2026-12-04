import asyncio
from fastapi import HTTPException
from google.genai.errors import APIError
from backend.core.config import DATA_ROOT as ROOT, settings
from backend.core.key import validate_key
from backend.core.llm import Gemini
from backend.setup_gemini import save_key
from fastapi import APIRouter, Depends, Request
from backend.core.auth import require_admin
from backend.core.schemas import Pause
from backend.core import engine

router = APIRouter()


@router.patch("/system/pause")
async def pause(body: Pause, request: Request, _=Depends(require_admin)):
    await request.app.state.agent.pause(body.paused)
    return body


@router.post("/system/gemini")
async def connect_gemini(request: Request, _=Depends(require_admin)):


    if not request.headers.get("X-Profile-Id") or request.headers.get("origin") not in settings.origins:
        raise HTTPException(403, "Open Connect Gemini in the local Arman workspace.")
    try:
        payload = await request.json()
        key = validate_key(payload["key"]) if isinstance(payload.get("key"), str) else ""
        if not key:
            raise ValueError()
    except (AttributeError, KeyError, ValueError):
        raise HTTPException(422, "Paste only the complete API key from Google AI Studio.") from None
    if not engine.policy().cloud_allowed:
        raise HTTPException(409,"Enable cloud inference in AI Engine before testing a Google key.")
    candidate = Gemini(api_key=key)
    agent = request.app.state.agent
    adopted = False
    try:
        history = {"text": "Reply with OK."}
        reply = await asyncio.wait_for(candidate.step(history, [], []), timeout=35)
        if not reply.text:
            raise HTTPException(502, "Google returned no text. Please retry.")
        async with agent.lock:
            if agent.tasks:
                raise HTTPException(409, "Wait for the running command to finish, then reconnect.")
            await asyncio.to_thread(save_key, key, ROOT)
            candidate.allow_local = True
            candidate.managed = True
            previous, agent.provider = agent.provider, candidate
            adopted = True
            settings.gemini_api_key, settings.llm_provider = key, "gemini"
        await previous.close()
        return {"model": history.get("model", settings.gemini_model)}
    except APIError as exc:
        detail = {400:"Check the copied key and your model access.",401:"Google rejected the key.",
                  403:"Check the project's API permissions.",429:"Check the project's quota and rate limits."}
        raise HTTPException(502, f"Google returned HTTP {exc.code}. {detail.get(exc.code, 'Check model availability and retry.')}") from None
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(503, "Could not finish connecting. Check the network and local settings, then retry.") from None
    finally:
        if not adopted:
            await candidate.close()


@router.post("/system/provider-check")
async def provider_check(request:Request,_=Depends(require_admin)):
    from time import monotonic
    import httpx
    agent=request.app.state.agent
    tool={"name":"probe","description":"Return the supplied test word.","parameters":{"type":"object","properties":{"word":{"type":"string"}},"required":["word"]}}
    history={"text":"Call the probe tool once with the word ready. Do not write text."}
    start=monotonic()
    try:
        reply=await asyncio.wait_for(agent.provider.step(history,[tool],[]),30)
    except Exception as exc:
        raise HTTPException(503,"The configured provider could not complete a tool-call probe. Check its connection, model and credentials.") from exc
    return {"model":history.get("model",settings.gemini_model if settings.llm_provider=="gemini" else settings.ollama_model),
            "tool_call_verified":any(c.name=="probe" and c.args.get("word")=="ready" for c in reply.calls),
            "elapsed_ms":round((monotonic()-start)*1000)}
