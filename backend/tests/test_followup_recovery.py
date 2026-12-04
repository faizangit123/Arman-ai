import asyncio
from io import BytesIO

from fastapi.testclient import TestClient
from openpyxl import load_workbook
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from backend import main
from backend.core.agent import AgentOrchestrator
from backend.core.llm import Call
from conftest import FakeProvider, wait_run
from test_secretary import approve, link


async def test_completed_step_cannot_remove_its_running_successor():
    agent = AgentOrchestrator(None, None, None, None)
    first, next_step = asyncio.Event(), asyncio.Event()
    previous = asyncio.create_task(first.wait())
    following = asyncio.create_task(next_step.wait())
    agent.track_task(4, previous)
    agent.track_task(4, following)
    first.set()
    await previous
    await asyncio.sleep(0)
    assert agent.tasks[4] is following
    next_step.set()
    await following
    await asyncio.sleep(0)
    assert 4 not in agent.tasks


def test_restart_after_expense_report_before_email_review(tmp_path, monkeypatch):
    engine = create_async_engine(f"sqlite+aiosqlite:///{tmp_path / 'restart.db'}")
    monkeypatch.setattr(main, "engine", engine)
    monkeypatch.setattr(main, "sessions", async_sessionmaker(engine, expire_on_commit=False))
    monkeypatch.setenv("LOCALAPPDATA", str(tmp_path))
    provider = FakeProvider()
    monkeypatch.setattr(main, "Gemini", lambda: provider)
    monkeypatch.setattr(main.settings, "llm_provider", "gemini")
    headers = {"X-Profile-Id":"1"}
    with TestClient(main.app, headers=headers) as client:
        link(client, monkeypatch, "outlook")
        prefs = client.get("/api/preferences").json()
        prefs.pop("memories")
        client.patch("/api/preferences",json={**prefs,"autonomy":2}).raise_for_status()
        source = client.post("/api/spreadsheets", files={"file":("expenses.csv",
            b"Date,Amount\n2026-12-01,20\n2026-12-10,5\n2026-11-02,100\n")}).json()["id"]
        provider.calls.append(Call("spreadsheet",dict(action="report",workbook_id=source,
            month="2026-12",date_column="Date",column="Amount",name="December.xlsx",
            next_step="Prepare an email with this report attached for sam@example.org.")))
        run = client.post("/api/commands",json={"text":"Create a December expense report and prepare an email with it attached."}).json()["run_id"]
        _, state = wait_run(client, run)
        # End this process at the durable boundary, before dispatching the next step.
        monkeypatch.setattr(client.app.state.agent,"schedule_followup",lambda *args:None)
        result = approve(client,state)
        result.raise_for_status()
        report = result.json()["data"]["workbook_id"]
        wb = load_workbook(BytesIO(client.get(f"/api/spreadsheets/{report}").content))
        assert dict(wb["Summary"].values)["total"] == 25
        provider.calls.append(Call("cloud_action",dict(provider="outlook",action="send_email",
            title="December expenses",body="Attached for review.",recipient="sam@example.org",workbook_id=report)))
    with TestClient(main.app, headers=headers) as restarted:
        task, state = wait_run(restarted,run)
        assert task["state"]=="AWAITING_APPROVAL"
        assert state["approvals"][0]["skill"]=="cloud_action"
        assert state["approvals"][0]["payload"]["workbook_id"]==report
        assert len(state["planner"]["spreadsheets"])==2
        assert not provider.calls
