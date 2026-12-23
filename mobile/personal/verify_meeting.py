"""Exercise meeting prep through the signed app on a disposable, empty Android emulator."""
import hashlib
import json
import re
import shlex
import subprocess
import sys
import tempfile
import time
import xml.etree.ElementTree as ET
from contextlib import contextmanager
from pathlib import Path

adb, device, apk = sys.argv[1:]
if not device.startswith("emulator-"):
    raise SystemExit("Choose a disposable emulator.")
package = "ai.arman.personal"
stamp = str(int(time.time()))
account = "arman-release-check-" + stamp
provider = "content://com.android.calendar"
calendar_uri = provider + "/calendars?caller_is_syncadapter=true&account_name=" + account + "&account_type=LOCAL"


def call(*args):
    # The signed offline-model APK is over 400 MB. A loaded emulator can need
    # more than six minutes just to transfer it before Android starts verifying.
    timeout = 1200 if args[0] == "install" or args[:2] == ("shell", "sha256sum") else 90
    return subprocess.check_output([adb, "-s", device, *args], encoding="utf-8", errors="replace", timeout=timeout).strip()


def shell(*args):
    return call("shell", shlex.join(args))


def install_release():
    def installed_path():
        try:
            return shell("pm","path","--user","current",package).removeprefix("package:")
        except subprocess.CalledProcessError:
            return ""
    # Android gives each installed update a fresh base APK path. Associate that path
    # and this emulator boot with an actual successful install of the local artifact.
    marker = Path(tempfile.gettempdir()) / f"arman-release-check-{device}.json"
    with open(apk,"rb") as artifact:
        expected = hashlib.file_digest(artifact,"sha256").hexdigest()
    boot = shell("cat","/proc/sys/kernel/random/boot_id")
    path = installed_path()
    try:
        last = json.loads(marker.read_text())
    except (OSError,ValueError):
        last = None
    if path.startswith("/data/app/") and last == [boot,path,expected]:
        return
    known_install = isinstance(last, list) and len(last) == 3 and last[:2] == [boot, path]
    # A different length proves the installed APK needs replacing. On a cold
    # emulator, hashing an obsolete 490 MB APK can take several minutes.
    # Equal lengths still require a full digest before reusing the installation.
    same_size = False
    if not known_install and path.startswith("/data/app/"):
        try:
            same_size = int(shell("stat", "-c", "%s", path)) == Path(apk).stat().st_size
        except (subprocess.CalledProcessError, ValueError):
            same_size = True  # Keep the original digest check if stat is unavailable.
    if same_size and call("shell", "sha256sum", path).split()[0] == expected:
        marker.write_text(json.dumps([boot,path,expected]))
        return
    assert "Success" in call("install","--no-incremental","-r",apk)
    path = installed_path()
    assert path.startswith("/data/app/"), "Android did not register the installed APK"
    marker.write_text(json.dumps([boot,path,expected]))


@contextmanager
def reduced_motion():
    # Android's hierarchy dumper waits for animations to go idle.
    name = "transition_animation_scale"
    previous = shell("settings", "get", "global", name)
    shell("settings", "put", "global", name, "0")
    try:
        yield
    finally:
        if previous == "null":
            shell("settings", "delete", "global", name)
        else:
            shell("settings", "put", "global", name, previous)


def content(action, uri, *args):
    result = shell("content", action, "--uri", uri, *args)
    if "Error" in result or "Exception" in result:
        raise RuntimeError(result)
    return result


def find(label, scroll=False, exact_text=False, attempts=10, attributes=("text", "content-desc")):
    for _ in range(attempts):
        try:
            result=shell("uiautomator", "dump", "/sdcard/arman-meeting-ui.xml")
        except subprocess.CalledProcessError as error:
            if error.returncode != 137:
                raise
            # Android may reclaim the one-shot inspection process under memory pressure.
            time.sleep(.5)
            continue
        if "dumped to" not in result:
            time.sleep(.4)
            continue
        tree = ET.fromstring(shell("cat", "/sdcard/arman-meeting-ui.xml"))
        for row in tree.iter("node"):
            matches = any(row.get(key, "").casefold() == label.casefold() for key in attributes) if exact_text else any(
                label.casefold() in row.get(key, "").casefold() for key in attributes)
            if matches:
                return list(map(int, re.findall(r"\d+", row.get("bounds"))))
        if scroll:
            shell("input", "swipe", "420", "1630", "420", "550", "300")
        time.sleep(.4)
    raise AssertionError("Missing screen element: " + label)


def tap(label, scroll=False, **kwargs):
    left, top, right, bottom = find(label, scroll, **kwargs)
    shell("input", "tap", str((left + right) // 2), str((top + bottom) // 2))


def start():
    shell("am", "start", "-W", "-n", package + "/.MainActivity")
    shell("wm", "dismiss-keyguard")


def read_test_screen():
    """A busy emulator may reclaim the dump process. Only retry the read."""
    try:
        result = shell("uiautomator", "dump", "/sdcard/arman-meeting-ui.xml")
    except subprocess.CalledProcessError as error:
        if error.returncode != 137:
            raise
        return None
    if "dumped" not in result:
        return None
    return ET.fromstring(shell("cat", "/sdcard/arman-meeting-ui.xml"))


def open_composer():
    """Allow the keyboard and navigation transition to settle before choosing a surface."""
    for _ in range(12):
        tree = read_test_screen()
        if tree is None:
            time.sleep(.5)
            continue
        labels = {row.get("content-desc") for row in tree.iter("node")}
        if "Message or note" in labels:
            return
        if "Type a message" in labels:
            tap("Type a message", exact_text=True)
        time.sleep(.35)
    raise AssertionError("Android did not expose the conversation editor")


def goal(text):
    open_composer()
    tap("Message or note", True)
    shell("input", "text", text.replace(" ", "%s"))
    if "mInputShown=true" in shell("dumpsys", "input_method"):
        shell("input", "keyevent", "4")
    tap("Ask Arman", True)


def reset_activity():
    shell("am", "force-stop", package)
    start()


def top():
    for _ in range(4):
        shell("input", "swipe", "420", "550", "420", "1600", "250")


def verify_meeting():
    install_release()
    shell("pm", "revoke", package, "android.permission.WRITE_CALENDAR")
    shell("pm", "revoke", package, "android.permission.READ_CALENDAR")
    shell("pm", "clear-permission-flags", package, "android.permission.READ_CALENDAR", "user-set", "user-fixed")
    shell("pm", "grant", package, "android.permission.POST_NOTIFICATIONS")
    reset_activity()
    goal("Get me ready for my next meeting")
    tap("Don’t allow")
    top()
    find("Allow Calendar in Android settings")
    print("Denying calendar access produces an actionable response.", flush=True)
    tap("Cancel waiting request", True)
    shell("pm", "grant", package, "android.permission.READ_CALENDAR")
    reset_activity()
    content("insert", calendar_uri, "--bind", "account_name:s:" + account, "--bind", "account_type:s:LOCAL",
            "--bind", "name:s:" + account, "--bind", "calendar_displayName:s:Arman release check",
            "--bind", "calendar_access_level:i:700", "--bind", "ownerAccount:s:" + account,
            "--bind", "visible:i:1", "--bind", "sync_events:i:1")
    row = content("query", provider + "/calendars", "--projection", "_id", "--where", "account_name='" + account + "'")
    calendar_id = re.search(r"_id=(\d+)", row)[1]
    filename = "Orchid-" + stamp + ".txt"
    project = "Azalea" + stamp
    remote = "/sdcard/Download/" + filename
    try:
        begin = (int(shell("date", "+%s")) + 1800) * 1000
        content("insert", provider + "/events", "--bind", "calendar_id:i:" + calendar_id,
                "--bind", "title:s:" + project + " planning", "--bind", "dtstart:l:" + str(begin),
                "--bind", "dtend:l:" + str(begin + 1800000), "--bind", "eventTimezone:s:UTC",
                "--bind", "eventLocation:s:Garden room", "--bind", "description:s:Choose the launch date")
        goal("Remember " + project + " needs the blue folder")
        top()
        find("Saved in your phone memory")
        with tempfile.TemporaryDirectory() as tmp:
            local = Path(tmp) / filename
            local.write_text("Bring the revised estimate for " + project + ".", encoding="utf-8")
            call("push", str(local), remote)
        shell("am", "broadcast", "-a", "android.intent.action.MEDIA_SCANNER_SCAN_FILE", "-d", "file://" + remote)
        tap("Phone tools", True, exact_text=True)
        tap("Add a text file for meeting prep", True)
        tap("Show roots")
        tap("Downloads")
        try:
            tap("List view", attempts=1)
        except AssertionError:
            pass  # The picker remembers its last view.
        tap(filename, True, exact_text=True)
        for _ in range(20):
            if (package + "/.MainActivity") in shell("dumpsys", "activity", "activities").partition("topResumedActivity=")[2].splitlines()[0]:
                break
            time.sleep(.2)
        else:
            raise AssertionError("The picker did not return the selected file to Arman")
        top()
        find("Saved a local copy")
        tap("Close phone tools")
        existing_keys = set(shell("cmd", "notification", "list").splitlines())
        goal("Get me ready for my next meeting")
        top()
        find("I’ll check your calendar and notify you when the brief is ready.", exact_text=True, attempts=6)
        shell("input", "keyevent", "KEYCODE_HOME")
        for _ in range(60):
            if any(key not in existing_keys and package in key and re.search(r"\|1\|[0-9a-f-]{36}\|", key) for key in shell("cmd", "notification", "list").splitlines()):
                break
            time.sleep(1)
        else:
            raise AssertionError("No meeting-prep notification appeared")
        shell("am", "kill", package)
        shell("cmd", "statusbar", "expand-notifications")
        tap("Meeting preparation")
        for expected in ("Meeting brief", project + " planning", "Garden room", "Choose the launch date",
                         "revised estimate", "blue folder", "Suggested prep"):
            find(expected)
        print("Notification opened the saved brief with the calendar event, matching file, note and prep suggestion.", flush=True)
    finally:
        content("delete", calendar_uri, "--where", "_id=" + calendar_id)
        shell("rm", "-f", remote)

    # The test emulator has no other upcoming events. The brief must still be available in-app.
    shell("pm", "revoke", package, "android.permission.POST_NOTIFICATIONS")
    shell("pm", "set-permission-flags", package, "android.permission.POST_NOTIFICATIONS", "user-set", "user-fixed")
    try:
        reset_activity()
        goal("Get me ready for my next meeting")
        top()
        find("Notifications are off")
        tap("Phone tools", True, exact_text=True)
        tap("Open latest meeting brief", True)
        find("You have no upcoming timed events")
        print("With notifications disabled and no upcoming event, Arman saved the correct in-app result.", flush=True)
    finally:
        shell("pm", "clear-permission-flags", package, "android.permission.POST_NOTIFICATIONS", "user-set", "user-fixed")
        shell("pm", "grant", package, "android.permission.POST_NOTIFICATIONS")


if __name__ == "__main__":
    with reduced_motion():
        verify_meeting()
