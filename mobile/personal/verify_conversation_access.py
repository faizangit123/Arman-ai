"""Verify a permission round trip with the signed full APK on a disposable emulator."""
from verify_actions import enter, return_to_assistant, wait_foreground
from verify_meeting import open_composer
from verify_meeting import find, install_release, package, reduced_motion, reset_activity, shell, tap


def check():
    install_release()
    listener = package + "/.MailAlerts"
    previous = shell("settings", "get", "secure", "enabled_notification_listeners").split(":")
    enabled = listener in previous or package + "/" + package + ".MailAlerts" in previous
    try:
        shell("cmd", "notification", "disallow_listener", listener)
        reset_activity()
        open_composer()
        enter("Show important WhatsApp messages")
        find("I need Android notification access")
        enter("Open notification settings")
        wait_foreground("com.android.settings")
        shell("cmd", "notification", "allow_listener", listener)
        return_to_assistant()
        try:
            find("No visible WhatsApp preview is marked important", attempts=4)
        except AssertionError:
            find("WhatsApp previews are off in Connections", attempts=2)
        print("WhatsApp query opened Android Settings and resumed after notification access was granted.")
    finally:
        if not enabled:
            shell("cmd", "notification", "disallow_listener", listener)


if __name__ == "__main__":
    with reduced_motion():
        check()
