"""Check the signed APK against Android's real calendar, reminder queue and saved conversation."""
import re
from verify_actions import enter
from verify_design import capture
from verify_meeting import account,calendar_uri,content,find,install_release,package,provider,reduced_motion,reset_activity,shell,stamp,tap


def check():
    install_release()
    for permission in ("READ_CALENDAR","POST_NOTIFICATIONS"):
        shell("pm","grant",package,"android.permission."+permission)
    content("insert",calendar_uri,"--bind","account_name:s:"+account,"--bind","account_type:s:LOCAL",
            "--bind","name:s:"+account,"--bind","calendar_displayName:s:Agenda verification",
            "--bind","calendar_access_level:i:700","--bind","ownerAccount:s:"+account,"--bind","visible:i:1","--bind","sync_events:i:1")
    calendar=re.search(r"_id=(\d+)",content("query",provider+"/calendars","--projection","_id","--where","account_name='"+account+"'"))[1]
    title="Design session "+stamp[-5:]
    note="bring the agenda "+stamp[-5:]
    try:
        start=(int(shell("date","+%s"))+86400)*1000
        content("insert",provider+"/events","--bind","calendar_id:i:"+calendar,"--bind","title:s:"+title,
                "--bind","dtstart:l:"+str(start),"--bind","dtend:l:"+str(start+1800000),
                "--bind","eventTimezone:s:UTC","--bind","eventLocation:s:Garden room")
        reset_activity()
        enter("Show my calendar tomorrow",chunk_size=4)
        find(title)
        find("Garden room")
        reset_activity()
        tap("Open menu",exact_text=True)
        tap("My day",exact_text=True)
        tap("Tomorrow",exact_text=True)
        tap(title)
        find("Garden room",exact_text=True)
        capture("day-event-detail")
        print("Android's saved event and location appeared in both conversation and tomorrow's timeline.",flush=True)
        reset_activity()
        enter("Remind me to "+note,chunk_size=4)
        find("When should I remind you to "+note)
        reset_activity()
        enter("tomorrow at 8 PM",chunk_size=3)
        tap("Set reminder",exact_text=True)
        find("Scheduled "+note+" for")
        reset_activity()
        tap("Open menu",exact_text=True)
        tap("My day",exact_text=True)
        tap("Tomorrow",exact_text=True)
        find(note)
        capture("tomorrow-with-reminder")
        print("Reminder resumed after process death, was approved and returned from Android's scheduled queue.",flush=True)
    finally:
        content("delete",calendar_uri,"--where","_id="+calendar)


if __name__=="__main__":
    with reduced_motion():
        check()
