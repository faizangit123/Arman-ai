"""Verify keyboard recovery after microphone denial on an empty Android 13+ emulator."""
from verify_actions import enter
from verify_meeting import find, install_release, package, reduced_motion, reset_activity, shell, tap
from verify_meeting_reminder import enter_keyboard_path


def check():
    install_release()
    permission = "android.permission.RECORD_AUDIO"
    shell("pm", "revoke", package, permission)
    shell("pm", "clear-permission-flags", package, permission, "user-set", "user-fixed")
    shell("pm", "grant", package, "android.permission.POST_NOTIFICATIONS")
    reset_activity()
    enter_keyboard_path()
    # A new installation ends keyboard setup in Chat. Return to Home.
    try:
        find("Open settings", exact_text=True, attempts=2)
    except AssertionError:
        reset_activity()
        find("Open settings", exact_text=True)
    tap("Speak to Arman", exact_text=True)
    tap("Don’t allow", exact_text=True)
    find("Microphone unavailable")
    tap("Use keyboard instead", scroll=True, exact_text=True)
    find("Message or note", exact_text=True)
    enter("check my meeting reminders", chunk_size=1)
    find("I found no upcoming meeting reminder", scroll=True)
    assert permission + ": granted=false" in shell("dumpsys", "package", package)
    print("Typed schedule lookup succeeded with microphone access still denied.")


if __name__ == "__main__":
    with reduced_motion():
        check()
