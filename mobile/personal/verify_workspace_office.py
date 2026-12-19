"""Use an empty synthetic ArmanWorkspace, after granting the tree in DocumentsUI."""
import tempfile
from pathlib import Path
from docx import Document
from openpyxl import Workbook
from pypdf import PdfReader

from verify_meeting import call, install_release, reduced_motion, reset_activity, shell
from verify_meeting_reminder import enter_keyboard_path
from verify_travel_budget import turn, workspace


def check(folder):
    install_release()
    reset_activity()
    enter_keyboard_path()
    fixtures = {"Locked.xlsx", "Launch.docx", "Launch (updated).docx", "Plan.pdf"}
    assert "ArmanWorkspace" in shell("ls", "-1", "/sdcard/Download").splitlines()
    assert not fixtures.intersection(shell("ls", "-1", workspace).splitlines()), "Use an empty test workspace"
    source = folder / "Launch.docx"
    doc = Document()
    doc.add_heading("Original", level=1)
    doc.save(source)
    locked = folder / "Locked.xlsx"
    book = Workbook()
    book.active["B3"] = 5000
    book.active.protection.sheet = True
    book.save(locked)
    book.close()
    for path in (source, locked):
        call("push", str(path), workspace + "/" + path.name)
    turn("In Locked.xlsx change cell B3 to 4800", "Where should I save")
    turn("save here", "This workbook is protected")
    assert not any(n.startswith("Locked (") for n in shell("ls", "-1", workspace).splitlines())
    turn("discard draft", "discarded the unsaved draft")
    print("Protected workbook refused before creating a copy.", flush=True)
    turn("In Word document Launch append Travel Friday", "Where should I save")
    turn("save here", "Saved and checked Launch (updated).docx")
    result = folder / "revised.docx"
    call("pull", workspace + "/Launch (updated).docx", str(result))
    paragraphs = Document(result).paragraphs
    assert [p.text for p in paragraphs] == ["Original", "Travel Friday"]
    assert paragraphs[0].style.name == "Heading 1"
    for path in (source, locked):
        original = folder / ("returned-" + path.name)
        call("pull", workspace + "/" + path.name, str(original))
        assert path.read_bytes() == original.read_bytes()
    print("Word heading, appended paragraph and both unchanged originals verified.", flush=True)
    turn("Create a PDF named Plan saying Travel Friday", "Where should I save")
    turn("save here", "Saved and checked Plan.pdf")
    pdf = folder / "result.pdf"
    call("pull", workspace + "/Plan.pdf", str(pdf))
    reader = PdfReader(pdf)
    assert len(reader.pages) == 1 and reader.pages[0].get_contents().get_data()
    print("PDF has a nonempty page.", flush=True)
    assert "Travel Friday" in reader.pages[0].extract_text()
    print("PDF text matched.", flush=True)


if __name__ == "__main__":
    with reduced_motion(), tempfile.TemporaryDirectory() as local:
        check(Path(local))
