"""Typed multi-question check on a connected, disposable Arman Android emulator.

Run with adb path, emulator serial and the locally built review APK as arguments.
Only synthetic questions are entered. This does not verify microphone or audio.
"""
import os
import re
import time

from verification.android_evidence import swipe, labels_of, GroupEvidence
from verify_actions import enter, wait_foreground
from verify_meeting import (
    install_release, package, read_test_screen, reduced_motion, reset_activity, shell,
)
from verify_meeting_reminder import enter_keyboard_path


def observe(topics):
    deadline = time.monotonic() + 165
    evidence = GroupEvidence(topics)
    while time.monotonic() < deadline:
        tree = read_test_screen()
        if tree is None:
            time.sleep(1)
            continue
        labels = labels_of(tree, package)
        visible = "\n".join(labels)
        sample = evidence.observe(labels)
        if sample:
            print("Typed Android UI only", sample, flush=True)
            return
        if "Stop checking sources" in visible:
            time.sleep(1)
            continue
        earlier = "Clear question list" in visible or ("Questions · " in visible and not evidence.header)
        gesture = swipe(tree, package, earlier)
        if not gesture:
            break
        shell("input", "swipe", *gesture)
        time.sleep(.8)
    raise AssertionError(f"Unverified group. Matched {len(evidence.rows)} of {len(topics)} rows")


def check():
    topics = [t.strip() for t in os.getenv("ARMAN_TEST_GROUP", "gravity,friction").lower().split(",")]
    if not 2 <= len(topics) <= 4 or len(set(topics)) != len(topics):
        raise ValueError('Use two to four distinct synthetic public topics')
    assert all(re.fullmatch(r"[a-z]+(?: [a-z]+){0,4}", topic) and 3 <= len(topic) <= 48 for topic in topics)
    assert shell("settings", "get", "global", "airplane_mode_on") == "0"
    install_release()
    print("Installed review build", flush=True)
    reset_activity()
    enter_keyboard_path()
    print("Keyboard ready", flush=True)
    if os.getenv("ARMAN_TEST_MIXED") == "1":
        phrase = " aur ".join(f"{topic} kya hai" for topic in topics)
    else:
        phrase = " and ".join(f"what is {topic}" for topic in topics)
    enter(phrase, chunk_size=3)
    print(f"Submitted {len(topics)} public questions", flush=True)
    observe(topics)
    wait_foreground(package)


if __name__ == "__main__":
    with reduced_motion():
        check()
