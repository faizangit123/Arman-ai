"""Typed public read only on a disposable, connected Arman emulator.

Choose a fresh, non-sensitive non-news subject with ARMAN_TEST_SUBJECT.
The optional second turn exercises a new lookup on the same topic.
"""
import os
import re
import time
from verification.android_evidence import WebObservation, bounds, labels_of, swipe

from verify_actions import enter, wait_foreground
from verify_meeting import (
    install_release, package, read_test_screen, reduced_motion, reset_activity, shell,
)
from verify_meeting_reminder import enter_keyboard_path


def observe_timing():
    """Optional callback observation after a typed answer, never a speech assertion."""
    tapped = False
    for _ in range(6):
        tree = read_test_screen()
        if tree is None:
            time.sleep(1)
            continue
        labels = labels_of(tree, package)
        timing = next((s for s in labels if s.startswith("From request acceptance · Typed ·")
                       and "Audio not measured." in s), None)
        if timing:
            print(timing, flush=True)
            return
        if not tapped:
            toggle = next((bounds(node) for node in tree.iter("node")
                           if node.get("package") == package and
                           "Show turn timing" in {node.get("text"), node.get("content-desc")}), None)
            if toggle:
                x, y, right, bottom = toggle
                if right > x and bottom > y:
                    shell("input", "tap", str((x + right) // 2), str((y + bottom) // 2))
                    tapped = True
                    time.sleep(1)
                    continue
        gesture = swipe(tree, package, False)
        if not gesture:
            break
        shell("input", "swipe", *gesture)
        time.sleep(.8)
    raise AssertionError("Typed timing panel not observed. Keep playback timing open.")


def observe(subject, previous=None):
    deadline = time.monotonic() + 240
    evidence = WebObservation(subject, previous or {})
    earlier = True
    seen = set()
    reversals = 0
    while time.monotonic() < deadline:
        tree = read_test_screen()
        if tree is None:
            time.sleep(1)
            continue
        labels = labels_of(tree, package)
        state = evidence.see(labels)
        if state != "observed":
            time.sleep(1.5)
            continue
        for label in labels:
            if label not in seen and label.startswith((
                "mwmbl ·", "wiby ·", "Web sources ·", "Checked ", "https://",
                "Earlier results.", "I couldn’t verify an answer.", "Jawab verify nahi hua."
            )):
                print(label[:420], flush=True)
                seen.add(label)
            if (label not in seen and subject in label.lower() and
                    (" reports, " in label or " ke mutabik, " in label)):
                # Print the complete public comparison once, not each partial caption.
                if evidence.citations and label.endswith((".", "।")):
                    print(label[:950], flush=True)
                    seen.add(label)
        if evidence.ready():
            print(evidence.report(), flush=True)
            print("Two independently linked attributions. Check passage relevance separately.", flush=True)
            return evidence.coverage()
        if evidence.unavailable and evidence.marker:
            raise AssertionError(f"Fresh results unavailable. {evidence.report()}")
        if "Refresh web sources" in labels:
            earlier = True
        elif evidence.marker and evidence.citations and not evidence.providers:
            earlier = False
        if evidence.repeated >= 1:
            earlier = not earlier
            reversals += 1
            if reversals > 3:
                break
        gesture = swipe(tree, package, earlier)
        if gesture:
            shell("input", "swipe", *gesture)
        elif evidence.repeated:
            break
        time.sleep(.8)
    raise AssertionError(f"Matching clock, provider or attribution missing. {evidence.report()}")


def check():
    subject = os.environ["ARMAN_TEST_SUBJECT"].lower()
    assert re.fullmatch(r"[a-z ]{3,55}", subject)
    correction = os.getenv("ARMAN_TEST_CORRECTION", "").lower()
    if correction:
        assert correction != subject and re.fullmatch(r"[a-z ]{3,55}", correction)
        assert subject not in correction and correction not in subject
    reconnect = os.getenv("ARMAN_TEST_RECONNECT") == "1"
    assert shell("settings", "get", "global", "airplane_mode_on") == ("1" if reconnect else "0")
    install_release()
    print("Normal edition installed", flush=True)
    reset_activity()
    enter_keyboard_path()
    print("Keyboard entry ready", flush=True)
    if reconnect:
        shell("cmd", "connectivity", "airplane-mode", "disable")
        shell("svc", "wifi", "enable")
        for _ in range(30):
            if "VALIDATED" in shell("dumpsys", "connectivity"):
                break
            time.sleep(1)
        else:
            raise AssertionError("No validated network after launch")
        print("Network restored before typing", flush=True)
    phrase = subject.capitalize() + " kya hai" if os.getenv("ARMAN_TEST_MIXED") else "What is " + subject
    enter(phrase, chunk_size=1)
    print("Typed public question submitted", flush=True)
    first = observe(subject)
    wait_foreground(package)
    if os.getenv("ARMAN_TEST_TIMING") == "1":
        observe_timing()
    if os.getenv("ARMAN_TEST_REFRESH") == "1":
        enter("Check again", chunk_size=1)
        first = observe(subject, first)
        wait_foreground(package)
        print("New checks for both linked sources", flush=True)
    if correction:
        enter("Actually " + correction, chunk_size=1)
        observe(correction, first)
        wait_foreground(package)
        print("Typed correction reached a new public topic and attributed sources", flush=True)
    print("Typed Android discovery and attributed page results observed. No audio assertion.", flush=True)


if __name__ == "__main__":
    with reduced_motion():
        check()
