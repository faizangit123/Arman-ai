"""Send a second recording during live TTS and check the new request's response."""
import re
import time

from verify_actions import enter
from verify_meeting import call, find, install_release, package, reduced_motion, reset_activity, shell, tap
from verify_voice import inject, prepare_audio


def check():
    prepare_audio()
    install_release()
    shell("pm", "grant", package, "android.permission.RECORD_AUDIO")
    reset_activity()
    tap("Type a message", exact_text=True)
    # A long, real note leaves enough playback time for a separate recording.
    enter("Make a note that the meeting agenda includes the garden layout the spring planting schedule and the budget for the new greenhouse", chunk_size=5)
    find("Saved in your phone memory.")
    reset_activity()
    tap("Speak to Arman", exact_text=True)
    pid = shell("pidof", package).split()[0]
    for _ in range(100):
        if call("logcat", "-d", "--pid=" + pid, "-s", "ExpoSpeechService").count("Start recognition.") >= 2:
            break
        time.sleep(.2)
    else:
        raise AssertionError("Android did not open the microphone.")
    inject("readnotes")
    find("Speaking", exact_text=True)
    inject("interruptTime")
    for _ in range(12):
        shell("uiautomator", "dump", "/sdcard/arman-interrupt.xml")
        screen = shell("cat", "/sdcard/arman-interrupt.xml")
        if re.search(r'\b\d{1,2}:\d{2}:\d{2}\b', screen):
            print("Interrupted spoken note playback with a new clock request and saw the local time.", flush=True)
            return
    raise AssertionError("The clock result was not observed during the active voice conversation.")


if __name__ == "__main__":
    with reduced_motion():
        check()
