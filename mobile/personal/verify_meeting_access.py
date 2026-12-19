"""Exercise real permission recovery and a Hinglish follow-up on a disposable emulator."""
import re
from contextlib import contextmanager
from verify_actions import enter, wait_foreground
from verify_meeting_reminder import enter_keyboard_path
from verify_meeting import (account, calendar_uri, content, find, install_release, package,
                            provider, reduced_motion, reset_activity, shell, stamp, tap)


@contextmanager
def test_meeting():
    content("insert", calendar_uri, "--bind", "account_name:s:" + account, "--bind", "account_type:s:LOCAL",
            "--bind", "name:s:" + account, "--bind", "calendar_displayName:s:Permission check",
            "--bind", "calendar_access_level:i:700", "--bind", "ownerAccount:s:" + account,
            "--bind", "visible:i:1", "--bind", "sync_events:i:1")
    row = content("query", provider + "/calendars", "--projection", "_id", "--where", "account_name='" + account + "'")
    calendar = re.search(r"_id=(\d+)", row)[1]
    room = "Maple " + stamp
    try:
        start = (int(shell("date", "+%s")) + 7200) * 1000
        content("insert", provider + "/events", "--bind", "calendar_id:i:" + calendar,
                "--bind", "title:s:Permission check", "--bind", "dtstart:l:" + str(start),
                "--bind", "dtend:l:" + str(start + 1800000), "--bind", "eventTimezone:s:UTC",
                "--bind", "eventLocation:s:" + room)
        yield calendar, start, room
    finally:
        content("delete", calendar_uri, "--where", "_id=" + calendar)


def check(lookup=False):
    install_release()
    with test_meeting() as (_, _, room):
        for perm in ("WRITE_CALENDAR", "READ_CALENDAR"):
            shell("pm", "revoke", package, "android.permission." + perm)
            shell("pm", "clear-permission-flags", package, "android.permission." + perm, "user-set", "user-fixed")
        shell("pm", "grant", package, "android.permission.POST_NOTIFICATIONS")
        reset_activity()
        enter_keyboard_path()
        request = "Meri next meeting kab hai" if lookup else "Get me ready for my next meeting"
        enter(request.lower(), chunk_size=1)
        tap("Don’t allow")
        find("Calendar access requested", scroll=True)
        tap("Open Android settings", scroll=True, exact_text=True)
        wait_foreground("com.android.settings")
        # ActivityManager can report Settings while its splash is still up.
        # Wait until the permissions entry has actually rendered before Back.
        find("Permissions", exact_text=True, attempts=24)
        shell("pm", "grant", package, "android.permission.READ_CALENDAR")
        # App info can live on top of Arman's own task. Bringing that task
        # forward leaves Settings visible. Back returns as a phone user would.
        shell("input", "keyevent", "KEYCODE_BACK")
        wait_foreground(package)
        expected = "Permission check starts " if lookup else "I’ll check your calendar and notify you"
        find(expected, scroll=True)
        enter("aur woh kahan hai", chunk_size=1)
        find("It’s at " + room + ".", scroll=True, exact_text=True)
        print("Calendar access resumed", request, "and returned the fixture’s exact room.")
        if lookup:
            enter("check my meeting reminders", chunk_size=1)
            find("I found no upcoming meeting reminder", scroll=True)
            print("Restoring Calendar access did not create a reminder.")


if __name__ == "__main__":
    with reduced_motion():
        check()
