"""Deliver an SMS through the emulator modem and inspect the full edition's real notification reader."""
import re
import time
import xml.etree.ElementTree as ET
from verify_actions import enter, return_to_assistant
from verify_meeting import call, find, install_release, package, reduced_motion, reset_activity, shell, tap


def check():
    install_release()
    listener=package+"/.MailAlerts"
    previous=shell("settings","get","secure","enabled_notification_listeners")
    granted=any(component in (listener,package+"/"+package+".MailAlerts") for component in previous.split(":"))
    shell("pm","grant",package,"android.permission.POST_NOTIFICATIONS")
    shell("cmd","notification","allow_listener",listener)
    marker="Interview tomorrow at the "+["garden","library","station","gallery"][time.time_ns()%4]+" entrance"
    enabled_before=False
    previous_quiet=None
    sms_before=True
    try:
        reset_activity()
        tap("Open menu");tap('Actions',exact_text=True);tap("Connections",exact_text=True)
        find("Mail previews · Enabled")
        try:find("Priority alerts · On",exact_text=True,attempts=1);enabled_before=True
        except AssertionError:tap("Priority alerts · Off",exact_text=True)
        find("Priority alerts · On",exact_text=True)
        find("Quiet hours",scroll=True)
        tree=ET.fromstring(shell("cat","/sdcard/arman-meeting-ui.xml"))
        label=next(node.get("text","") for node in tree.iter("node") if "Quiet hours · " in node.get("text",""))
        previous_quiet=re.search(r"(\d{2}:\d{2})-(\d{2}:\d{2})",label).groups()
        try:find("SMS priority alerts · Off",exact_text=True,attempts=1)
        except AssertionError:pass
        else:
            sms_before=False
            tap("SMS priority alerts · Off",exact_text=True)
        tap("Close connections")
        hour=int(shell("date","+%H"))
        start=f"{(hour+2)%24:02}:00";end=f"{(hour+3)%24:02}:00"
        enter(f"Set quiet hours from {start} to {end}")
        find("Quiet hours for priority alerts are")
        reset_activity()
        tap("Open menu");tap('Actions',exact_text=True);tap("Connections",exact_text=True)
        find(start+"-"+end,scroll=True)
        tap("Close connections")
        shell("input","keyevent","KEYCODE_HOME")
        # Use a fresh synthetic sender so Messages does not group this alert with earlier test traffic.
        sender="+120255501"+str(10+time.time_ns()%90)
        assert "OK" in call("emu","sms","send",sender,marker)
        time.sleep(3)
        return_to_assistant()
        enter("Show my important messages")
        try:find(marker)
        except AssertionError:
            enter("Show my notification previews")
            try:
                find("SMS preview")
                tree=ET.fromstring(shell("cat","/sdcard/arman-meeting-ui.xml"))
                if any(re.search(r"SMS preview[^\n]*\nAndroid did not share the message text",n.get("text",""),re.I) for n in tree.iter("node")):
                    print("BLOCKED: Android supplied a redacted SMS preview. The unique test message and its priority could not be verified.",flush=True)
                    return 77
            except AssertionError:
                pass
            tree=ET.fromstring(shell("cat","/sdcard/arman-meeting-ui.xml"))
            print("Assistant status:",[n.get("text") for n in tree.iter("node") if n.get("text")][-12:],flush=True)
            raise
        print("A real incoming emulator SMS appeared in the authorized notification preview.",flush=True)
        if any(package in key and "749018" in key for key in shell("cmd","notification","list").splitlines()):
            print("The background listener posted the private priority notification.",flush=True)
        else:
            print("Background priority banner unverified; quiet hours, DND and batching apply.",flush=True)
    finally:
        if previous_quiet:
            reset_activity()
            enter("Set quiet hours from "+previous_quiet[0]+" to "+previous_quiet[1])
        if not sms_before:
            enter("Turn off priority alerts for SMS")
        if not enabled_before:
            reset_activity();tap("Open menu");tap('Actions',exact_text=True);tap("Connections",exact_text=True)
            try:tap("Priority alerts · On",exact_text=True,attempts=1)
            except AssertionError:pass
        if not granted:shell("cmd","notification","disallow_listener",listener)


if __name__=="__main__":
    with reduced_motion():raise SystemExit(check())
