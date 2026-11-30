import pytest
from starlette.websockets import WebSocketDisconnect


def test_ws_and_quick_actions(client, monkeypatch):
    urls = []
    monkeypatch.setattr("webbrowser.open", lambda url: urls.append(url) or True)
    with client.websocket_connect(
        "/api/ws?profile_id=1", headers={"origin": "http://localhost:5173"}
    ) as ws:
        assert ws.receive_json()["type"] == "refresh"
        rid = client.post(
            "/api/commands", json={"text": "YouTube", "quick": "youtube"}
        ).json()["run_id"]
        while True:
            event = ws.receive_json()
            if event.get("state") == "COMPLETED":
                assert (
                    event["result"]["data"]["url"] == urls[0] and event["run_id"] == rid
                )
                break
    assert len(urls) == 1
    assert client.fake.steps == 0


@pytest.mark.parametrize(
    "uid,origin", [("999", "http://localhost:5173"), ("1", "https://outside.example")]
)
def test_ws_validation(client, uid, origin):
    with (
        pytest.raises(WebSocketDisconnect),
        client.websocket_connect(
            f"/api/ws?profile_id={uid}", headers={"origin": origin}
        ),
    ):
        pass
