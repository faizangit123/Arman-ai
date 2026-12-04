from unittest.mock import AsyncMock
import time
from google.genai import errors
import pytest

from backend.core import engine
from backend.core.llm import Gemini, Turn
from backend.mobile_relay import app as relay
from fastapi.testclient import TestClient


def test_owner_controls(client):
    headers={"origin":"http://localhost:5173"}
    assert client.post("/api/system/gemini",headers=headers,json={"key":"AQ.example.token"}).status_code==409
    assert client.put("/api/engine",json={"mode":"local"}).status_code==403
    assert client.put("/api/engine",headers=headers,json={"mode":"cloud","zero_paid":True}).status_code==422
    saved=client.put("/api/engine",headers=headers,json={"mode":"private","context":2048})
    assert saved.status_code==200 and engine.policy().mode=="private" and engine.policy().context==2048


@pytest.mark.parametrize("mode,zero,private,quota",[
    ("auto",True,False,False),("private",False,False,False),
    ("auto",False,True,False),("auto",False,False,True)
])
async def test_routing_privacy_and_quota(tmp_path,monkeypatch,mode,zero,private,quota):
    monkeypatch.setattr(engine,"DATA_ROOT",tmp_path)
    engine.save_policy(engine.EngineSettings(mode=mode,zero_paid=zero))
    router=Gemini(api_key="")
    router.managed=True
    router.client=AsyncMock()
    router.verify_cloud_model=AsyncMock()
    router.cloud_step=AsyncMock(side_effect=errors.ClientError(429,{"error":{"message":"quota"}}))
    router.local=AsyncMock()
    router.local.installed_model.return_value="test-local"
    router.local.step.return_value=Turn(text="local response")
    reply=await router.step({"text":"Explain a complex plan.","private_context":private},[],[])
    assert reply.text=="local response" and router.last_route["provider"]=="Ollama"
    assert router.cloud_step.await_count==int(quota)
    if quota:assert router.cooldown_until>time.monotonic()


def test_relay_demands_https_and_live_pass():
    with TestClient(relay,base_url="http://localhost") as client:
        assert client.post("/chat",json={"text":"hello"}).status_code==403
    with TestClient(relay,base_url="https://localhost") as client:
        assert client.post("/chat",json={"text":"hello"}).status_code==401
