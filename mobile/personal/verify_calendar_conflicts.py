"""Exercise calendar conflict checks using actual events in a disposable local calendar."""
import re
from datetime import date, timedelta

from verify_actions import enter
from verify_meeting import (account, calendar_uri, content, find, install_release, package,
                            provider, reduced_motion, reset_activity, shell)


def check():
    install_release()
    for permission in ("READ_CALENDAR", "WRITE_CALENDAR"):
        shell("pm", "grant", package, "android.permission." + permission)
    name = "Overlap " + account.rsplit("-", 1)[-1]
    content("insert", calendar_uri, "--bind", "account_name:s:" + account, "--bind", "account_type:s:LOCAL",
            "--bind", "name:s:" + name, "--bind", "calendar_displayName:s:" + name, "--bind", "calendar_access_level:i:700",
            "--bind", "ownerAccount:s:" + account, "--bind", "visible:i:1", "--bind", "sync_events:i:1")
    row = content("query", calendar_uri, "--projection", "_id", "--where", "account_name='" + account + "'")
    cid = re.search(r"_id=(\d+)", row)[1]
    events = provider + "/events"
    title = "Review " + cid

    def seed(subject, begin, finish, availability=0):
        content("insert", events, "--bind", "calendar_id:i:" + cid, "--bind", "title:s:" + subject,
                "--bind", "dtstart:l:" + str(begin), "--bind", "dtend:l:" + str(finish),
                "--bind", "eventTimezone:s:UTC", "--bind", "availability:i:" + str(availability))

    def count_saved():
        return content("query", events, "--projection", "_id", "--where",
                       "calendar_id=" + cid + " AND title='" + title + "'").count("Row:")

    try:
        day = str(date.fromisoformat(shell("date", "+%F")) + timedelta(days=9))
        start = int(shell("date", "-d", day + " 03:00:00", "+%s")) * 1000
        minute = 60000
        seed("Earlier appointment", start - 30 * minute, start)
        seed("Free time", start, start + 30 * minute, availability=1)
        reset_activity()
        request = f"Schedule a meeting called {title} on {day} at 3 am for 30 minutes in my {name} calendar"
        enter(request)
        find("Save event")
        seed("Busy appointment", start + 5 * minute, start + 25 * minute)
        enter("Save it")
        find("Conflict · Busy appointment")
        assert count_saved() == 0
        enter("Save it")
        find("Save despite conflict")
        assert count_saved() == 0
        enter("Cancel")
        find("Event review dismissed")
        enter(request)
        find("Conflict · Busy appointment")
        enter("Actually, 4:15 am for 45 minutes")
        find("45 minutes")
        find("Save event")
        assert count_saved() == 0
        enter("Cancel")
        find("Event review dismissed")
        assert count_saved() == 0
        enter(request)
        find("Conflict · Busy appointment")
        enter("Save anyway")
        find("Event verified · ")
        assert count_saved() == 1
        saved = content("query", events, "--projection", "dtstart:dtend", "--where",
                        "calendar_id=" + cid + " AND title='" + title + "'")
        bounds = re.search(r"dtstart=(\d+), dtend=(\d+)", saved)
        assert bounds and tuple(map(int, bounds.groups())) == (start, start + 30 * minute)
        print("The installed app ignored free and adjoining events, caught a change after review, "
              "preserved cancellation and saved exactly once after an explicit conflict override.", flush=True)
    finally:
        content("delete", calendar_uri, "--where", "_id=" + cid)


if __name__ == "__main__":
    with reduced_motion():
        check()
