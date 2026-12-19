"""Repeat the Full flow on a disposable profile for a browser or a granted fixture folder."""
import sys
import re

target = sys.argv.pop() if sys.argv[-1] in ("website", "folder") else None
if not target:
    raise SystemExit("Supply adb, emulator serial, Full APK and website or folder.")

from verify_actions import enter, wait_foreground
from verify_handoff import continue_conversation, enable_following
from verify_meeting import find, install_release, package, reduced_motion, shell, tap


def check():
    install_release()
    if "android.permission.SYSTEM_ALERT_WINDOW" not in shell("dumpsys", "package", package):
        raise AssertionError("Use the Full review APK")
    shell("pm", "grant", package, "android.permission.POST_NOTIFICATIONS")
    shell("cmd", "appops", "set", package, "SYSTEM_ALERT_WINDOW", "allow")
    enable_following()
    if target == "website":
        # A reserved domain tests handling by a browser without visiting a live site.
        enter("open example.invalid", chunk_size=1)
        wait_foreground("com.android.chrome")
    else:
        # Requires a test-only directory tree granted by the system picker.
        enter("open folder ArmanFixture", chunk_size=1)
        wait_foreground("documentsui")
        find("ArmanFixture", exact_text=True)
        # DocumentsUI may explicitly suppress non-system overlays. Respect
        # that policy and test the service notification as the return path.
        windows=shell("dumpsys", "window", "windows")
        blocks=re.split(r"(?=Window #\d+ Window\{)", windows)
        if any("ty=APPLICATION_OVERLAY" in b and package in b.splitlines()[0]
               and "mIsForceHiddenNonSystemOverlayWindow=true" in b for b in blocks):
            shell("cmd", "statusbar", "expand-notifications")
            tap("Arman floating assistant", exact_text=True)
            wait_foreground(package)
            find("Minimize assistant", exact_text=True, attempts=20)
            find("Opened ArmanFixture.", exact_text=True)
            print("DocumentsUI suppressed the orb. Notification returned to the same result.", flush=True)
            shell("input", "keyevent", "KEYCODE_HOME")
    print("Android accepted the", target, "handoff", flush=True)
    continue_conversation()


if __name__ == "__main__":
    with reduced_motion():
        check()
