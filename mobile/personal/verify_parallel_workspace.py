"""Typed offline integration probe for a disposable review emulator.

Requires a fresh empty pre-granted ArmanWorkspace, airplane mode with all
networks disconnected, and a local Office viewer for the handoff path.
Set ARMAN_COPY_ONLY=1 on a separate fresh boot to decline opening.
No account or provider.
Only the original synthetic document is pushed. The Android app must create
the copy. No approval is replayed after an interrupted or uncertain result.
"""
import os
import re
from pathlib import Path
import tempfile
import time

from docx import Document
from verify_actions import enter
from verify_meeting import (
    call, find, install_release, package, read_test_screen, reduced_motion,
    reset_activity, shell, start, top,
)
from verify_meeting_reminder import enter_keyboard_path
from verify_travel_budget import workspace


def offline():
    if shell("getprop", "ro.kernel.qemu") != "1":
        raise RuntimeError("Disposable emulator required")
    if shell("settings", "get", "global", "airplane_mode_on") != "1":
        raise RuntimeError("Offline boot required")
    state = shell("dumpsys", "connectivity")
    if "Active default network: none" not in state:
        raise RuntimeError("A connection might be active")


def entries():
    return set(shell("ls", "-1A", workspace).splitlines())


def reviewed_tap(label):
    # Only one visible enabled accessibility node in Arman's own window
    # can grant this approval. Do not reuse a pre-scroll coordinate.
    top()
    find(label, scroll=True, exact_text=True, attempts=14)
    for _ in range(8):
        tree = read_test_screen()
        nodes = [] if tree is None else [
            n for n in tree.iter("node") if n.get("package") == package
            and n.get("enabled") == "true" and n.get("clickable") == "true"
            and label in (n.get("text"), n.get("content-desc"))
        ]
        if len(nodes) == 1:
            left, upper, right, lower = map(int, re.findall(r"-?\d+", nodes[0].get("bounds")))
            if left >= 0 and upper >= 0 and right > left and lower > upper:
                shell("input", "tap", str((left+right)//2), str((upper+lower)//2))
                return
        time.sleep(.5)
    raise AssertionError("Approval target unavailable")


def foreground_viewer(activity, viewers):
    # A launcher, chooser or unrelated task becoming visible is not
    # proof that a viewer accepted a document.
    for line in activity.splitlines():
        if 'mResumedActivity' not in line and 'topResumedActivity' not in line:
            continue
        match = re.search(r"\bu0\s+([\w.]+)/([\w.$]+)", line)
        if match and match[1] in viewers and match[1] not in ('android', package):
            return not any(token in match[2] for token in ('ResolverActivity', 'ChooserActivity'))
    return False


def check(folder):
    offline()
    if os.environ.get("ARMAN_DISPOSABLE_WORKSPACE") != "1" or entries():
        raise RuntimeError("A fresh disposable Android workspace is required")
    candidates = shell("cmd", "package", "query-activities", "--components",
                       "-a", "android.intent.action.VIEW", "-d", "content://fixture/document/sample.docx",
                       "-t", "application/vnd.openxmlformats-officedocument.wordprocessingml.document")
    viewers = {line.strip().split('/')[0] for line in candidates.splitlines()
               if re.fullmatch(r"[\w.]+/[\w.$]+", line.strip())}
    copy_only = os.environ.get("ARMAN_COPY_ONLY") == "1"
    if not copy_only and not viewers.difference({'android', package}):
        raise RuntimeError("No matching document viewer. No test file written.")
    install_release()
    reset_activity()
    enter_keyboard_path()
    source = folder / "garden.docx"
    doc = Document()
    doc.add_heading("Original heading", level=1)
    doc.save(source)
    offline()
    call("push", str(source), workspace + "/" + source.name)
    assert entries() == {source.name}
    enter("what is shale and in word garden append inspect fence then open the saved copy and what is mica",
          chunk_size=2)
    find("Review a separate copy", scroll=True, attempts=30)
    for label in ("garden.docx", "inspect fence", "Retry question 1", "Retry question 2"):
        top()
        find(label, scroll=True, attempts=15)
    assert entries() == {source.name}
    offline()
    reviewed_tap("Save copy only" if copy_only else "Save copy and open in viewer")
    target = "garden (updated).docx"
    end = time.monotonic() + 35
    while target not in entries() and time.monotonic() < end:
        time.sleep(1)
    # The directory entry alone cannot prove either a receipt or a handoff.
    if target not in entries():
        raise AssertionError("Copy not found. Inspect the folder without approving again.")
    if copy_only:
        find("Verified copy", scroll=True, attempts=20)
        find("Saved separately", scroll=True, exact_text=True)
        if foreground_viewer(shell("dumpsys", "activity", "activities"), viewers):
            raise AssertionError("Unexpected viewer in the foreground")
    else:
        for _ in range(24):
            activity = shell("dumpsys", "activity", "activities")
            if foreground_viewer(activity, viewers):
                break
            time.sleep(.5)
        else:
            raise AssertionError("No foreground viewer observed. Check the copy without approving again.")
        start()
        find("Verified copy", scroll=True, attempts=20)
        find("Viewer launch accepted", scroll=True)
    offline()
    local = folder / "checked.docx"
    call("pull", workspace + "/" + target, str(local))
    paragraphs = Document(local).paragraphs
    assert [p.text for p in paragraphs] == ["Original heading", "inspect fence"]
    assert paragraphs[0].style.name == "Heading 1"
    original = folder / "original.docx"
    call("pull", workspace + "/" + source.name, str(original))
    assert original.read_bytes() == source.read_bytes()
    reset_activity()
    enter_keyboard_path()
    assert entries() == {source.name, target}
    outcome = "copy-only receipt" if copy_only else "foreground viewer handoff"
    print("One verified disposable edit,", outcome, "and two pending reads. Typed input only.")


if __name__ == "__main__":
    if Path(tempfile.gettempdir()).drive.upper() != "D:":
        raise SystemExit("Use the D-drive environment")
    offline()
    if os.environ.get("ARMAN_DISPOSABLE_WORKSPACE") != "1" or entries():
        raise RuntimeError("Fresh disposable Android workspace required")
    with reduced_motion(), tempfile.TemporaryDirectory() as folder:
        check(Path(folder))
