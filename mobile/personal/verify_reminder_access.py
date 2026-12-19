"""Deny notification access during review and move a one-off event on an empty emulator."""
from verify_meeting import (
    content, find, install_release, package, provider, reduced_motion, reset_activity, shell, tap,
)
from verify_meeting_access import test_meeting
from verify_meeting_reminder import enter_keyboard_path, goal


def check():
    install_release()
    permission = "android.permission.POST_NOTIFICATIONS"
    shell("pm", "revoke", package, permission)
    shell("pm", "clear-permission-flags", package, permission, "user-set", "user-fixed")
    shell("pm", "grant", package, "android.permission.READ_CALENDAR")
    with test_meeting() as (calendar, start, _):
        reset_activity()
        enter_keyboard_path()
        goal("Meri next meeting kab hai")
        find("Permission check starts ", scroll=True)
        goal("Remind me 15 minutes before")
        tap("Set reminder", scroll=True, exact_text=True)
        tap("Don’t allow", exact_text=True)
        find("Notifications access requested", scroll=True)
        content("update", provider + "/events", "--where", "calendar_id=" + calendar,
                "--bind", "dtstart:l:" + str(start + 3600000),
                "--bind", "dtend:l:" + str(start + 5400000))
        shell("pm", "grant", package, permission)
        tap("Resume request", scroll=True, exact_text=True)
        find("That meeting changed", scroll=True)
        find("No new alert was set", scroll=True)
        find("Set reminder", scroll=True, exact_text=True)
        tap("Cancel reminder", scroll=True, exact_text=True)
        find("Reminder cancelled.", scroll=True)
        reset_activity()
        goal("Check my meeting reminders")
        find("I found no upcoming meeting reminder", scroll=True)
        print("Notification recovery required a new review. No alert remained after cancellation and restart.")


if __name__ == "__main__":
    with reduced_motion():
        check()
