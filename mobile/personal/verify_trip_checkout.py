"""Disposable ArmanV6 only. Run with the separate OfflineTripTest APK in airplane mode."""
from pathlib import Path
import re
import time

from verify_actions import enter, wait_foreground
from verify_meeting import (apk, call, install_release, package, read_test_screen, reduced_motion,
                            reset_activity, shell)
from verify_meeting_reminder import enter_keyboard_path


def guard():
    assert Path(apk).name == "OfflineTripTest.apk"
    assert call("emu", "avd", "name").splitlines()[0].strip() == "ArmanV6"
    assert shell("settings", "get", "global", "airplane_mode_on") == "1"
    assert shell("settings", "get", "global", "wifi_on") == "0"
    assert "824x1784" in shell("wm", "size")


def locate(text, button=False):
    # The receipt and the reviewed total can be above the fold. Never tap a
    # transcript match or a partially hidden control under the dock.
    for step in range(19):
        tree = read_test_screen()
        if tree is None:
            continue
        for node in tree.iter("node"):
            if node.get("package") != package:
                continue
            if not button:
                if text in node.get("text", "") or text in node.get("content-desc", ""):
                    return
                continue
            if node.get("content-desc") != text or node.get("clickable") != "true" or node.get("enabled") != "true":
                continue
            left, top, right, bottom = map(int, re.findall(r"\d+", node.get("bounds")))
            if top >= 140 and bottom <= 1550 and bottom - top >= 60:
                return ((left + right) // 2, (top + bottom) // 2)
        if step > 2:
            start, end = (550, 1050) if step % 7 < 3 else (1050, 550)
            shell("input", "swipe", "370", str(start), "370", str(end), "440")
        time.sleep(.6)
    raise AssertionError("Missing checkout element " + text)


def press(text):
    guard()
    wait_foreground(package)
    x, y = locate(text, button=True)
    shell("input", "tap", str(x), str(y))


def prepare():
    guard()
    install_release()
    reset_activity()
    enter_keyboard_path()
    enter("Find trains from Delhi to Jaipur tomorrow for two people in 3A under 5000", chunk_size=3)
    locate("Sandbox checkout")
    press("Compare fares")
    locate("Choose option 2")
    print("The trip card displayed two test fares.", flush=True)
    press("Choose option 2")
    locate("Coupon rejected")
    press("Review fare")
    locate("Fare changed from")
    print("The selected test fare changed before approval.", flush=True)


def resume_review():
    enter("Pause trip", chunk_size=2)
    locate("Resume trip")
    reset_activity()
    enter_keyboard_path()
    enter("Resume trip", chunk_size=2)
    locate("Review fare")
    press("Review fare")
    locate("Approve sandbox checkout for ₹4,500")
    print("After restart a new review showed the revised amount.", flush=True)


def submit_once():
    # Never loop this action. Once pressed, only the provider status can run.
    press("Approve sandbox checkout for ₹4,500")
    print("Pressed the reviewed test action once.", flush=True)
    locate("Outcome unknown")
    locate("Check booking status")


def reconcile():
    reset_activity()
    enter_keyboard_path()
    press("Check booking status")
    locate("Booking confirmed. Ticket issuance is pending.")
    locate("TEST-ONLY-27")
    print("Recovered the test booking reference without resubmission. Ticket pending.", flush=True)


if __name__ == "__main__":
    with reduced_motion():
        prepare()
        resume_review()
        submit_once()
        reconcile()
