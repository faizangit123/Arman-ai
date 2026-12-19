"""Check permissions and component visibility in the built x86_64 review pair."""
import os
import re
import subprocess
from pathlib import Path


def manifest(edition):
    directory = Path(__file__).resolve().parents[2] / "design/v6/review-apks"
    apk = directory / ("Arman-V7-" + edition + "-emulator.apk")
    aapt = Path(os.environ["ANDROID_HOME"]) / "build-tools/36.0.0" / (
        "aapt.exe" if os.name == "nt" else "aapt")
    return subprocess.check_output(
        [str(aapt), "dump", "xmltree", str(apk), "AndroidManifest.xml"],
        text=True, encoding="utf-8", errors="replace")


def check():
    full, shared = manifest("full"), manifest("shared")
    for name in ("android.permission.SYSTEM_ALERT_WINDOW", "android.permission.SEND_SMS",
                 "android.permission.BIND_NOTIFICATION_LISTENER_SERVICE",
                 "ai.arman.personal.MailAlerts", "ai.arman.personal.StopOneReply",
                 "ai.arman.personal.FloatingAssistant"):
        if name not in full or name in shared:
            raise AssertionError("Edition mismatch for " + name)
    parts = re.split(r"(?m)^\s*E: ", full)
    for kind, name in (("receiver", "StopOneReply"), ("service", "MailAlerts")):
        blocks = [part for part in parts if part.startswith(kind + " ") and
                  '"ai.arman.personal.' + name + '"' in part]
        if len(blocks) != 1 or not re.search(
                r"android:exported\([^)]*\)=\(type 0x12\)0x0\b", blocks[0]):
            raise AssertionError("Expected exactly one non-exported " + name)
        if name == "MailAlerts" and "android.permission.BIND_NOTIFICATION_LISTENER_SERVICE" not in blocks[0]:
            raise AssertionError("Missing listener permission")
    print("Full receiver and permission-bound listener are private. Shared excludes both, SMS send and overlay.")


if __name__ == "__main__":
    check()
