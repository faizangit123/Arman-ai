import json
from types import SimpleNamespace
from unittest.mock import AsyncMock
import httpx
from google.genai import errors, types
from backend.core.config import settings
from backend.core.llm import Gemini, Ollama
from backend.core.database import UserProfile
from backend.skills.registry import SkillRegistry


async def test_gemini_fallback_preserves_manual_dispatch(monkeypatch):
    provider = Gemini()
    reply = types.GenerateContentResponse(
        candidates=[
            types.Candidate(
                content=types.Content(
                    role="model",
                    parts=[
                        types.Part.from_function_call(
                            name="reminders", args={"action": "list"}
                        )
                    ],
                )
            )
        ]
    )
    call = AsyncMock(
        side_effect=[
            errors.ClientError(404, {"error": {"message": "unavailable"}}),
            reply,
        ]
    )
    monkeypatch.setattr(
        provider,
        "client",
        SimpleNamespace(
            aio=SimpleNamespace(models=SimpleNamespace(generate_content=call))
        ),
    )
    tools = SkillRegistry().discover().get_tools_for_llm(UserProfile(role="admin"))
    turn = await provider.step({"text": "List reminders"}, tools, [])
    assert turn.calls[0].args == {"action": "list"}
    assert [c.kwargs["model"] for c in call.await_args_list] == [
        settings.gemini_model,
        settings.gemini_fallback_model,
    ]
    assert call.await_args.kwargs["config"].automatic_function_calling.disable


async def test_ollama_stream_chunks():
    def respond(request):
        assert json.loads(request.content)["stream"]
        return httpx.Response(
            200,
            text='{"message":{"content":"Good "}}\n{"message":{"content":"morning!"},"done":true}\n',
        )

    provider = Ollama()
    await provider.client.aclose()
    provider.client = httpx.AsyncClient(
        base_url="http://local", transport=httpx.MockTransport(respond)
    )
    chunks = []
    result = await provider.step({"text": "Hello", "on_text": chunks.append}, [], [])
    assert result.text == "Good morning!" and chunks == ["Good ", "Good morning!"]
    await provider.close()
