"""Check the signed app through Android UI. Run only on a disposable emulator."""
from verify_actions import enter
from verify_meeting import find, install_release, package, reduced_motion, reset_activity, shell, stamp, tap


def check():
    install_release()
    reset_activity()
    find("Type a message", exact_text=True)
    tap("Type a message", exact_text=True)
    marker = "violet " + stamp[-5:]
    enter("Make a note that " + marker, chunk_size=3)
    find("Saved in your phone memory.")
    reset_activity()
    tap("Type a message", exact_text=True)
    find("Make a note that " + marker, exact_text=True)
    enter("Read me my notes", chunk_size=3)
    find(marker)
    enter("Schedule a meeting tomorrow", chunk_size=3)
    find("What should I call the event?")
    reset_activity()
    tap("Type a message", exact_text=True)
    enter("Cedar review", chunk_size=3)
    find("What time should Cedar review start?")
    enter("Cancel", chunk_size=3)
    find("Cancelled the calendar request.")
    print("Signed APK saved a natural-language note, restored its transcript, resumed a calendar draft after restart, and cancelled it before creation.",flush=True)


if __name__ == "__main__":
    with reduced_motion():
        check()
