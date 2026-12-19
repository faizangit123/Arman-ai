"""Check an unsent message across Back and Close in the disposable test app."""
import time

from verify_meeting import find, install_release, open_composer, reduced_motion, reset_activity, shell, tap
from verify_meeting_reminder import enter_keyboard_path


def check():
    install_release()
    reset_activity()
    enter_keyboard_path()
    open_composer()
    for _ in range(20):
        if "mInputShown=true" in shell("dumpsys", "input_method"):
            break
        time.sleep(.4)
    else:
        raise AssertionError("Keyboard did not open")
    draft = "draft42"
    for letter in draft:
        shell("input", "text", letter)
    find(draft, exact_text=True)
    shell("input", "keyevent", "KEYCODE_BACK")
    for _ in range(20):
        if "mInputShown=true" not in shell("dumpsys", "input_method"):
            break
        time.sleep(.4)
    else:
        raise AssertionError("Android Back did not hide the keyboard")
    find(draft, exact_text=True)
    shell("input", "keyevent", "KEYCODE_BACK")
    for action in ("Android Back", "Close keyboard and keep draft"):
        tap("Type a message", exact_text=True)
        find(draft, exact_text=True)
        find("Ask Arman", exact_text=True)
        print(action, "preserved the unsent text", flush=True)
        tap("Close keyboard and keep draft", exact_text=True)
    find("Type a message", exact_text=True)


if __name__ == "__main__":
    with reduced_motion():
        check()
