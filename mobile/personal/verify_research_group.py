"""Typed two-question check on a connected, disposable Arman Android emulator.

Run with adb path, emulator serial and the locally built review APK as arguments.
Only synthetic questions are entered. This does not verify microphone or audio.
"""
import os
import re
import time

from verification.android_evidence import swipe, labels_of
from verify_actions import enter, wait_foreground
from verify_meeting import (
    install_release, package, read_test_screen, reduced_motion, reset_activity, shell,
)
from verify_meeting_reminder import enter_keyboard_path


def observe(topics):
    deadline = time.monotonic() + 165
    seen = set()
    observed = set()
    complete = metrics = None
    while time.monotonic() < deadline:
        tree = read_test_screen()
        if tree is None:
            time.sleep(1)
            continue
        labels = labels_of(tree, package)
        visible = "\n".join(labels)
        if "Stop checking sources" in visible:
            if "started" not in seen:
                seen.add("started")
                print("Checking sources in app", flush=True)
            time.sleep(1)
            continue
        for i, topic in enumerate(topics, 1):
            subject = f"{i}. {topic}"
            if subject in visible.lower():
                observed.add(subject)
        marker = re.search(r"Research · (\d+) of 2 with sources", visible, re.I)
        if marker:
            complete = int(marker[1])
        for label in labels:
            if label not in seen and (
                label.lower().startswith(("research ·", "web sources ·", "checked 20", "mwmbl ·", "wiby ·"))
                or "of 2 questions" in label or "of 2 with sources" in label
            ):
                print(label[:440], flush=True)
                seen.add(label)
        result = re.search(r"Last check · (\d+) started · (\d+) questions in progress at peak · ([\d.]+) s", visible)
        if result:
            metrics = int(result[1]), int(result[2]), float(result[3])
            assert 0 < metrics[1] <= metrics[0] <= 2
        if complete == 2 and len(observed) == 2 and metrics:
            print(f"Started {metrics[0]}, peak in flight {metrics[1]}, elapsed {metrics[2]}s. Typed only.", flush=True)
            print("Two distinct questions and two sourced results in Android UI", flush=True)
            return
        if complete is not None and complete < 2 and "Refresh web sources" in visible:
            break
        earlier = "Refresh web sources" in visible or "Web sources ·" in visible
        gesture = swipe(tree, package, earlier)
        if not gesture:
            break
        shell("input", "swipe", *gesture)
        time.sleep(.8)
    raise AssertionError(f"Two sourced results unverified. Sourced count {complete}, rows {sorted(observed)}")


def check():
    topics = os.getenv("ARMAN_TEST_GROUP", "gravity,friction").lower().split(",")
    assert len(topics) == 2 and len(set(topics)) == 2
    assert all(re.fullmatch(r"[a-z]+(?: [a-z]+){0,4}", topic) and 3 <= len(topic) <= 48 for topic in topics)
    assert shell("settings", "get", "global", "airplane_mode_on") == "0"
    install_release()
    print("Installed review build", flush=True)
    reset_activity()
    enter_keyboard_path()
    print("Keyboard ready", flush=True)
    if os.getenv("ARMAN_TEST_MIXED") == "1":
        phrase = f"{topics[0]} kya hai aur {topics[1]} kya hai"
    else:
        phrase = f"What is {topics[0]} and what is {topics[1]}"
    enter(phrase, chunk_size=3)
    print("Submitted two public questions", flush=True)
    observe(topics)
    wait_foreground(package)


if __name__ == "__main__":
    with reduced_motion():
        check()
