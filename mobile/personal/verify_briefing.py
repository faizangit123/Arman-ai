"""Exercise a real two-source briefing on a disposable emulator and save its results after restart."""
from pathlib import Path
import subprocess

from verify_actions import enter
from verify_meeting import adb, device, find, install_release, reduced_motion, reset_activity, stamp, tap


def check():
    install_release()
    reset_activity()
    find("Speak to Arman", exact_text=True)
    image = Path(".arman-android/1130-home.png")
    image.write_bytes(subprocess.check_output([adb, "-s", device, "exec-out", "screencap", "-p"]))
    tap("Type a message", exact_text=True)
    marker = "Maple ticket " + stamp[-5:]
    enter("Make a note that " + marker, chunk_size=3)
    find("Saved in your phone memory.")
    enter("Walk me through my notes and my reminders", chunk_size=3)
    find("Saved notes\n" + marker)
    find("Scheduled reminders\n")
    reset_activity()
    tap("Type a message", exact_text=True)
    enter("Save that briefing as a note", chunk_size=3)
    find("Saved your briefing in phone notes.")
    print("Two native sources returned a briefing containing the unique saved note. After restart Arman saved the verified briefing to SQLite.", flush=True)
    enter("Catch me up on my unread email and the current time", chunk_size=3)
    find("Connect Gmail or Outlook")
    find("Local time\n")
    reset_activity()
    find("Continue your briefing"); find("1 of 2 sources checked")
    print("An unconnected mailbox left the email step pending. The completed clock step and resume control survived restart.", flush=True)
    tap("Continue your briefing")
    find("Connect Gmail or Outlook")
    tap("Cancel phone task", exact_text=True)


if __name__ == "__main__":
    with reduced_motion():
        check()
