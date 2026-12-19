"""Verify the disabled Full listener on an isolated emulator without arming a rule."""
from verify_actions import enter, wait_foreground
from verify_meeting import call, find, install_release, package, reduced_motion, reset_activity, shell
from verify_meeting_reminder import enter_keyboard_path


def disconnected():
    assert package not in shell("settings", "get", "secure", "enabled_notification_listeners")
    assert not shell("pm", "list", "packages", "com.whatsapp")
    assert shell("cmd", "connectivity", "airplane-mode") == "enabled"
    assert shell("settings", "get", "global", "wifi_on") == "0"


def check():
    assert call("emu", "avd", "name").splitlines()[0].strip() == "ArmanV6"
    disconnected()
    install_release()
    assert "android.permission.SYSTEM_ALERT_WINDOW" in shell("dumpsys", "package", package)
    reset_activity()
    enter_keyboard_path()
    disconnected()
    enter("When Fixture messages reply automatically with Test", chunk_size=2)
    find("Connect notification access first", attempts=16)
    disconnected()
    enter("Auto reply status", chunk_size=2)
    find("Automatic reply is off", attempts=16)
    wait_foreground(package)
    print("Full refused the review without listener access and reported off. No approval or delivery attempt.")


if __name__ == "__main__":
    with reduced_motion():
        check()
