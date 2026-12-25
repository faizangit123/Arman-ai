"""Measure B01 on a disposable 412 x 892 dp Android emulator, using a review APK."""
import re
import time

from verification.home_reference import voice_disk
from verify_meeting import (
    install_release, read_test_screen, reduced_motion, reset_activity, shell, tap,
)
from verify_meeting_reminder import enter_keyboard_path


def bounds(tree, label, density):
    nodes = [row for row in tree.iter("node") if row.get("content-desc") == label]
    assert len(nodes) == 1, f"Expected one {label!r}, got {len(nodes)}"
    left, top, right, bottom = [int(x) / density for x in re.findall(r"-?\d+", nodes[0].get("bounds"))]
    return ((left + right) / 2, (top + bottom) / 2, right - left, bottom - top)


def check():
    width, height = map(int, re.findall(r"(\d+)x(\d+)", shell("wm", "size"))[-1])
    density = int(shell("wm", "density").split()[-1]) / 160
    assert (width / density, height / density) == (412, 892), "Use a 412 x 892 dp test profile"
    assert float(shell("settings", "get", "system", "font_scale")) == 1
    install_release()
    reset_activity()
    enter_keyboard_path()
    for _ in range(20):
        tree = read_test_screen()
        if tree is None:
            time.sleep(1)
            continue
        labels = {n.get("content-desc") for n in tree.iter("node")}
        if "Close keyboard and keep draft" in labels:
            tap("Close keyboard and keep draft", exact_text=True)
        elif "Back to home" in labels:
            tap("Back to home", exact_text=True)
        elif "Speak to Arman" in labels and any(n.get("text") == "Ready" for n in tree.iter("node")):
            break
        time.sleep(1)
    else:
        raise AssertionError("Could not reach Ready on Home")
    # The still pose has no interactive stage. Its visible dimensions must
    # be measured in the rendered frame, independent of accessibility nodes.
    if "Interact with Arman" in labels:
        print("Stage center and canvas size (dp)", bounds(tree, "Interact with Arman", density))
    cx, cy, diameter = voice_disk("Standard", 412, 892)
    for label, x, size in (("Open camera", 88, 50), ("Speak to Arman", cx, diameter),
                           ("Type a message", 324, 50)):
        measured = bounds(tree, label, density)
        print(label, measured, flush=True)
        expected = (x, cy, size, size)
        assert all(abs(a - b) <= 2 for a, b in zip(measured, expected)), (label, measured, expected)
    assert "Message or note" not in labels, "Unexpected editor on Home"


if __name__ == "__main__":
    with reduced_motion():
        check()
