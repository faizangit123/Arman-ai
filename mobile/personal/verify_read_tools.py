"""Exercise a compound read, a live sourced news request and a real document attachment."""
import tempfile
import time
from pathlib import Path
from verify_actions import enter
from verify_meeting import call, find, install_release, reduced_motion, reset_activity, shell, tap


def compound_read():
    reset_activity()
    enter("Please show my reminders and the current time")
    find("Local time",attempts=45)
    find("Scheduled reminders")
    print("The compound read returned both the local time and the device reminder result.",flush=True)


def headlines():
    reset_activity()
    enter("What are the latest world headlines")
    find("Read source",attempts=13)
    print("The installed phone app retrieved current headlines and displayed article links.",flush=True)


def attachment():
    reset_activity()
    name="Assistant-attachment-"+str(time.time_ns())+".txt"
    remote="/sdcard/Download/"+name
    try:
        with tempfile.TemporaryDirectory() as folder:
            source=Path(folder)/name
            source.write_text("A real attachment for the Arman acceptance test.",encoding="utf-8")
            size=source.stat().st_size
            call("push",str(source),remote)
        shell("am","broadcast","-a","android.intent.action.MEDIA_SCANNER_SCAN_FILE","-d","file://"+remote)
        enter("Send an email to reviewer@example.org saying Attached for review")
        enter("Attach a file")
        tap("Show roots")
        tap("Downloads")
        try:tap("List view",attempts=1)
        except AssertionError:pass
        tap(name,scroll=True,exact_text=True)
        find(name+" · "+str(size)+" bytes")
        reset_activity()
        enter("Resume my draft")
        find(name+" · ")
        enter("Open draft")
        from verify_actions import wait_foreground
        wait_foreground("com.google.android.gm")
        print("A real file was selected, verified, restored with its draft and handed to Gmail. No email was sent.",flush=True)
    finally:shell("rm",remote)


if __name__=="__main__":
    with reduced_motion():
        install_release()
        errors=[]
        for scenario in (compound_read,headlines,attachment):
            try:scenario()
            except Exception as error:
                errors.append(scenario.__name__+": "+str(error))
                print(errors[-1],flush=True)
        if errors:raise AssertionError("\n".join(errors))
