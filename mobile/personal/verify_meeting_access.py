"""Exercise real permission recovery and a Hinglish follow-up on a disposable emulator."""
import re
from verify_actions import enter, wait_foreground
from verify_meeting import open_composer
from verify_meeting import (account, calendar_uri, content, find, install_release, package,
                            provider, reduced_motion, reset_activity, shell, stamp, tap)


def check():
    install_release()
    content("insert", calendar_uri, "--bind", "account_name:s:" + account, "--bind", "account_type:s:LOCAL",
            "--bind", "name:s:" + account, "--bind", "calendar_displayName:s:Permission check",
            "--bind", "calendar_access_level:i:700", "--bind", "ownerAccount:s:" + account,
            "--bind", "visible:i:1", "--bind", "sync_events:i:1")
    row = content("query", provider + "/calendars", "--projection", "_id", "--where", "account_name='" + account + "'")
    calendar = re.search(r"_id=(\d+)", row)[1]
    room = "Maple " + stamp
    try:
        start = (int(shell("date", "+%s")) + 600) * 1000
        content("insert", provider + "/events", "--bind", "calendar_id:i:" + calendar,
                "--bind", "title:s:Permission check", "--bind", "dtstart:l:" + str(start),
                "--bind", "dtend:l:" + str(start + 1800000), "--bind", "eventTimezone:s:UTC",
                "--bind", "eventLocation:s:" + room)
        for perm in ("WRITE_CALENDAR", "READ_CALENDAR"):
            shell("pm", "revoke", package, "android.permission." + perm)
            shell("pm", "clear-permission-flags", package, "android.permission." + perm, "user-set", "user-fixed")
        shell("pm", "grant", package, "android.permission.POST_NOTIFICATIONS")
        reset_activity()
        open_composer()
        enter("Get me ready for my next meeting", chunk_size=3)
        tap("Don’t allow")
        tap("Open Android settings", exact_text=True)
        wait_foreground("com.android.settings")
        shell("pm", "grant", package, "android.permission.READ_CALENDAR")
        # App info can live on top of Arman's own task. Bringing that task
        # forward leaves Settings visible. Back returns as a phone user would.
        shell("input", "keyevent", "KEYCODE_BACK")
        wait_foreground(package)
        find("I’ll check your calendar and notify you")
        # Returning from Settings can bring back the home tab on a recreated activity.
        try:
            find("Message or note", exact_text=True, attempts=1)
        except AssertionError:
            open_composer()
        enter("Aur woh kahan hai", chunk_size=3)
        find("It’s at " + room + ".", exact_text=True)
        print("Calendar access resumed meeting preparation. The Hinglish follow-up returned the fixture’s exact room.")
    finally:
        content("delete", calendar_uri, "--where", "_id=" + calendar)


if __name__ == "__main__":
    with reduced_motion():
        check()
