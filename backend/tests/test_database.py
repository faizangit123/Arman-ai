from fastapi.testclient import TestClient
from backend.main import app
from conftest import submit
from test_approvals import draft


def test_crud_and_isolation(client):
    run, data = submit(
        client, "reminders", {"action": "create", "title": "Collect keys"}
    )
    row = data["reminders"][0]
    _, data = submit(
        client, "reminders", {"action": "complete", "reminder_id": row["id"]}
    )
    assert data["reminders"][0]["done"]
    draft(client)
    new_id = client.post("/api/profiles", json={"name": "Guest"}).json()["id"]
    workspace = client.get(
        "/api/workspace", headers={"X-Profile-Id": str(new_id)}
    ).json()
    assert all(
        workspace[k] == []
        for k in ["reminders", "contacts", "conversations", "approvals", "activity"]
    )
    _, data = submit(
        client, "reminders", {"action": "delete", "reminder_id": row["id"]}
    )
    pending = data["approvals"][0]
    assert data["reminders"] and pending["skill"] == "reminders"
    assert client.post(f"/api/approvals/{pending['id']}", json={"action":"approve","revision":1}).is_success
    assert client.get("/api/workspace").json()["reminders"] == []


def test_pending_survives_startup(client):
    item = draft(client)
    with TestClient(app, headers={"X-Profile-Id": "1"}) as restarted:
        assert restarted.get("/api/workspace").json()["approvals"] == [item]
        assert len(restarted.get("/api/profiles").json()) == 1
