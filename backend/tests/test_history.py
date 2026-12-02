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
