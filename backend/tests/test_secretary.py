from urllib.parse import parse_qs, urlsplit

import pytest
from conftest import submit

from backend.core import cloud
from backend.core.monitor import check_inbox


def approve(client, data):
    return client.post(
        "/api/approvals/" + str(data["approvals"][0]["id"]),
        json={"action": "approve", "revision": 1},
    )


def test_whatsapp_review_edit_and_link(client):
    _, data = submit(
        client,
        "draft_action",
        dict(
            channel="whatsapp", recipient_name="+1 (202) 555-0101", draft_body="Coffee?"
        ),
    )
    item = data["approvals"][0]
    assert "wa.me" not in str(item)
    path = "/api/approvals/" + str(item["id"])
    assert client.post(
        path,
        json={"revision": 1, "action": "edit", "draft_body": "Meet at 4 & bring tea?"},
    ).is_success
    handoff = client.post(path, json={"revision": 2, "action": "approve"}).json()[
        "data"
    ]["whatsapp"]
    assert handoff.startswith("https://wa.me/12025550101?")
    assert parse_qs(urlsplit(handoff).query)["text"] == ["Meet at 4 & bring tea?"]


def test_calendar_conflicts_and_isolation(client):
    args = dict(
        action="book",
        title="Team review",
        start="2029-01-03T09:30:00+05:30",
        end="2029-01-03T10:00:00+05:30",
    )
    _, data = submit(client, "schedule", args)
    assert not data["planner"]["appointments"]
    assert approve(client, data).is_success
    run, data = submit(client, "schedule", args)
    assert "overlaps" in run["response"]
    run, _ = submit(
        client, "calendar", dict(start=args["start"], end="2029-01-03T11:00:00+05:30")
    )
    assert run["result"]["data"]["first_available"] == "2029-01-03T04:30:00+00:00"
    other = client.post("/api/profiles", json={"name": "Family"}).json()["id"]
    assert (
        client.get("/api/workspace", headers={"X-Profile-Id": str(other)}).json()[
            "planner"
        ]["appointments"]
        == []
    )


def test_import_and_deadlines(client):
    nid = client.post(
        "/api/documents", files={"file": ("thread.txt", "A: Let's book Friday.")}
    ).json()["id"]
    run, _ = submit(client, "notebook", dict(action="read", note_id=nid))
    assert "Friday" in run["result"]["data"]["body"]
    assert client.get(f"/api/documents/{nid}").text == "A: Let's book Friday."
    other = client.post("/api/profiles", json={"name": "Family"}).json()["id"]
    assert (
        client.get(
            f"/api/documents/{nid}", headers={"X-Profile-Id": str(other)}
        ).status_code
        == 404
    )
    _, data = submit(
        client,
        "reminders",
        dict(action="create", title="Confirm meeting", due="2020-01-01T00:00:00Z"),
    )
    assert data["planner"]["alerts"] == ["Overdue · Confirm meeting"]
    client.patch("/api/system/pause", json={"paused": True})
    assert not client.get("/api/workspace").json()["planner"]["alerts"]


def link(client, monkeypatch, service):
    monkeypatch.setattr(cloud.settings, service + "_client_id", "demo")

    async def token(*args, **kwargs):
        return {"access_token": "testing", "refresh_token": "refresh-testing"}

    monkeypatch.setattr(cloud, "tokens", token)
    url = client.post("/api/connections/" + service).json()["url"]
    query = parse_qs(urlsplit(url).query)
    assert query["code_challenge_method"] == ["S256"]
    callback = "/api/connections/" + service + "/callback"
    args = dict(code="test", state=query["state"][0])
    assert client.get(callback, params=args).is_success
    assert client.get(callback, params=args).status_code == 400


@pytest.mark.parametrize("provider", ["google", "outlook"])
def test_remote_send_requires_single_approval(client, monkeypatch, provider):
    link(client, monkeypatch, provider)
    sent = []

    async def request(token, method, url, **kw):
        sent.append((method, url, kw))
        return {"id":"test-message","threadId":"test-thread"} if provider=="google" else {}

    monkeypatch.setattr(cloud, "request", request)
    _, data = submit(
        client,
        "cloud_action",
        dict(
            provider=provider,
            action="send_email",
            title="Meeting",
            body="Ready?",
            recipient="me@example.org",
            cc=["copy@example.org"],
            bcc=["private@example.org"],
        ),
    )
    assert not sent
    assert "refresh-testing" not in str(data)
    item=data["approvals"][0]
    assert "CC: copy@example.org" in item["payload"]["destination"]
    path=f"/api/approvals/{item['id']}"
    assert client.post(path,json={"action":"edit","revision":1,"subject":"Revised subject","draft_body":"Revised body"}).is_success
    assert not sent
    assert approve(client,data).status_code==409
    result=client.post(path,json={"action":"approve","revision":2})
    assert result.is_success, result.text
    if provider=="google":
        import base64
        from email import message_from_bytes
        mail=message_from_bytes(base64.urlsafe_b64decode(sent[0][2]["json"]["raw"]))
        assert (mail["Subject"],mail["Cc"],mail["Bcc"])==("Revised subject","copy@example.org","private@example.org")
        assert result.json()["data"]["message_id"]=="test-message"
    else:
        message=sent[0][2]["json"]["message"]
        assert message["subject"]=="Revised subject"
        assert message["bccRecipients"][0]["emailAddress"]["address"]=="private@example.org"
        assert result.json()["data"]["status"]=="accepted" and sent[0][2]["expected_status"]==202
    assert approve(client, data).status_code == 409
    assert len(sent) == 1 and sent[0][0] == "POST"


def test_uncertain_outcome_cannot_repeat(client, monkeypatch):
    link(client, monkeypatch, "outlook")

    async def timeout(*args, **kw):
        raise TimeoutError()

    monkeypatch.setattr(cloud, "request", timeout)
    _, data = submit(
        client,
        "cloud_action",
        dict(
            provider="outlook", action="create_task", item_id="my-list", title="Review"
        ),
    )
    assert approve(client, data).status_code == 502
    assert approve(client, data).status_code == 409


def test_opt_in_watch(client, monkeypatch):
    link(client, monkeypatch, "google")
    latest = iter(["a", "b"])

    async def inbox(*args, **kwargs):
        return {"messages": [{"id": next(latest)}]}

    monkeypatch.setattr(cloud, "request", inbox)
    assert client.patch(
        "/api/connections/google/watch", json={"enabled": True}
    ).is_success
    for _ in range(2):
        client.portal.call(check_inbox, client.app.state.agent, 1)
    assert (
        "New mail in Google"
        in client.get("/api/workspace").json()["planner"]["alerts"][0]
    )


def test_approval_continues_requested_followup(client):
    from conftest import wait_run

    from backend.core.llm import Call

    run, data = submit(
        client,
        "schedule",
        dict(
            action="book",
            title="Review",
            start="2029-01-03T09:30:00Z",
            end="2029-01-03T10:00:00Z",
            next_step="Create a reminder to prepare notes.",
        ),
    )
    client.fake.calls.append(
        Call("reminders", {"action": "create", "title": "Prepare notes"})
    )
    assert approve(client, data).is_success
    finished, data = wait_run(client, run["id"])
    assert finished["state"] == "COMPLETED"
    assert data["reminders"][0]["title"] == "Prepare notes"


def test_booking_conflict_prevents_cloud_write(client, monkeypatch):
    link(client, monkeypatch, "google")
    calls = []

    async def occupied(_, method, url, **kwargs):
        calls.append(method)
        return {"items": [{"status": "confirmed"}]}

    monkeypatch.setattr(cloud, "request", occupied)
    _, data = submit(
        client,
        "cloud_action",
        dict(
            provider="google",
            action="book_event",
            title="Meet",
            start="2029-01-03T09:30:00Z",
            end="2029-01-03T10:00:00Z",
        ),
    )
    assert approve(client, data).status_code == 502
    assert calls == ["GET"]


def test_google_document_uses_approved_body(client, monkeypatch):
    link(client, monkeypatch, "google")
    calls = []

    async def capture(_, method, url, **kwargs):
        calls.append((url, kwargs))
        return {"id": "abc"}

    monkeypatch.setattr(cloud, "request", capture)
    _, data = submit(
        client,
        "cloud_action",
        dict(
            provider="google",
            action="create_document",
            title="Notes",
            body="Approved content",
        ),
    )
    assert not calls
    assert approve(client, data).is_success
    assert b"Approved content" in calls[0][1]["content"]
    assert calls[0][1]["params"] == {"uploadType": "multipart"}
