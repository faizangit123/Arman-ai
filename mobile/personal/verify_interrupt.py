"""Send a second recording during live TTS and check the new request's response."""
import os
import re
import time
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor

from verify_actions import enter
from verify_meeting import open_composer
from verify_meeting_reminder import enter_keyboard_path
from verify_meeting import call, find, install_release, package, reduced_motion, reset_activity, shell, tap
from verify_next_action import wait_for_mic
from verify_voice import inject, prepare_audio


def check():
    prepare_audio()
    install_release()
    shell("pm", "grant", package, "android.permission.RECORD_AUDIO")
    reset_activity()
    enter_keyboard_path()
    # A long, real note leaves enough playback time for a separate recording.
    enter("make a note that the meeting agenda includes the garden layout the spring planting schedule and the budget for the new greenhouse", chunk_size=1)
    find("Saved in your phone memory.")
    reset_activity()
    tap("Speak to Arman", exact_text=True)
    pid = shell("pidof", package).split()[0]
    wait_for_mic(pid, 0)
    inject("readnotes")
    # Start late in the old single-shot recognizer's silent window. The word
    # "What" previously arrived just before that window closed.
    for _ in range(100):
        log=call("logcat", "-d", "--pid="+pid, "-s", "ExpoSpeechService")
        recognition=re.search(r"transcript=\s*read my notes",log,re.I)
        if recognition and "Start recognition." in log[recognition.end():]:
            break
        time.sleep(.1)
    else:
        if not recognition:
            raise AssertionError("Android never transcribed the initial read-notes fixture.")
        raise AssertionError("Read-notes was recognized but no playback recognition window opened.")
    delay=float(os.environ.get("ARMAN_TEST_INTERRUPT_DELAY_SECONDS","2.1"))
    if not 0 <= delay <= 10:
        raise ValueError("Choose a playback delay from 0 to 10 seconds.")
    time.sleep(delay)
    def observe_playback():
        shell("uiautomator","dump","/sdcard/arman-playback.xml")
        ui=shell("cat","/sdcard/arman-playback.xml")
        # Captions reveal the audible prefix. Requiring the final word before
        # interruption would reward displaying the entire answer too early.
        nodes = ET.fromstring(ui).iter("node")
        words = " ".join(n.get("text", "") for n in nodes).lower()
        return 'text="Speaking"' in ui and "meeting" in words and "greenhouse" not in words
    with ThreadPoolExecutor(max_workers=1) as pool:
        observation=pool.submit(observe_playback)
        inject("interruptTime")
        assert observation.result(), "Active playback of the fixture note could not be observed."
    for _ in range(12):
        shell("uiautomator", "dump", "/sdcard/arman-interrupt.xml")
        screen = shell("cat", "/sdcard/arman-interrupt.xml")
        nodes=ET.fromstring(screen).iter("node")
        if any(re.fullmatch(r'\d{1,2}:\d{2}:\d{2}(?:\s*[AP]M)?',node.get("text",""),re.I) for node in nodes):
            tap("End voice conversation", exact_text=True)
            open_composer()
            find("What time is it", attempts=5)
            print(f"After {delay:g}s, interruption preserved the clock request including 'What' in chat and returned the local time.", flush=True)
            return
    raise AssertionError("The clock result was not observed during the active voice conversation.")


if __name__ == "__main__":
    with reduced_motion():
        check()
