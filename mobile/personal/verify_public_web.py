"""Typed public read only on a disposable, connected Arman emulator.

Choose a fresh, non-sensitive non-news subject with ARMAN_TEST_SUBJECT.
ARMAN_TEST_REFINEMENT can narrow the same topic with a public aspect
before an optional refresh and correction. For an English mechanism question
use ARMAN_TEST_MECHANISM=does or do. ARMAN_TEST_DEFINITION_LINKS=1 checks
only fresh links on an attributed or paired definition card. It cannot
qualify an answer, an online model, or speech. No microphone is exercised.
"""
import os
import re
import time
from datetime import datetime, timezone
from verification.android_evidence import WebObservation, bounds, labels_of, swipe, typed_timing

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
        timing = typed_timing(labels)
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


def observe(subject, requested, previous=None, refinement="", *, mechanism=False):
    links_only = os.getenv('ARMAN_TEST_DEFINITION_LINKS') == '1'
    deadline = time.monotonic() + 240
    evidence = WebObservation(subject, previous or {}, requested=requested, refinement=refinement, mechanism=mechanism)
    earlier = True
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
        # Only the redacted provider and timestamp summary may leave the capture.
        if links_only and evidence.definition_links():
            print(evidence.report(), flush=True)
            print('Definition links visible. Wording and speech not evaluated.', flush=True)
            return dict(evidence.definition_cards)
        if (not links_only and evidence.ready() and (os.getenv('ARMAN_TEST_COMPARISON') != '1' or evidence.comparison())
                and (os.getenv('ARMAN_TEST_TIMED_ANSWER') != '1' or evidence.timed_comparison())):
            print(evidence.report(), flush=True)
            print("Two independently linked attributions. Check passage relevance separately.", flush=True)
            return evidence.coverage()
        if evidence.unavailable and evidence.marker:
            raise AssertionError(f"Fresh results unavailable. {evidence.report()}")
        if "Refresh web sources" in labels:
            earlier = True
        elif evidence.marker and (evidence.citations or links_only) and not evidence.providers:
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
    refinement = os.getenv("ARMAN_TEST_REFINEMENT", "").lower()
    if refinement:
        if (not re.fullmatch(r"[a-z]{3,20}(?: [a-z]{3,20}){0,2}", refinement)
                or set(refinement.split()).intersection(subject.split())
                or re.search(r"\b(?:personal|private|mail|contact|address|home|our|your|account|password|phone|send|pay|open|buy|book|call|text|file|messages|bank|orders|delete|search|save|change|check)\b", refinement)):
            raise ValueError("Use a distinct public, non-personal aspect for the follow-up")
    mechanism = os.getenv("ARMAN_TEST_MECHANISM", "")
    if mechanism and (mechanism not in ("do", "does") or os.getenv("ARMAN_TEST_MIXED") or refinement):
        raise ValueError("Choose one English process question before an optional refresh or correction")
    links_only = os.getenv('ARMAN_TEST_DEFINITION_LINKS') == '1'
    if links_only and (mechanism or refinement or any(os.getenv(k) == '1' for k in
            ('ARMAN_TEST_COMPARISON', 'ARMAN_TEST_TIMED_ANSWER'))):
        raise ValueError('Definition card inspection cannot establish an attributed or timed answer')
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
    if mechanism:
        phrase = "How " + mechanism + " " + subject + " work"
    requested = datetime.now(timezone.utc)
    enter(phrase, chunk_size=1)
    print("Typed public question submitted", flush=True)
    first = observe(subject, requested, mechanism=bool(mechanism))
    wait_foreground(package)
    if os.getenv("ARMAN_TEST_TIMING") == "1":
        observe_timing()
    if refinement:
        requested = datetime.now(timezone.utc)
        enter(("Aur " if os.getenv("ARMAN_TEST_MIXED") else "What about ") + refinement, chunk_size=1)
        first = observe(subject, requested, first, refinement)
        wait_foreground(package)
        print("Newly checked attributed answer to a typed follow-up", flush=True)
    if os.getenv("ARMAN_TEST_REFRESH") == "1":
        requested = datetime.now(timezone.utc)
        enter("Check again", chunk_size=1)
        first = observe(subject, requested, first, refinement, mechanism=bool(mechanism))
        wait_foreground(package)
        print("New definition links checked" if links_only else "New checks for both linked sources", flush=True)
    if correction:
        requested = datetime.now(timezone.utc)
        enter("Actually " + correction, chunk_size=1)
        observe(correction, requested, first)
        wait_foreground(package)
        print("New topic and definition links visible" if links_only else
              "Typed correction reached a new public topic and attributed sources", flush=True)
    if links_only:
        print("Definition card inspection only. No answer, provider inference or audio assertion.", flush=True)
        return
    print("Typed Android discovery and attributed page results observed. No audio assertion.", flush=True)


if __name__ == "__main__":
    with reduced_motion():
        check()
