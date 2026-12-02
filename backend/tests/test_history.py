from conftest import wait_run


def test_pin_is_owned_and_survives_recent_limit(client):
    def create(n):
        rid = client.post("/api/commands", json={"text":f"Request {n}"}).json()["run_id"]
        wait_run(client, rid)
        return rid

    first = create(0)
    path = f"/api/requests/{first}/pin"
    guest = client.post("/api/profiles", json={"name":"Second"}).json()["id"]
    assert client.patch(path, json={"pinned":True},headers={"X-Profile-Id":str(guest)}).status_code == 404
    assert client.patch(path, json={"pinned":True}).is_success
    for n in range(1,21):
        latest = create(n)
    runs = client.get("/api/workspace").json()["conversations"]
    assert runs[0]["id"] == latest
    assert len(runs) == 21 and runs[-1]["id"] == first and runs[-1]["pinned"]
    assert client.patch(path, json={"pinned":False}).is_success
    assert first not in [r["id"] for r in client.get("/api/workspace").json()["conversations"]]


def test_delete_and_visibility_are_profile_scoped(client):
    rid = client.post("/api/commands", json={"text":"Remove my request"}).json()["run_id"]
    wait_run(client, rid)
    path = f"/api/requests/{rid}"
    uid = client.post("/api/profiles", json={"name":"Guest"}).json()["id"]
    guest = {"X-Profile-Id":str(uid)}
    assert client.delete(path, headers=guest).status_code == 404
    assert client.patch("/api/history/visibility", json={"hidden":True}).is_success
    assert client.get("/api/workspace").json()["history_hidden"]
    assert not client.get("/api/workspace", headers=guest).json()["history_hidden"]
    assert client.delete(path).is_success
    snapshot = client.get("/api/workspace").json()
    assert snapshot["conversations"] == [] and snapshot["activity"] == []
    assert client.delete(path).status_code == 404
