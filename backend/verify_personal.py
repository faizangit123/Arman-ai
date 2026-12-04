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


def verify(scenario):
    from backend.core.config import settings
    from fastapi.testclient import TestClient
    with tempfile.TemporaryDirectory() as temporary:
        folder = Path(temporary)
        settings.desktop_folder = temporary
        settings.database_url = f"sqlite+aiosqlite:///{folder / 'verify.db'}"
        settings.llm_provider = "gemini"
        os.environ["LOCALAPPDATA"] = temporary
        from backend.main import app
        with TestClient(app) as client:
            client.headers["X-Profile-Id"] = "1"
            if scenario in {"all", "word"}:
                verify_word(client, folder)
            if scenario in {"all", "spreadsheet"}:
                verify_spreadsheet(client)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--scenario", choices=("all", "word", "spreadsheet"), default="all")
    verify(parser.parse_args().scenario)
