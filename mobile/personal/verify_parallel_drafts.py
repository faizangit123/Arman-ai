"""Typed, offline draft recovery only. No schedule approval or speech claim.

Run with the same adb, disposable serial and review APK as verify_meeting.
Requires an empty offline disposable emulator and explicit test opt-in.
"""
import os
from pathlib import Path
import tempfile

from verify_meeting import (
    find, install_release, read_test_screen, package, reduced_motion, reset_activity, top,
)
from verify_meeting_reminder import enter_keyboard_path, goal
from verify_parallel_workspace import offline


def alert_for(tree, label, subject, owner):
    """Require one specific review card. A transcript match cannot pass."""
    found = []
    for node in tree.iter('node'):
        children = list(node)
        if not children:
            continue
        texts = [n.get('text', '').strip() for n in children if n.get('package') == owner]
        if label not in texts or subject not in texts:
            continue
        times = [t for t in texts if t.startswith('Alert · ')]
        if len(times) == 1:
            found.append(times[0])
    if len(found) != 1:
        raise AssertionError("No unique pending card with an alert")
    return found[0]


def current_time():
    offline()
    top()
    label = "Review reminder 2"
    find(label, scroll=True, exact_text=True, attempts=18)
    tree = read_test_screen()
    if tree is None:
        raise AssertionError("Review tree unavailable")
    return alert_for(tree, label, 'rinse bowl', package)


def preflight():
    if os.environ.get("ARMAN_DISPOSABLE_DRAFTS") != "1" or Path(tempfile.gettempdir()).drive.upper() != "D:":
        raise RuntimeError("Use the D profile and a disposable draft-only test boot")
    offline()


def check():
    install_release()
    reset_activity()
    enter_keyboard_path()
    offline()
    goal("remind me in 45 minutes to clean shelf and remind me in 60 minutes to rinse bowl")
    find("Pending reminder 2", scroll=True, exact_text=True, attempts=25)
    offline()
    goal("move second reminder to in 80 minutes")
    changed = current_time()
    top()
    find("Pending reminder 1", scroll=True, exact_text=True)
    offline()
    goal("cancel the first reminder")
    # A stale visible card alone is insufficient. Require the restored
    # review and its identical corrected time after process restart.
    find("Review reminder 2", scroll=True, exact_text=True)
    reset_activity()
    enter_keyboard_path()
    if current_time() != changed:
        raise AssertionError("Restored draft time differs")
    print("Second draft observed after restart. Typed UI only, no schedule approval.")


if __name__ == "__main__":
    preflight()
    with reduced_motion():
        check()
