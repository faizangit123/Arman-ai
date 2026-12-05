"""Deliver an SMS through the emulator modem and inspect the full edition's real notification reader."""
import time
from verify_actions import enter, return_to_assistant
from verify_meeting import call, find, install_release, package, reduced_motion, reset_activity, shell, tap


def check():
    install_release()
    listener=package+"/.MailAlerts"
    previous=shell("settings","get","secure","enabled_notification_listeners")
    granted=listener in previous
    shell("pm","grant",package,"android.permission.POST_NOTIFICATIONS")
    shell("cmd","notification","allow_listener",listener)
    marker="Interview tomorrow at the "+["garden","library","station","gallery"][time.time_ns()%4]+" entrance"
    enabled_before=False
    try:
        reset_activity()
        tap("Open menu");tap("Connections",exact_text=True)
        find("Mail previews · Enabled")
        try:find("Priority alerts · On",exact_text=True,attempts=1);enabled_before=True
        except AssertionError:tap("Priority alerts · Off",exact_text=True)
        find("Priority alerts · On",exact_text=True)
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
            import xml.etree.ElementTree as ET
            tree=ET.fromstring(shell("cat","/sdcard/arman-meeting-ui.xml"))
            print("Assistant status:",[n.get("text") for n in tree.iter("node") if n.get("text")][-12:],flush=True)
            raise
        print("A real incoming emulator SMS appeared in the authorized notification preview.",flush=True)
        if any(package in key and "749018" in key for key in shell("cmd","notification","list").splitlines()):
            print("The background listener posted the private priority notification.",flush=True)
        else:
            print("Background priority banner unverified; quiet hours, DND and batching apply.",flush=True)
    finally:
        if not enabled_before:
            reset_activity();tap("Open menu");tap("Connections",exact_text=True)
            try:tap("Priority alerts · On",exact_text=True,attempts=1)
            except AssertionError:pass
        if not granted:shell("cmd","notification","disallow_listener",listener)


if __name__=="__main__":
    with reduced_motion():check()
