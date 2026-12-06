"""Exercise the signed redesign in an isolated Android user on a disposable emulator."""
import re
import subprocess
import time
import xml.etree.ElementTree as ET
from pathlib import Path

from verify_meeting import adb, apk, device, install_release, package, reduced_motion, shell

screens = Path(apk).parent / "screenshots"
dump = "/data/local/tmp/arman-design-ui.xml"


def element(label, scroll=False):
    for _ in range(12):
        try:
            result = shell("uiautomator", "dump", dump)
        except subprocess.CalledProcessError as error:
            if error.returncode != 137:
                raise
            time.sleep(.5)
            continue
        if "dumped" in result:
            tree = ET.fromstring(shell("cat", dump))
            for node in tree.iter("node"):
                if label in (node.get("text"), node.get("content-desc")):
                    return tuple(map(int, re.findall(r"\d+", node.get("bounds", ""))))
            if scroll:
                view = next((n for n in tree.iter("node") if n.get("scrollable") == "true"), None)
                if view is not None:
                    x, y, right, bottom = map(int, re.findall(r"\d+", view.get("bounds", "")))
                    middle = str((x + right) // 2)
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
            shell("am", "start", "--user", user, "-W", "-n", package + "/.MainActivity")
            break
        except subprocess.CalledProcessError as error:
            print(error.output.strip(), flush=True)
            time.sleep(1)
    else:
        raise AssertionError("Android did not start the isolated test activity")
    shell("wm", "dismiss-keyguard")


def remove_test_user(user):
    for _ in range(12):
        if "UserInfo{" + user + ":" not in shell("pm", "list", "users"):
            return
        try:
            shell("am", "stop-user", "-w", "-f", user)
            shell("pm", "remove-user", "--wait", user)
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
        element("Meet Arman")
        time.sleep(2)
        element("Meet Arman")
        capture("01-welcome")
        tap("Meet Arman")
        tap("Voice language · English (US)")
        tap("English (India)")
        element("Voice language · English (India)")
        tap("Preferred name")
        shell("input", "text", "Mira")
        if "mInputShown=true" in shell("dumpsys","input_method"):
            shell("input", "keyevent", "4")
        capture("02-personalization")
        tap("Continue", scroll=True)
        element("Enable microphone")
        capture("02-voice-choice")
        tap("Use keyboard")
        element("Message or note")
        if "mInputShown=true" in shell("dumpsys","input_method"):
            shell("input", "keyevent", "4")
        tap("Back to home")
        element("Good "+("morning" if int(shell("date","+%H"))<12 else "afternoon" if int(shell("date","+%H"))<18 else "evening")+", Mira.")
        permission_state = shell("dumpsys", "package", package)
        user_state = re.search(r"(?ms)^\s*User " + user + r":(.*?)(?=^\s*User \d+:|\Z)", permission_state)
        assert user_state and "android.permission.RECORD_AUDIO: granted=true" not in user_state[1]
        capture("03-home")
        tap("Type a message")
        tap("Message or note")
        for value in ["Remember", "%sreview", "%sthe", "%sgarden", "%snotes"]:
            shell("input", "text", value)
        tap("Ask Arman")
        element("Saved in your phone memory.")
        shell("am", "force-stop", "--user", user, package)
        open_app(user)
        element("Type a message")
        tap("Recent conversation")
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
        tap("Message or note")
        shell("input", "text", "Read%smy%snotes")
        tap("Ask Arman")
        element("review the garden notes")
        capture("05-notes-recalled")
        print("Fresh Welcome held, name persisted, keyboard setup completed without a mic request, and the signed app saved and recalled an actual note after process death.", flush=True)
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
