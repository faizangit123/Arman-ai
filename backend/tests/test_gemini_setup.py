from unittest.mock import AsyncMock
import os
from google.genai import errors
from backend.api import system
from backend.core.config import Settings
from backend.core.llm import Turn
from backend.core.engine import EngineSettings, save_policy


def test_verified_key_is_used_and_survives_old_shell_key(client, monkeypatch, tmp_path):
    save_policy(EngineSettings(zero_paid=False))
    monkeypatch.setattr(system, "ROOT", tmp_path)
    monkeypatch.setattr(system.settings, "gemini_api_key", "")
    monkeypatch.setenv("GEMINI_API_KEY", "old-value")
    (tmp_path / ".env").write_text("WHISPER_MODEL=small\n")
    candidate = AsyncMock()
    candidate.step.return_value = Turn(text="OK")
    monkeypatch.setattr(system, "Gemini", lambda api_key: candidate)
    result = client.post("/api/system/gemini", headers={"origin":"http://localhost:5173"},
                         json={"key":"AQ.example.token"})
    assert result.status_code == 200 and "AQ.example" not in result.text
    assert Settings(_env_file=tmp_path / ".env").gemini_api_key == "AQ.example.token"
    if os.name=="nt":
        assert "AQ.example.token" not in (tmp_path/".env").read_text()
        assert "dpapi:v1:" in (tmp_path/".env").read_text()
    assert system.settings.gemini_api_key == "AQ.example.token"


def test_rejection_preserves_configuration(client, monkeypatch, tmp_path):
    save_policy(EngineSettings(zero_paid=False))
    monkeypatch.setattr(system, "ROOT", tmp_path)
    config = tmp_path / ".env"
    config.write_text("GEMINI_API_KEY=previous\n")
    candidate = AsyncMock()
    candidate.step.side_effect = errors.ClientError(403, {"error":{"message":"private material"}})
    monkeypatch.setattr(system, "Gemini", lambda api_key: candidate)
    path = "/api/system/gemini"
    body = {"key":"AQ.dummy"}
    assert client.post(path, json=body).status_code == 403
    result = client.post(path, headers={"origin":"http://localhost:5173"},json=body)
    assert result.status_code == 502 and "private material" not in result.text
    assert config.read_text() == "GEMINI_API_KEY=previous\n"
    uid = client.post("/api/profiles",json={"name":"Guest"}).json()["id"]
    assert client.post(path,headers={"X-Profile-Id":str(uid),"origin":"http://localhost:5173"},json=body).status_code == 403
