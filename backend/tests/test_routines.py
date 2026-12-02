from datetime import UTC, datetime, timedelta
from sqlalchemy import update

from backend.core import cloud
from backend.core.database import Routine
from backend.core.routines import run_due
from conftest import submit
from test_secretary import approve, link


def test_auto_permission_is_per_account(client, monkeypatch):
    link(client, monkeypatch, "outlook")
    link(client, monkeypatch, "google")
    sent = []

    async def capture(token, method, url, **kwargs):
        sent.append(url)
        return {}

    monkeypatch.setattr(cloud, "request", capture)
    assert client.patch(
        "/api/connections/outlook/automatic", json={"enabled": True}
    ).is_success
    args = dict(
        action="send_email",
        title="Hello",
        body="Hi there",
        recipient="friend@example.org",
    )
    _, data = submit(client, "cloud_action", dict(args, provider="outlook"))
    assert sent and not data["approvals"]
    _, data = submit(client, "cloud_action", dict(args, provider="google"))
    assert data["approvals"] and len(sent) == 1
    link(client, monkeypatch, "outlook")
    assert client.get("/api/workspace").json()["planner"]["automatic"] == []


def test_scheduled_delivery_pause_and_stop(client, monkeypatch):
    link(client, monkeypatch, "google")
    sent = []

    async def capture(*args, **kwargs):
        sent.append(1)
        return {}

    monkeypatch.setattr(cloud, "request", capture)
    args = dict(
        label="Morning check-in",
        first_run=(datetime.now(UTC) + timedelta(hours=1)).isoformat(),
        repeat="every_24_hours",
        operation=dict(
            provider="google",
            action="send_email",
            recipient="friend@example.org",
            title="Schedule",
            body="Ready for today?",
        ),
    )
    _, data = submit(client, "schedule_routine", args)
    assert not data["planner"]["routines"]
    assert approve(client, data).is_success
    agent = client.app.state.agent

    async def due():
        async with agent.sessions.begin() as db:
            await db.execute(update(Routine).values(next_run=1))

    client.portal.call(due)
    client.patch("/api/system/pause", json={"paused": True})
    client.portal.call(run_due, agent)
    assert not sent
    client.patch("/api/system/pause", json={"paused": False})
    client.portal.call(run_due, agent)
    client.portal.call(run_due, agent)
    assert len(sent) == 1
    assert client.post("/api/routines/1/stop").is_success
    client.portal.call(due)
    client.portal.call(run_due, agent)
    assert len(sent) == 1
