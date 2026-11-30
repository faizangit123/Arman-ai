from concurrent.futures import ThreadPoolExecutor
from conftest import submit


def draft(client):
    submit(
        client,
        "contacts",
        {
            "action": "save",
            "name": "Ana",
            "relationship": "Mom",
            "email": "ana@example.org",
        },
    )
    before = client.fake.steps
    run, data = submit(
        client,
        "draft_action",
        {
            "recipient_name": "Mom",
            "channel": "email",
            "subject": "Visit",
            "draft_body": "See you soon.",
        },
    )
    assert run["state"] == "AWAITING_APPROVAL"
    assert client.fake.steps == before + 1
    return data["approvals"][0]


def test_edit_and_single_handoff(client):
    item = draft(client)
    path = "/api/approvals/" + str(item["id"])
    assert client.post(
        path, json={"action": "edit", "draft_body": "Tomorrow?", "revision": 1}
    ).is_success
    assert (
        client.post(path, json={"action": "approve", "revision": 1}).status_code == 409
    )
    with ThreadPoolExecutor(2) as pool:
        responses = list(
            pool.map(
                lambda _: client.post(path, json={"action": "approve", "revision": 2}),
                range(2),
            )
        )
    assert sorted(r.status_code for r in responses) == [200, 409]
    data = next(r.json()["data"] for r in responses if r.is_success)
    assert data["mailto"] == "mailto:ana@example.org?subject=Visit&body=Tomorrow%3F"


def test_paused_cancel_and_owner(client):
    item = draft(client)
    path = "/api/approvals/" + str(item["id"])
    other = client.post("/api/profiles", json={"name": "Family"}).json()["id"]
    assert (
        client.post(
            path,
            headers={"X-Profile-Id": str(other)},
            json={"action": "approve", "revision": 1},
        ).status_code
        == 404
    )
    client.patch("/api/system/pause", json={"paused": True})
    assert (
        client.post(path, json={"action": "approve", "revision": 1}).status_code == 409
    )
    assert client.post(path, json={"action": "cancel", "revision": 1}).is_success
    assert (
        client.post(path, json={"action": "approve", "revision": 2}).status_code == 409
    )
