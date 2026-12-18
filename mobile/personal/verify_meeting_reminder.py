"""Run only on an empty, disposable Android 13+ emulator after keyboard onboarding.
Use the signed self-contained full APK. Wipe the disposable emulator after this check.
"""
import re
from verify_meeting import (
    account, calendar_uri, content, find, goal, install_release, package, provider,
    reduced_motion, reset_activity, shell, stamp, tap,
)


def check():
    if int(shell("getprop", "ro.build.version.sdk")) < 33:
        raise SystemExit("Use Android 13 or newer.")
    install_release()
    for permission in ("READ_CALENDAR", "POST_NOTIFICATIONS"):
        shell("pm", "grant", package, "android.permission." + permission)
    reset_activity()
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
        goal("What is my next meeting")
        find(title, True)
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
        reset_activity()
        goal("Check my meeting reminders")
        find("I found no upcoming meeting reminder", True)
        goal("What is my next meeting")
        find(title, True)
        goal("Remind me 15 minutes before")
        tap("30 minutes before the meeting", True, exact_text=True)
        find("Change it to 30 minutes before", True)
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
