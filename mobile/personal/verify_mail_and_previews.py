"""Exercise connection recovery and the real empty WhatsApp preview source on a disposable full-edition emulator."""
from verify_actions import enter
from verify_meeting import find, install_release, package, reduced_motion, reset_activity, shell, tap


def check():
    install_release()
    reset_activity()
    tap("Type a message",exact_text=True)
    enter("Check my email",chunk_size=3)
    find("Which mailbox should I check?")
    reset_activity()
    tap("Choose a mailbox")
    find("Choose Google account",exact_text=True)
    print("The unconnected mailbox request survived restart and reopened the Google account control.",flush=True)
    listener=package+"/.MailAlerts"
    existing=shell("settings","get","secure","enabled_notification_listeners").split(":")
    enabled=any(item in (listener,package+"/"+package+".MailAlerts") for item in existing)
    try:
        if not enabled:
            shell("cmd","notification","allow_listener",listener)
        enter("Catch me up on WhatsApp",chunk_size=3)
        find("There are no active WhatsApp previews available.")
        print("The full APK queried the authorized Android notification listener and reported an empty WhatsApp source.",flush=True)
    finally:
        if not enabled:
            shell("cmd","notification","disallow_listener",listener)


if __name__=="__main__":
    with reduced_motion():
        check()
