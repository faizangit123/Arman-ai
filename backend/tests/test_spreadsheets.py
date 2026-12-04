from io import BytesIO
from openpyxl import load_workbook
from conftest import submit, wait_run
from test_secretary import approve, link
from backend.core import cloud
from backend.core.sheet_monitor import refresh_dashboards


def upload(client):
    raw = b"Date,Employee,Status,Hours\n2026-12-01,Ana,Absent,0\n2026-12-01,Ana,Absent,0\n2026-11-30,Bob,Absent,0\n2026-12-02,Bob,Present,8\n"
    r = client.post("/api/spreadsheets", files={"file": ("Attendance.csv", raw)})
    assert r.is_success, r.text
    return r.json()["id"], raw


def test_distinct_goal_checks_month_status_and_duplicates(client):
    bid, source = upload(client)
    request = {"text":"In Attendance.csv, count unique employees marked Absent in Dec 2026. Count each employee once."}
    run, _ = wait_run(client, client.post("/api/commands",json=request).json()["run_id"])
    assert run["state"] == "COMPLETED"
    assert run["result"]["data"] == {"column":"Employee","month":"2026-12","distinct":1,"rows":2,"status":"Absent"}
    assert client.get(f"/api/spreadsheets/{bid}?format=original").content == source


def test_distinct_count_does_not_guess_ambiguous_columns(client):
    csv = b"Date,Attendance Date,Employee,Status\n2026-12-02,2026-11-02,Jane,Present\n"
    client.post("/api/spreadsheets",files={"file":("Records.csv",csv)}).raise_for_status()
    request = {"text":"In Records.csv, count unique employees marked Present in December 2026"}
    run, _ = wait_run(client,client.post("/api/commands",json=request).json()["run_id"])
    assert run["state"] == "ERROR" and "single date column" in run["response"]


def test_month_and_recovery(client):
    bid, original = upload(client)
    _, d = submit(
        client,
        "spreadsheet",
        dict(
            action="analyze",
            workbook_id=bid,
            filters={"Status": "Absent"},
            month="2026-12",
            date_column="Date",
            column="Employee",
        ),
    )
    assert d["conversations"][0]["result"]["data"]["distinct"] == 1
    _, d = submit(client, "spreadsheet", dict(action="deduplicate", workbook_id=bid))
    assert d["planner"]["spreadsheets"][0]["revision"] == 1
    assert approve(client, d).is_success
    assert (
        len(client.get(f"/api/spreadsheets/{bid}?format=csv").content.splitlines()) == 4
    )
    _, d = submit(
        client, "spreadsheet", dict(action="restore", workbook_id=bid, revision=1)
    )
    assert approve(client, d).is_success
    assert (
        len(client.get(f"/api/spreadsheets/{bid}?format=csv").content.splitlines()) == 5
    )
    assert client.get(f"/api/spreadsheets/{bid}?format=original").content == original
    other = client.post("/api/profiles", json={"name": "Guest"}).json()["id"]
    assert (
        client.get(
            f"/api/spreadsheets/{bid}", headers={"X-Profile-Id": str(other)}
        ).status_code
        == 404
    )


def test_dashboard_and_send(client, monkeypatch):
    bid, _ = upload(client)
    run, _ = submit(
        client,
        "spreadsheet",
        dict(action="dashboard", workbook_id=bid, group_by="Status", column="Hours"),
    )
    rid = run["result"]["data"]["workbook_id"]
    _, d = submit(
        client,
        "spreadsheet",
        dict(
            action="append", workbook_id=bid, rows=[["2026-12-03", "Ana", "Present", 8]]
        ),
    )
    assert approve(client, d).is_success
    client.portal.call(refresh_dashboards, client.app.state.agent)
    raw = client.get(f"/api/spreadsheets/{rid}").content
    wb = load_workbook(BytesIO(raw))
    assert wb["Summary"]["B2"].value == 5 and wb["Summary"]._charts
    link(client, monkeypatch, "outlook")
    sent = []

    async def capture(token, method, url, **kw):
        sent.append(kw["json"])
        return {}

    monkeypatch.setattr(cloud, "request", capture)
    _, d = submit(
        client,
        "cloud_action",
        dict(
            provider="outlook",
            action="send_email",
            title="Report",
            body="Attached",
            recipient="sam@example.org",
            workbook_id=rid,
        ),
    )
    assert approve(client, d).is_success
    from base64 import b64decode

    assert b64decode(sent[0]["message"]["attachments"][0]["contentBytes"]) == raw


def test_concurrent_snapshot(client):
    bid, _ = upload(client)
    _, d = submit(
        client, "spreadsheet", dict(action="delete_rows", workbook_id=bid, position=3)
    )
    first = d["approvals"][0]
    _, d = submit(
        client,
        "spreadsheet",
        dict(action="formula", workbook_id=bid, cell="E2", value="=SUM(D2:D5)"),
    )
    assert approve(client, d).is_success
    assert (
        client.post(
            f"/api/approvals/{first['id']}", json={"action": "approve", "revision": 1}
        ).status_code
        == 409
    )
    wb = load_workbook(BytesIO(client.get(f"/api/spreadsheets/{bid}").content))
    assert wb.active["E2"].value == "=SUM(D2:D5)"


def test_cloud_blank_range_verified(client, monkeypatch):
    link(client, monkeypatch, "google")
    cells = []
    methods = []

    async def fake(token, method, url, **kwargs):
        methods.append(method)
        if method == "PUT":
            cells.extend(kwargs["json"]["values"])
        return {"values": cells}

    monkeypatch.setattr(cloud, "request", fake)
    args = dict(
        action="write_empty_range",
        provider="google",
        file_id="demo",
        sheet="Data",
        address="A1:B1",
        rows=[["Name", "Value"]],
    )
    _, data = submit(client, "cloud_spreadsheet", args)
    assert not methods
    assert approve(client, data).is_success and methods == ["GET", "GET", "PUT", "GET"]
    _, data = submit(client, "cloud_spreadsheet", args)
    assert approve(client, data).status_code == 502
    assert methods.count("PUT") == 1


def test_message_feed_records_once(client, monkeypatch):
    from backend.skills.sheet_feed_skill import update_feeds
    from datetime import datetime, UTC, timedelta

    link(client, monkeypatch, "outlook")
    _, data = submit(
        client,
        "sheet_feed",
        dict(source="outlook", name="Inbox.xlsx", sender="team@example.org"),
    )
    assert approve(client, data).is_success
    stamp = (datetime.now(UTC) + timedelta(seconds=1)).isoformat()

    async def fake(*args, **kwargs):
        return {
            "value": [
                dict(
                    id="id-1",
                    receivedDateTime=stamp,
                    subject="Status",
                    bodyPreview="=1+2",
                    **{"from": {"emailAddress": {"address": "team@example.org"}}},
                )
            ]
        }

    monkeypatch.setattr(cloud, "request", fake)
    for _ in range(2):
        client.portal.call(update_feeds, client.app.state.agent)
    book = load_workbook(BytesIO(client.get("/api/spreadsheets/1").content))
    assert book.active.max_row == 2 and book.active["D2"].data_type == "s"


def test_csv_and_legacy_excel_roundtrip(client):
    bid, _ = upload(client)
    legacy = client.get(f"/api/spreadsheets/{bid}?format=xls")
    assert legacy.content.startswith(b"\xd0\xcf")
    res = client.post(
        "/api/spreadsheets", files={"file": ("legacy.xls", legacy.content)}
    )
    assert res.is_success, res.text
    raw = client.get("/api/spreadsheets/" + str(res.json()["id"])).content
    assert load_workbook(BytesIO(raw)).active["B2"].value == "Ana"


def test_send_current_activity_report(client, monkeypatch):
    import base64

    link(client, monkeypatch, "outlook")
    sent = []

    async def capture(token, method, url, **kwargs):
        sent.append(kwargs["json"]["message"]["attachments"][0])
        return {}

    monkeypatch.setattr(cloud, "request", capture)
    submit(client, "reminders", {"action": "create", "title": "Send report"})
    _, data = submit(
        client,
        "cloud_action",
        dict(
            provider="outlook",
            action="send_email",
            recipient="manager@example.org",
            title="Activities",
            body="This week's report",
            activity_report_period="last_7_days",
        ),
    )
    assert approve(client, data).is_success
    wb = load_workbook(BytesIO(base64.b64decode(sent[0]["contentBytes"])))
    assert any("reminders" in row for row in wb["Records"].values)
def test_named_workbook_count_requires_execution(client):
    from conftest import wait_run
    uploaded=client.post("/api/spreadsheets",files={"file":("sample.csv",b"Name,Status\nA,Absent\n")})
    uploaded.raise_for_status()
    reply=client.post("/api/commands",json={"text":"In sample.csv, count distinct names."})
    run,_=wait_run(client,reply.json()["run_id"])
    assert run["state"]=="ERROR" and "No calculation has been verified" in run["response"]
