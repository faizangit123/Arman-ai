"""Typed, read-only goal on a fresh disposable emulator. No microphone claims.

Usage: python -B verify_phone_plan.py adb emulator-PORT path-to-normal-review.apk
Start with a blank, unpaired, connected emulator and no ADB reverse mappings.
The script does not change the network, service settings or permissions.
"""
from datetime import datetime, timezone
from pathlib import Path
import time

from verify_actions import enter, wait_foreground
from verify_meeting import (apk, call, install_release, package, read_test_screen,
                            reduced_motion, reset_activity, shell)
from verify_meeting_reminder import enter_keyboard_path
from verification.android_evidence import labels_of, swipe
from verification.plan_evidence import PlanCard


def observe(city, earliest):
    end = time.monotonic() + 125
    direction = True
    while time.monotonic() < end:
        tree = read_test_screen()
        if tree is None:
            time.sleep(1)
            continue
        labels = labels_of(tree, package)
        result = PlanCard.read(labels, city, earliest, int(time.time()) + 5)
        if result:
            return result
        if "Stop plan" not in labels:
            gesture = swipe(tree, package, direction)
            if gesture:
                shell("input", "swipe", *gesture)
                direction = not direction
        time.sleep(2)
    raise AssertionError("No complete, fresh plan card. Do not replay timed-out input.")


def ask(phrase, city):
    start = int(time.time())
    enter(phrase, chunk_size=1)
    row = observe(city, start)
    if row.ambiguous:
        enter("India", chunk_size=1)
        row = observe(city, start)
    if row.ambiguous or row.offline or row.checked is None:
        raise AssertionError("Forecast not verified")
    print(city, row.engine, sorted(row.tools), datetime.fromtimestamp(row.checked, timezone.utc).isoformat())
    return row


def check():
    if Path(apk).name not in {"Arman-V7-shared-emulator.apk", "Arman-V7-full-emulator.apk"}:
        raise AssertionError("Use a normal review variant")
    if shell("getprop", "ro.kernel.qemu") != "1" or call("reverse", "--list").strip():
        raise AssertionError("Expected an unforwarded disposable emulator")
    if package in shell("pm", "list", "packages", package):
        raise AssertionError("Use a blank test profile. Existing installations are preserved.")
    install_release()
    reset_activity()
    enter_keyboard_path()
    first = ask("Compare train and flight to New Delhi tomorrow and check the weather", "New Delhi")
    if first.tools != {"forecast", "rail", "flight"}:
        raise AssertionError("Wrong tools in initial plan")
    corrected = ask("Ruko New Delhi nahi Jaipur sirf train", "Jaipur")
    if corrected.tools != {"forecast", "rail"} or corrected.day != first.day:
        raise AssertionError("Correction lost a slot or retained the flight")
    reset_activity()
    enter_keyboard_path()
    wait_foreground(package)
    result = ask("Refresh my plan", "Jaipur")
    if result.day != corrected.day or result.tools != corrected.tools or result.checked <= corrected.checked:
        raise AssertionError("Restart failed to recover and refresh the corrected request")
    if first.location == corrected.location or corrected.location != result.location:
        raise AssertionError("Forecast coordinates did not follow the correction and refresh")
    if any(r.engine in {"Local rules", "Local correction", "Reviewed plan"} for r in (first, corrected)) or result.engine in {"Local rules", "Local correction"}:
        raise AssertionError("Typed recovery observed but model inference degraded")
    print("Typed emulator only. Physical speech, cellular and provider inventory remain open.")


if __name__ == "__main__":
    with reduced_motion():
        check()
