import asyncio
from conftest import submit, wait_run
from backend.main import app
from backend.core.llm import Call, Turn
from backend.skills.youtube_skill import YouTube


class Premium(YouTube):
    name = "premium"
    min_plan = "pro"


def test_rbac_and_disabled_skills(client):
    registry = app.state.agent.registry
    registry.register(Premium())
    uid = client.post("/api/profiles", json={"name": "Guest"}).json()["id"]
    client.headers["X-Profile-Id"] = str(uid)
    assert (
        client.patch("/api/skills/youtube", json={"enabled": False}).status_code == 403
    )
    assert client.patch("/api/system/pause", json={"paused": True}).status_code == 403
    assert client.post("/api/profiles", json={"name": "Another"}).status_code == 403
    run, data = submit(client, "premium", {})
    assert run["state"] == "ERROR"
    assert not next(s for s in data["skills"] if s["name"] == "premium")["allowed"]
    from backend.core.database import UserProfile

    admin = UserProfile(id=1, name="Me", role="admin", plan_tier="free")
    assert "premium" in {t["name"] for t in registry.get_tools_for_llm(admin)}
    client.headers["X-Profile-Id"] = "1"
    assert client.patch("/api/skills/youtube", json={"enabled": False}).is_success
    run, _ = submit(client, "youtube", {})
    assert run["state"] == "ERROR"


def test_pause_blocks_late_results(client, monkeypatch):
    async def slow(*args):
        await asyncio.sleep(5)
        return Turn(calls=[Call("reminders", {"action": "create", "title": "Late"})])

    monkeypatch.setattr(client.fake, "step", slow)
    rid = client.post("/api/commands", json={"text": "Make a reminder"}).json()[
        "run_id"
    ]
    assert client.patch("/api/system/pause", json={"paused": True}).is_success
    assert client.post("/api/commands", json={"text": "Again"}).status_code == 409
    run, data = wait_run(client, rid)
    assert run["state"] == "ERROR" and not data["reminders"]
