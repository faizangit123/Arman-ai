import json
from types import SimpleNamespace
from unittest.mock import AsyncMock
import httpx
import pytest
from google.genai import errors, types
from backend.core.config import settings
from backend.core.llm import Gemini, Ollama
from backend.core.database import UserProfile
from backend.skills.registry import SkillRegistry


@pytest.mark.parametrize("failure", [errors.ClientError(404, {"error":{"message":"unavailable"}}), TimeoutError(), httpx.ConnectTimeout("timeout")])
async def test_gemini_fallback_preserves_manual_dispatch(monkeypatch, failure):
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
            failure,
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
    result = await provider.step({"text": "Hello"}, [], [])
    assert result.text == "Good morning!"
    await provider.close()


async def test_key_free_selection_uses_installed_local_tool_model():
    provider=Gemini(api_key="",allow_local=True)
    local=Ollama()
    await local.client.aclose()
    def respond(request):
        if request.url.path=="/api/tags":
            return httpx.Response(200,json={"models":[{"name":"remote-alias"},{"name":"vectors"},{"name":"personal"}]})
        body=json.loads(request.content)
        if request.url.path=="/api/show":
            info={"details":{"format":"gguf"},"model_info":{"general.architecture":"llama"},"capabilities":["completion","tools"]}
            if body["model"]=="remote-alias":info["remote_host"]="https://cloud.example"
            if body["model"]=="vectors":info["capabilities"]=["embedding"]
            return httpx.Response(200,json=info)
        assert request.url.path=="/api/chat" and body["model"]=="personal"
        return httpx.Response(200,text='{"message":{"content":"ready"},"done":true}\n')
    local.client=httpx.AsyncClient(base_url="http://localhost",transport=httpx.MockTransport(respond))
    provider.local=local
    history={"text":"Check my schedule"}
    try:
        turn=await provider.step(history,[{"name":"calendar","parameters":{"type":"object"}}],[])
        assert turn.text=="ready" and history["local_model"]=="personal"
        assert (await provider.step(history,[],[("calendar",{"events":[]})])).text=="ready"
    finally:
        await provider.close()


async def test_non_ascii_key_is_reported_before_network_use(monkeypatch):
    import pytest
    monkeypatch.setattr(settings, "gemini_api_key", "dummy-private-token-à")
    provider = Gemini()
    assert provider.client is None
    with pytest.raises(ValueError, match="Paste the complete key") as caught:
        await provider.step({"text": "नमस्ते"}, [], [])
    assert "dummy-private-token" not in str(caught.value)


def test_key_setup_rejects_bad_clipboard_without_overwriting(tmp_path, monkeypatch):
    import io
    import pytest
    from backend import setup_gemini
    monkeypatch.setattr(setup_gemini, "__file__", str(tmp_path / "setup_gemini.py"))
    config = tmp_path / ".env"
    config.write_text("WHISPER_MODEL=small\n")
    monkeypatch.setattr(setup_gemini.sys, "stdin", io.StringIO("invalid paste"))
    with pytest.raises(SystemExit):
        setup_gemini.configure(True)
    assert config.read_text() == "WHISPER_MODEL=small\n"
    monkeypatch.setattr(setup_gemini.sys, "stdin", io.StringIO("AQ.dummy-valid_key\r\n"))
    setup_gemini.configure(True)
    from backend.core.config import Settings
    assert Settings(_env_file=config).gemini_api_key == "AQ.dummy-valid_key"


def test_manually_saved_key_needs_no_setup_marker(tmp_path, monkeypatch):
    from backend.core.config import Settings
    monkeypatch.setenv("GEMINI_API_KEY", "stale-key")
    config = tmp_path / ".env"
    config.write_text("GEMINI_API_KEY=AQ.manual-test\n")
    assert Settings(_env_file=config).gemini_api_key == "AQ.manual-test"
