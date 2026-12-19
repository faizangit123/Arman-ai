"""Check automatic handoff on a fresh read-only, English ArmanV6 test profile."""
import re
import time

from verify_actions import enter, wait_foreground
from verify_floating import notification_action, orb, wait_orb
from verify_meeting import (
    find, install_release, package, read_test_screen, reduced_motion, reset_activity, shell, start, tap,
)
from verify_meeting_reminder import enter_keyboard_path


def service_running():
    # Android also emits the last ANR service, even for a package filter.
    # Only count an active record for our own foreground service.
    services = shell("dumpsys", "activity", "services", package + "/.FloatingAssistant")
    return bool(re.search(r"^\s*\* ServiceRecord\{[^\n]*ai\.arman\.personal/(?:ai\.arman\.personal)?\.FloatingAssistant\b",
                          services, re.MULTILINE))


def assert_stopped():
    for _ in range(15):
        if not service_running() and not orb():
            return
        time.sleep(.4)
    raise AssertionError("The floating service or orb remained after dismissal")


def clock_without_orb():
    enter("open clock", chunk_size=1)
    wait_foreground("com.google.android.deskclock")
    time.sleep(1)
    assert_stopped()
    start()
    find("Type a message", exact_text=True)


def open_panel(bounds):
    left, top, right, bottom = bounds
    shell("input", "tap", str((left+right)//2), str((top+bottom)//2))
    wait_foreground(package)
    find("Minimize assistant", exact_text=True, attempts=24)


def change_edge():
    # The service can have a frame before its input surface is drawn.
    for _ in range(20):
        windows=shell("dumpsys","window","windows")
        if any("ty=APPLICATION_OVERLAY" in block and package in block.splitlines()[0] and
               "mDrawState=HAS_DRAWN" in block and "isVisible=true" in block
               for block in re.split(r"(?=Window #\d+ Window\{)",windows)):
            break
        time.sleep(.4)
    else:
        raise AssertionError("Orb window did not become visible")
    time.sleep(.6)
    left, top, right, bottom = wait_orb()
    width = int(re.findall(r"(\d+)x\d+", shell("wm", "size"))[-1])
    x, y = (left+right)//2, (top+bottom)//2
    shell("input", "swipe", str(x), str(y), str(width-x), str(y+80), "600")
    for _ in range(20):
        bounds = wait_orb()
        if abs(bounds[0]-left) > width/2:
            print("Automatic orb moved from", left, "to", bounds[0], flush=True)
            return bounds
        time.sleep(.3)
    raise AssertionError("The orb did not dock on the other edge")


def continue_conversation():
    bounds = change_edge()
    open_panel(bounds)
    enter("what time is it", chunk_size=1)
    for _ in range(20):
        tree = read_test_screen()
        if tree is not None:
            labels = {n.get("content-desc") for n in tree.iter("node")}
            if "Speak to Arman" not in labels or "Stop speaking" in labels:
                time.sleep(.4)
                continue
            reply = next((n.get("text") for n in tree.iter("node")
                          if re.fullmatch(r"\d{1,2}:\d{2}:\d{2}(?:\s*[ap]m)?", n.get("text", ""), re.I)), None)
            if reply and any(n.get("text", "").lower()=="what time is it" for n in tree.iter("node")):
                break
    else:
        raise AssertionError("Missing clock answer in compact conversation")
    tap("Expand assistant window", exact_text=True)
    find("Back to home", exact_text=True, attempts=25)
    find(reply, exact_text=True)
    print("Expanded into the same conversation with its exact clock result", flush=True)
    shell("input", "keyevent", "KEYCODE_HOME")
    open_panel(wait_orb())
    find(reply, exact_text=True)
    tap("Minimize assistant", exact_text=True)
    wait_orb()
    notification_action("Hide")
    wait_orb(False)
    assert service_running(), "Hide must leave Show available"
    notification_action("Show")
    assert abs(wait_orb()[0]-bounds[0]) < 5, "Saved edge lost on Show"
    notification_action("Quit")
    assert_stopped()
    print("Minimize, Hide, Show at saved edge and Quit passed", flush=True)


def enable_following():
    # After a previous Quit, opt back in using Arman's real setting. A
    # process restart leaves the preference but removes the running service.
    reset_activity()
    enter_keyboard_path()
    tap("Open menu", exact_text=True)
    tap("Actions", exact_text=True)
    tap("Connections", exact_text=True)
    tap("Start floating assistant", scroll=True, exact_text=True)
    wait_orb()
    reset_activity()
    find("Type a message", exact_text=True, attempts=20)
    assert_stopped()


def check():
    install_release()
    shell("pm", "grant", package, "android.permission.POST_NOTIFICATIONS")
    shared = "android.permission.SYSTEM_ALERT_WINDOW" not in shell("dumpsys", "package", package)
    prior = shell("cmd", "appops", "get", package, "SYSTEM_ALERT_WINDOW")
    previous = re.search(r"SYSTEM_ALERT_WINDOW: (allow|deny|ignore|default|foreground)", prior)
    try:
        if not shared:
            shell("cmd", "appops", "set", package, "SYSTEM_ALERT_WINDOW", "ignore")
        reset_activity()
        enter_keyboard_path()
        clock_without_orb()
        print("Shared" if shared else "Overlay denied", "Clock and return passed without an orb", flush=True)
        if shared:
            return
        shell("cmd", "appops", "set", package, "SYSTEM_ALERT_WINDOW", "allow")
        enter("open clock", chunk_size=1)
        wait_foreground("com.google.android.deskclock")
        continue_conversation()
        start()
        find("Type a message", exact_text=True, attempts=20)
        clock_without_orb()
        print("The next Clock launch respected Quit", flush=True)
    finally:
        shell("cmd", "statusbar", "collapse")
        if not shared:
            shell("cmd", "appops", "set", package, "SYSTEM_ALERT_WINDOW", previous[1] if previous else "default")


if __name__ == "__main__":
    with reduced_motion():
        check()
