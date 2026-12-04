"""Explicit live test for a billing-disabled Gemini project and disposable local data."""
import argparse
import os
from pathlib import Path
import tempfile
import time


def verify_word(client, folder):
    text = 'Create a Word file named field-notes.docx in my desktop folder. Title it "Field Notes". Put this exact sentence in the body, including its final period: "The blue folder is ready."'
    run_id = client.post("/api/commands", json={"text": text}).json()["run_id"]
    for _ in range(120):
        state = client.get("/api/workspace").json()
        run = next(r for r in state["conversations"] if r["id"] == run_id)
        if run["state"] == "ERROR":
            raise RuntimeError(run["response"])
        if run["state"] == "AWAITING_APPROVAL":
            approval = state["approvals"][0]
            # Authorize only this local test artifact.
            if "field-notes.docx" not in str(approval) or "create_word" not in str(approval):
                raise RuntimeError("Unexpected tool preview; stopped before approval.")
            response = client.post(f"/api/approvals/{approval['id']}",json={"action":"approve","revision":approval["revision"]})
            response.raise_for_status()
            break
        time.sleep(1)
    else:
        raise TimeoutError("Live Word task timed out before approval.")
    from docx import Document
    document = Document(folder / "field-notes.docx")
    paragraphs = [p.text for p in document.paragraphs]
    assert "The blue folder is ready." in paragraphs, paragraphs
    print("Live natural-language Word creation, approval and DOCX readback passed.")


def verify_spreadsheet(client):
    upload = client.post("/api/spreadsheets", files={"file": (
        "Attendance.csv", b"Date,Employee,Status\n2026-12-01,Ana,Absent\n2026-12-02,Ana,Absent\n2026-12-02,Bob,Present\n"
    )})
    upload.raise_for_status()
    text = "In Attendance.csv, count distinct employees marked Absent in December 2026. Count each employee once."
    run_id = client.post("/api/commands", json={"text":text}).json()["run_id"]
    for _ in range(150):
        state = client.get("/api/workspace").json()
        run = next(r for r in state["conversations"] if r["id"] == run_id)
        if run["state"] in {"ERROR","AWAITING_APPROVAL"}:
            raise RuntimeError(run["response"])
        if run["state"] == "COMPLETED":
            assert run["result"]["data"].get("distinct") == 1, run["response"]
            print("Live goal-driven spreadsheet analysis passed:", run["response"])
            return
        time.sleep(1)
    raise TimeoutError("Live spreadsheet task timed out.")


def verify_clean_report(client):
    from io import BytesIO
    from openpyxl import load_workbook
    receipt=client.post("/api/spreadsheets",files={"file":("Expenses.csv",b"Item,Amount\nPens,12\nPens,12\nPaper,8\n")})
    receipt.raise_for_status()
    source=receipt.json()["id"]
    response=client.post("/api/commands",json={"text":"In Expenses.csv, remove duplicate rows, calculate the total Amount and create a report."})
    response.raise_for_status()
    run_id=response.json()["run_id"]
    for _ in range(240):
        state=client.get("/api/workspace").json()
        run=next(r for r in state["conversations"] if r["id"]==run_id)
        if run["state"]=="ERROR":raise RuntimeError(run["response"])
        if run["state"]=="AWAITING_APPROVAL":
            approval=state["approvals"][0]
            data=approval["payload"]
            assert data["action"]=="deduplicate_report" and data["workbook_id"]==source
            client.post(f"/api/approvals/{approval['id']}",json={"action":"approve","revision":approval["revision"]}).raise_for_status()
        if run["state"]=="COMPLETED":
            evidence=run["result"]["data"]
            assert evidence["total"]==20 and evidence["removed"]==1
            for book in (source,evidence["workbook_id"]):
                with BytesIO(client.get(f"/api/spreadsheets/{book}").content) as stream:
                    wb=load_workbook(stream,read_only=True,data_only=True)
                    try:
                        assert list(wb.active.values)==[("Item","Amount"),("Pens",12),("Paper",8)] or list(wb.active.values)==[("Item","Amount"),("Pens","12"),("Paper","8")]
                        if book!=source:assert dict(wb["Summary"].values)["total"]==20
                    finally:wb.close()
            print("Approved full-row cleanup, numeric total and report readback passed.",flush=True)
            return
        time.sleep(1)
    raise TimeoutError("Cleanup report did not complete.")


def verify_copy(client, folder):
    from docx import Document
    document=Document()
    document.add_paragraph("Keep this signed-off paragraph intact.")
    source,output=folder/"minutes.docx",folder/"backup.docx"
    document.save(source)
    text="I need a backup copy of minutes.docx called backup.docx in the same folder. Keep my original."
    run_id=client.post("/api/commands",json={"text":text}).json()["run_id"]
    for _ in range(180):
        state=client.get("/api/workspace").json()
        run=next(r for r in state["conversations"] if r["id"]==run_id)
        if run["state"]=="ERROR":raise RuntimeError(run["response"])
        if run["state"]=="AWAITING_APPROVAL":
            approval=state["approvals"][0]
            payload=approval["payload"]
            assert (payload["action"],payload["source"],payload["name"])==("copy_file",source.name,output.name)
            client.post(f"/api/approvals/{approval['id']}",json={"action":"approve","revision":approval["revision"]}).raise_for_status()
        if run["state"]=="COMPLETED":
            assert source.read_bytes()==output.read_bytes()
            print("Natural-language file backup selected a real tool; the two Word files matched byte for byte.")
            return
        time.sleep(1)
    raise TimeoutError("File backup timed out.")


def verify(scenario,provider):
    from backend.core.config import settings
    from backend.core import engine
    from fastapi.testclient import TestClient
    with tempfile.TemporaryDirectory() as temporary:
        folder = Path(temporary)
        settings.desktop_folder = ""
        documents = folder / "Documents" / "Arman Files"
        os.environ["ARMAN_DEFAULT_FILES"] = str(documents)
        settings.database_url = f"sqlite+aiosqlite:///{folder / 'verify.db'}"
        settings.llm_provider = provider
        engine.DATA_ROOT = folder
        engine.save_policy(engine.EngineSettings(mode="local" if provider=="ollama" else "cloud",
                          zero_paid=provider=="ollama",cloud_data_allowed=provider=="gemini"))
        if provider=="ollama":
            import sys
            from backend.check_engine import offline
            sys.addaudithook(offline)
        os.environ["LOCALAPPDATA"] = temporary
        from backend.main import app
        with TestClient(app) as client:
            client.headers["X-Profile-Id"] = "1"
            if scenario in {"all", "word"}:
                verify_word(client, documents)
            if scenario in {"all", "spreadsheet"}:
                verify_spreadsheet(client)
            if scenario in {"all","clean-report"}:
                verify_clean_report(client)
            if scenario in {"all","copy"}:
                documents.mkdir(parents=True,exist_ok=True)
                verify_copy(client,documents)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--scenario", choices=("all", "word", "spreadsheet","clean-report","copy"), default="all")
    parser.add_argument("--provider",choices=("gemini","ollama"),default="ollama")
    args=parser.parse_args()
    verify(args.scenario,args.provider)
