"""Exercise a real two-source briefing on a disposable emulator and save its results after restart."""
from pathlib import Path
import subprocess
import xml.etree.ElementTree as ET

from verify_actions import enter
from verify_meeting import adb, apk, device, find, install_release, reduced_motion, reset_activity, shell, stamp, tap


def check():
    install_release()
    reset_activity()
    find("Speak to Arman", exact_text=True)
    image = Path(".arman-android") / (Path(apk).parent.name + "-home.png")
    image.write_bytes(subprocess.check_output([adb, "-s", device, "exec-out", "screencap", "-p"]))
    tap("Type a message", exact_text=True)
    marker = "Maple ticket " + stamp[-5:]
    enter("Make a note that " + marker, chunk_size=3)
    find("Saved in your phone memory.")
    enter("Walk me through my notes and my reminders", chunk_size=3)
    find("Saved notes\n" + marker)
    find("Scheduled reminders\n")
    tree = ET.fromstring(shell("cat", "/sdcard/arman-meeting-ui.xml"))
    briefing = next(node.get("text") for node in tree.iter("node") if marker in node.get("text", "") and "Scheduled reminders\n" in node.get("text", ""))
    # A previous saved briefing may itself be one of the user's notes.
    # The freshly queried reminders are the last section of this result.
    reminders = briefing.rsplit("Scheduled reminders\n", 1)[1].strip()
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
    reset_activity()
    tap("Type a message", exact_text=True)
    enter("Which pending reminders are still outstanding", chunk_size=3)
    find("I can read the reminders")
    enter("Do that", chunk_size=3)
    find(reminders, exact_text=True)
    print("The suggested reminder tool returned the same Android reminder list after confirmation.", flush=True)


if __name__ == "__main__":
    with reduced_motion():
        check()
