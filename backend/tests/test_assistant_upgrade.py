import time
from datetime import datetime
import pytest
from sqlalchemy import select
from fastapi.testclient import TestClient
from backend.api.mobile import device_app,digest
from backend.core.database import CloudAccount,WorkflowJob,DeviceJob
from backend.core.vault import unseal
from backend.core.workflows import tick
from backend.core.llm import Call
from backend.core.llm import Turn
from conftest import submit,wait_run
from test_secretary import link,approve


def test_invalid_tool_arguments_can_be_corrected_before_dispatch(client, monkeypatch):
    observations = []
    async def step(history, tools, results):
        observations.append(results)
        if len(observations) == 1:
            return Turn(calls=[Call("reminders", {"action": "unsupported"})])
        if len(observations) == 2:
            assert results[0][1]["issues"]
            return Turn(calls=[Call("reminders", {"action":"create", "title":"Collect parcel", "due":"2030-01-01"})])
        return Turn(text="Reminder recorded.")
    monkeypatch.setattr(client.fake, "step", step)
    response=client.post("/api/commands",json={"text":"Remember to collect the parcel."})
    run,workspace=wait_run(client,response.json()["run_id"])
    assert run["state"]=="COMPLETED"
    assert [r["title"] for r in workspace["reminders"]]==["Collect parcel"]


def settings(client,**changes):
    prefs=client.get("/api/preferences").json()
    prefs.pop("memories")
    return client.patch("/api/preferences",json={**prefs,**changes})


def test_suggestion_review_and_local_routing(client):
    settings(client,autonomy=1)
    run,data=submit(client,"reminders",{"action":"create","title":"test"})
    assert run["state"]=="COMPLETED" and "Suggested" in run["response"] and not data["reminders"]
    settings(client,autonomy=2)
    run,data=submit(client,"reminders",{"action":"create","title":"test"})
    assert run["state"]=="AWAITING_APPROVAL" and not data["reminders"]
    assert approve(client,data).is_success
    settings(client,autonomy=3)
    before=client.fake.steps
    resp=client.post("/api/commands",json={"text":"Time kya hai?"})
    assert wait_run(client,resp.json()["run_id"])[0]["state"]=="COMPLETED"
    assert client.fake.steps==before


def test_memory_and_quiet_hours(client):
    assert client.post("/api/memories",json={"title":"Meetings","detail":"Prefer mornings"}).is_success
    assert len(client.get("/api/preferences").json()["memories"])==1
    other=client.post("/api/profiles",json={"name":"Other"}).json()["id"]
    assert client.get("/api/preferences",headers={"X-Profile-Id":str(other)}).json()["memories"]==[]
    settings(client,memory_enabled=False,do_not_disturb=True)
    assert client.post("/api/memories",json={"title":"Another","detail":"Hi"}).status_code==409
    _,data=submit(client,"reminders",{"action":"create","title":"Late","due":"2020-01-01"})
    assert data["planner"]["alerts"]==[]


def test_workflow_queue_deduplicates(client):
    _,d=submit(client,"workflow_builder",dict(label="Morning",goal="What time is it?",trigger="daily",local_time="00:00"))
    assert approve(client,d).is_success
    agent=client.app.state.agent
    for _ in range(2):client.portal.call(tick,agent)
    async def jobs():
        async with agent.sessions() as db:return list(await db.scalars(select(WorkflowJob)))
    result=client.portal.call(jobs)
    assert len(result)==1
    assert wait_run(client,result[0].run_id)[0]["state"]=="COMPLETED"
    assert client.get("/api/workflows").json()[0]["last"]=="COMPLETED"


def test_vault_and_phone_bridge(client,monkeypatch):
    link(client,monkeypatch,"outlook")
    agent=client.app.state.agent
    async def stored():
        async with agent.sessions() as db:return await db.scalar(select(CloudAccount.refresh_token))
    ciphertext=client.portal.call(stored)
    assert ciphertext.startswith("fernet:v1:") and unseal(ciphertext)=="refresh-testing"
    codes={digest("unit-test-code"):(1,time.monotonic()+10)}
    device=TestClient(device_app(agent,codes))
    body={"code":"unit-test-code","label":"Handset"}
    token=device.post("/pair",json=body).json()["token"]
    assert device.post("/pair",json=body).status_code==403
    device.headers["Authorization"]="Bearer "+token
    assert device.get("/api/profiles").status_code==404
    assert device.post("/share",json={"text":"Meeting confirmed"}).is_success
    assert device.post("/poll",json={"battery":75}).is_success
    result = device.post("/desktop-status", json={"action":"time"}).json()
    assert result["state"] == "COMPLETED" and result["message"]
    assert device.post("/desktop-status", json={"action":"send_email"}).status_code == 422
    assert client.get("/api/devices").json()[0]["battery"]==75
    _,d=submit(client,"android_companion",dict(action="sms",device_id=1,recipient="+12025550123",text="Hello"))
    assert approve(client,d).is_success
    assert device.post("/poll",json={"battery":75}).json()["job"]["body"]=="Hello"
    assert device.post("/poll",json={"battery":74}).json()["job"] is None
    assert client.delete("/api/devices/1").is_success
    assert device.post("/share",json={"text":"Rejected"}).status_code==401


def test_desktop_docs_and_notice_isolation(client,tmp_path,monkeypatch):
    from backend.core.config import settings as config
    from backend.core.notices import deadlines
    from docx import Document
    monkeypatch.setattr(config,"desktop_folder",str(tmp_path))
    _,d=submit(client,"desktop_documents",dict(action="create_word",name="review.docx",title="Review",sections=["Confirm the schedule."]))
    assert not (tmp_path/"review.docx").exists()
    assert approve(client,d).is_success
    assert Document(tmp_path/"review.docx").paragraphs[-1].text=="Confirm the schedule."
    run,_=submit(client,"desktop_documents",dict(action="create_word",name="../other.docx"))
    assert run["state"]=="ERROR"
    submit(client,"reminders",{"action":"create","title":"Send notes","due":"2020-03-01"})
    for _ in range(2):client.portal.call(deadlines,client.app.state.agent)
    data=client.get("/api/notifications").json()
    assert len(data["items"])==1
    assert client.post("/api/notifications/1/dismiss").is_success
    assert not client.get("/api/notifications").json()["items"]


def test_dynamic_permissions_restrict_automatic_send(client,monkeypatch):
    from backend.core import cloud
    link(client,monkeypatch,"outlook")
    assert client.patch("/api/connections/outlook/automatic",json={"enabled":True}).is_success
    settings(client,autonomy=4,trust_rules={"actions":["send_email"],"recipients":["allowed@example.org"],"hours":[]})
    _,d=submit(client,"cloud_action",dict(provider="outlook",action="send_email",recipient="other@example.org",title="Test",body="Hi"))
    assert d["approvals"][0]["skill"]=="cloud_action"
def test_personal_file_folder_is_scoped(tmp_path,monkeypatch):
    import pytest
    from backend.core.config import settings
    from backend.skills.files_skill import path_for
    monkeypatch.setattr(settings,"desktop_folder","")
    root=tmp_path/"Documents"/"Arman Files"
    monkeypatch.setenv("ARMAN_DEFAULT_FILES",str(root))
    assert path_for("notes.docx")==root/"notes.docx" and root.is_dir()
    with pytest.raises(ValueError):
        path_for("../other.docx")
    custom=tmp_path/"chosen"
    custom.mkdir()
    monkeypatch.setattr(settings,"desktop_folder",str(custom))
    assert path_for("notes.docx")==custom/"notes.docx"
