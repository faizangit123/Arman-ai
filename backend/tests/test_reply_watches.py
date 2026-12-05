import pytest
from sqlalchemy import update
from backend.core import cloud
from backend.core.database import ReplyWatch
from backend.core.reply_watches import run_reply_checks
from conftest import submit
from test_secretary import approve, link


@pytest.mark.parametrize("scenario", ["reply", "absent", "provider error", "cancelled", "account changed"])
def test_reviewed_reply_check(client,monkeypatch,scenario):
    link(client,monkeypatch,"google")
    reads=[]
    async def request(token,method,url,**kwargs):
        if method=="POST":
            return {"id":"original","threadId":"thread1"}
        assert url.endswith("/threads/thread1") and kwargs["params"]["format"]=="metadata"
        reads.append(url)
        if scenario=="provider error":
            raise ValueError("Token expired")
        def message(mid,date,labels,addr):
            return {"id":mid,"internalDate":str(date),"labelIds":labels,
                    "payload":{"headers":[{"name":"From","value":addr}]}}
        messages=[message("old",5,[],"friend@example.org"),message("original",10,["SENT"],"me@example.org"),
                  message("different",12,[],"someone@example.org"),message("draft",20,["DRAFT"],"friend@example.org")]
        if scenario=="reply":
            messages.append(message("reply",30,["INBOX"],"Friend <FRIEND@example.org>"))
        return {"id":"thread1","messages":messages}
    monkeypatch.setattr(cloud,"request",request)
    _,data=submit(client,"cloud_action",dict(provider="google",action="send_email",title="Interview",
                 body="Can we meet?",recipient="friend@example.org",check_reply_after_hours=48))
    assert "48 hours" in str(data["approvals"])
    assert approve(client,data).is_success
    planner=lambda:client.get("/api/workspace").json()["planner"]
    check=planner()["reply_checks"][0]
    assert check["status"]=="watching"
    if scenario=="cancelled":
        assert client.post("/api/reply-checks/"+str(check["id"])+"/stop").is_success
    elif scenario=="account changed":
        link(client,monkeypatch,"google")
    agent=client.app.state.agent
    async def move_due():
        async with agent.sessions.begin() as db:
            await db.execute(update(ReplyWatch).values(due=1,next_check=1))
    client.portal.call(move_due)
    client.portal.call(run_reply_checks,agent)
    client.portal.call(run_reply_checks,agent)
    expected={"absent":"draft ready","reply":"reply received","provider error":"retrying",
              "cancelled":"cancelled","account changed":"account changed"}
    assert planner()["reply_checks"][0]["status"]==expected[scenario]
    assert len([note for note in planner()["notes"] if note["folder"]=="Follow-ups"])==int(scenario=="absent")
    assert len(reads)==int(scenario not in {"cancelled","account changed"})
