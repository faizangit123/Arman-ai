"""Check saved-number review and the Google Play handoff without placing a call or installing an app."""
import time
from verify_actions import enter
from verify_meeting import find, install_release, reduced_motion, reset_activity, shell, tap


def check():
    install_release()
    reset_activity()
    tap("Type a message", exact_text=True)
    enter("Save Alex's number is 2025550147", chunk_size=3)
    find("Saved Alex’s number.")
    reset_activity()
    tap("Type a message", exact_text=True)
    enter("Call Alex", chunk_size=3)
    find("2025550147")
    find("Place call", exact_text=True)
    tap("Cancel", exact_text=True)
    print("A saved number survived restart and opened a call review.", flush=True)
    reset_activity()
    tap("Type a message", exact_text=True)
    enter("Install VLC", chunk_size=3)
    for _ in range(25):
        activity = shell("dumpsys", "activity", "activities")
        foreground = next((line for line in activity.splitlines() if "topResumedActivity=" in line), "")
        if any(app in foreground for app in ("com.android.vending", "com.android.chrome", "org.chromium.chrome", "ResolverActivity")) and (
            "market://search" in activity or "play.google.com/store/search" in activity
        ):
            print("Android launched a Google Play search for the requested app.", flush=True)
            return
        time.sleep(.3)
    raise AssertionError("Could not verify an Android Play Store or browser handoff.")


if __name__ == "__main__":
    with reduced_motion():
        check()
