"""Exercise the signed redesign in an isolated Android user on a disposable emulator."""
import re
import subprocess
import time
import xml.etree.ElementTree as ET
from pathlib import Path
from verify_actions import enter

from verify_meeting import adb, apk, device, install_release, package, reduced_motion, shell

screens = Path(apk).parent / "screenshots"
dump = "/data/local/tmp/arman-design-ui.xml"


def element(label, scroll=False):
    previous_labels = None
    stalled = 0
    for _ in range(18 if scroll else 12):
        try:
            result = shell("uiautomator", "dump", dump)
        except subprocess.CalledProcessError as error:
            if error.returncode != 137:
                raise
            time.sleep(.5)
            continue
        if "dumped" in result:
            tree = ET.fromstring(shell("cat", dump))
            visible = []
            for node in tree.iter("node"):
                bounds = tuple(map(int, re.findall(r"\d+", node.get("bounds", ""))))
                if len(bounds) != 4 or bounds[2] <= bounds[0] or bounds[3] <= bounds[1]:
                    continue
                visible.append(node)
                if label in (node.get("text"), node.get("content-desc")):
                    return bounds
            if scroll:
                labels = tuple((n.get("content-desc") or n.get("text"), n.get("bounds")) for n in visible if n.get("content-desc") or n.get("text"))
                stalled = stalled + 1 if labels == previous_labels else 0
                previous_labels = labels
                view = next((n for n in visible if n.get("scrollable") == "true"), None)
                if view is not None:
                    x, y, right, bottom = map(int, re.findall(r"\d+", view.get("bounds", "")))
                    # The middle of the sheet is often a clickable row or an editor.
                    # Swipe inside the scroll container's gutter if the content did not move.
                    if stalled >= 2:
                        # Some Android releases scroll the old accessibility focus
                        # back into view whenever the hierarchy inspector attaches.
                        shell("input","keyevent","KEYCODE_TAB","KEYCODE_TAB","KEYCODE_TAB")
                    else:
                        middle = str(x + 24 if stalled else (x + right) // 2)
                        shell("input", "swipe", middle, str((3 * bottom + y) // 4), middle, str((bottom + 3 * y) // 4), "350")
        time.sleep(.35)
    raise AssertionError("Missing element: " + label)


def tap(label, scroll=False):
    x, y, right, bottom = element(label, scroll=scroll)
    shell("input", "tap", str((x + right) // 2), str((y + bottom) // 2))


def capture(name):
    screens.mkdir(parents=True, exist_ok=True)
    (screens / (name + ".png")).write_bytes(subprocess.check_output([adb, "-s", device, "exec-out", "screencap", "-p"]))


def switch(user):
    shell("am", "switch-user", user)
    for _ in range(60):
        if shell("am", "get-current-user") == user:
            return
        time.sleep(.3)
    raise AssertionError("Android did not switch to the requested test user")


def open_app(user):
    for _ in range(8):
        try:
            shell("wm", "dismiss-keyguard")
            started = shell("am", "start", "--user", user, "-W", "--activity-reorder-to-front", "-n", package + "/.MainActivity")
            if "Status: ok" in started:
                # The Google emulator setup activity can reclaim Home a second
                # after the first launch of a secondary Android profile.
                for _ in range(4):
                    time.sleep(.8)
                    top = shell("dumpsys", "activity", "activities")
                    if not any(("topResumedActivity=" in line or "mResumedActivity:" in line) and package + "/.MainActivity" in line
                               for line in top.splitlines()):
                        break
                else:
                    return
        except subprocess.CalledProcessError as error:
            print(error.output.strip(), flush=True)
        time.sleep(1)
    raise AssertionError("Android did not foreground Arman for the requested test user")


def remove_test_user(user):
    for _ in range(12):
        if "UserInfo{" + user + ":" not in shell("pm", "list", "users"):
            return
        try:
            shell("am", "stop-user", "-w", "-f", user)
            shell("pm", "remove-user", user)
        except subprocess.CalledProcessError:
            time.sleep(1)
    assert "UserInfo{" + user + ":" not in shell("pm", "list", "users"), "Test profile still present"


def check():
    install_release()
    original = shell("am", "get-current-user")
    shell("am", "force-stop", "--user", original, package)
    result = shell("pm", "create-user", "Arman design check")
    match = re.search(r"Success: created user id (\d+)", result)
    if not match:
        raise RuntimeError(result)
    user = match[1]
    try:
        shell("cmd", "package", "install-existing", "--user", user, package)
        shell("settings", "put", "--user", user, "secure", "user_setup_complete", "1")
        shell("am", "start-user", "-w", user)
        switch(user)
        open_app(user)
        element("Talk with Arman")
        time.sleep(2)
        element("Use keyboard", scroll=True)
        capture("01-welcome")
        tap("Personalize Arman", scroll=True)
        tap("Voice language · English (US)")
        tap("English (India)")
        element("Voice language · English (India)")
        element("Speak your name on this phone")
        tap("Preferred name")
        shell("input", "text", "Mira")
        if "mInputShown=true" in shell("dumpsys","input_method"):
            shell("input", "keyevent", "4")
        capture("02-personalization")
        tap("Continue", scroll=True)
        element("Connected accounts")
        capture("02-accounts")
        tap("Maybe later", scroll=True)
        element("Phone access")
        capture("02-access")
        tap("Maybe later", scroll=True)
        element("Try sample speech")
        element("Enable microphone")
        capture("02-voice-choice")
        tap("Use keyboard")
        element("Message or note")
        if "mInputShown=true" in shell("dumpsys","input_method"):
            shell("input", "keyevent", "4")
        tap("Back to home")
        element("Ready")
        for action in ("Open camera", "Speak to Arman", "Type a message", "Open settings", "Open menu"):
            left, top, right, bottom = element(action)
            assert right > left and bottom > top, "No touch area for " + action
        permission_state = shell("dumpsys", "package", package)
        user_state = re.search(r"(?ms)^\s*User " + user + r":(.*?)(?=^\s*User \d+:|\Z)", permission_state)
        assert user_state and "android.permission.RECORD_AUDIO: granted=true" not in user_state[1]
        capture("03-home")
        tap("Open camera")
        element("Add to conversation")
        element("Choose an image")
        tap("Cancel")
        tap("Back to home")
        tap("Open menu")
        tap("Temporary chat", scroll=True)
        element("Temporary question")
        tap("Clear chat")
        tap("Close temporary chat")
        element("Type a message")
        tap("Type a message")
        enter("Remember review the garden notes", chunk_size=5)
        element("Saved in your phone memory.")
        shell("am", "force-stop", "--user", user, package)
        open_app(user)
        element("Type a message")
        tap("Open menu")
        tap("Your day")
        tap("Conversation history", scroll=True)
        element("Remember review the garden notes")
        capture("04-recent")
        tap("Search recent conversation")
        shell("input", "text", "waterfall")
        element("No matching messages.")
        capture("05-search")
        shell("input", "keyevent", "KEYCODE_MOVE_END", *(["KEYCODE_DEL"] * len("waterfall")))
        element("Remember review the garden notes")
        if "mInputShown=true" in shell("dumpsys","input_method"):
            shell("input", "keyevent", "4")
        tap("Continue conversation")
        enter("Read my notes", chunk_size=5)
        element("review the garden notes")
        capture("05-notes-recalled")
        print("Fresh Welcome held, name entered, keyboard setup completed without a mic request, and the signed app saved and recalled an actual note after process death.", flush=True)
    except Exception:
        capture("diagnostic")
        raise
    finally:
        switch(original)
        # Only the unique test user created above is removed.
        remove_test_user(user)


if __name__ == "__main__":
    with reduced_motion():
        check()
