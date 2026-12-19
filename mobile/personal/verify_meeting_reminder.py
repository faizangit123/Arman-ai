"""Exercise a self-contained review APK on an empty read-only Android 13+ emulator.
Use a fresh disposable boot for each edition. This creates a synthetic local calendar
and one notification in that boot. Never run it on an owner or linked profile.
"""
import re
import time
from xml.etree import ElementTree
from verify_meeting import (
    account, calendar_uri, content, find, install_release, package, provider,
    read_test_screen, reduced_motion, reset_activity, shell, stamp, tap,
)
from verify_actions import enter


def goal(text):
    # Under emulator load Android may drop keystrokes from long ADB batches.
    # enter verifies every character in the editor before submitting.
    enter(text.lower(), chunk_size=1)


def enter_keyboard_path():
    """Handle fresh setup, interrupted setup, or an already onboarded test profile."""
    selected = set()
    for _ in range(55):
        tree = read_test_screen()
        if tree is None:
            time.sleep(1)
            continue
        labels = {n.get(key) for n in tree.iter("node") for key in ("content-desc", "text")}
        if "Message or note" in labels or "Type a message" in labels:
            return
        for choice in ("Skip introduction", "Get Started", "Skip for now", "Maybe later", "Use keyboard"):
            if choice in labels:
                # A slow setup transition can show the previous action disabled
                # for several dumps. Never issue it twice or tap its old bounds.
                # Accounts and phone access both say Maybe later. The voice
                # and ready stages also share their keyboard alternative.
                stage = (choice, "Phone access" in labels, "Try sample speech" in labels)
                if stage not in selected and any(
                    n.get("content-desc") == choice and n.get("enabled") == "true"
                    for n in tree.iter("node")
                ):
                    tap(choice, exact_text=True)
                    selected.add(stage)
                break
        else:
            shell("input", "swipe", "420", "1550", "420", "550", "300")
        time.sleep(.6)
    raise AssertionError("Could not reach keyboard entry during setup")


def check():
    if int(shell("getprop", "ro.build.version.sdk")) < 33:
        raise SystemExit("Use Android 13 or newer.")
    install_release()
    for permission in ("READ_CALENDAR", "POST_NOTIFICATIONS"):
        shell("pm", "grant", package, "android.permission." + permission)
    reset_activity()
    enter_keyboard_path()
    goal("Check my meeting reminders")
    find("I found no upcoming meeting reminder", True)
    content("insert", calendar_uri, "--bind", "account_name:s:" + account, "--bind", "account_type:s:LOCAL",
            "--bind", "name:s:" + account, "--bind", "calendar_displayName:s:Arman reminder test",
            "--bind", "calendar_access_level:i:700", "--bind", "ownerAccount:s:" + account,
            "--bind", "visible:i:1", "--bind", "sync_events:i:1")
    row = content("query", provider + "/calendars", "--projection", "_id", "--where", "account_name='" + account + "'")
    calendar_id = re.search(r"_id=(\d+)", row)[1]
    title = "Orchid " + stamp
    try:
        begin = (int(shell("date", "+%s")) + 7200) * 1000
        content("insert", provider + "/events", "--bind", "calendar_id:i:" + calendar_id,
                "--bind", "title:s:" + title, "--bind", "dtstart:l:" + str(begin),
                "--bind", "dtend:l:" + str(begin + 1800000), "--bind", "eventTimezone:s:UTC",
                "--bind", "eventLocation:s:Garden room")
        goal("Meri next meeting kab hai")
        find(title + " starts ", True)
        for _ in range(5):
            if "mInputShown=true" not in shell("dumpsys", "input_method"):
                break
            time.sleep(.4)
        else:
            raise AssertionError("The keyboard stayed open after sending the meeting question")
        goal("Where is it")
        find("It’s at Garden room", True)
        goal("Remind me 15 minutes before")
        tap("Cancel reminder", True, exact_text=True)
        find("Reminder cancelled.", True)
        goal("Remind me 15 minutes before")
        find("Set reminder", True, exact_text=True)
        content("update", provider + "/events", "--where", "calendar_id=" + calendar_id,
                "--bind", "dtstart:l:" + str(begin + 3600000), "--bind", "dtend:l:" + str(begin + 5400000))
        tap("Set reminder", True, exact_text=True)
        find("That meeting changed", True)
        find("No new alert was set", True)
        find("Set reminder", True, exact_text=True)
        # A moved one-off still needs explicit approval, including after restart.
        reset_activity()
        goal("Check my meeting reminders")
        find("I found no upcoming meeting reminder", True)
        goal("Resume my reminder")
        find("Set reminder", True, exact_text=True)
        tap("Cancel reminder", True, exact_text=True)
        goal("Meri next meeting kab hai")
        find(title, True)
        goal("Where is it")
        find("It’s at Garden room", True)
        goal("Pandrah minute pehle yaad dila dena")
        find("Set reminder", True, exact_text=True)
        goal("Actually thirty")
        for _ in range(5):
            find("30 minutes before the meeting", True, exact_text=True)
            tree = ElementTree.fromstring(shell("cat", "/sdcard/arman-meeting-ui.xml"))
            if any(n.get("content-desc") == "30 minutes before the meeting" and n.get("selected") == "true"
                   for n in tree.iter("node")):
                break
        else:
            raise AssertionError("The selected alert should be thirty minutes before")
        tap("Set reminder", True, exact_text=True)
        find("Scheduled " + title + " for", True)
        reset_activity()
        goal("Check my meeting reminders")
        find("Android lists 1 upcoming meeting reminder. Next is " + title, True)
        print("The live occurrence survived the follow-up. Decline and movement blocked scheduling. One alert survived restart.")
    finally:
        content("delete", calendar_uri, "--where", "_id=" + calendar_id)


if __name__ == "__main__":
    with reduced_motion():
        check()
