"""Request only en-US on a fresh disposable ArmanV6 boot. Android manages the transfer."""
import time
from pathlib import Path
from tempfile import gettempdir
from uuid import UUID

from verify_meeting import (
    install_release, package, read_test_screen, reduced_motion, reset_activity, shell, tap,
)
from verify_meeting_reminder import enter_keyboard_path


def wait_status():
    outcomes = ("Android lists ", "Android offers ", "Android queued ", "Download requested.",
                "Android reported a download.", "Android could not ", "Android is still handling ",
                "Use Android speech settings")
    for attempt in range(36):
        tree = read_test_screen()
        if tree is not None:
            text = [n.get("text", "") for n in tree.iter("node")]
            status = next((value for value in text if value.startswith(outcomes)), None)
            if status:
                print(status, flush=True)
                return status
            if attempt in (1, 3) and not any(value.startswith(("Checking offline", "Requesting ", "Downloading ")) for value in text):
                shell("input", "swipe", "420", "1460", "420", "740", "320")
        time.sleep(.75)
    raise AssertionError("No final model status in Voice and language")


def check():
    install_release()
    reset_activity()
    enter_keyboard_path()
    tap("Open menu", exact_text=True)
    tap("Settings", exact_text=True)
    tap("Voice and language", scroll=True, exact_text=True)
    initial = wait_status()
    if initial.startswith(("Android offers ", "Android could not verify", "Android could not complete")):
        # A retry after interruption must not trigger another model request.
        boot = UUID(shell("cat", "/proc/sys/kernel/random/boot_id"))
        marker = Path(gettempdir()) / f"arman-speech-request-{boot}-en-US"
        try:
            marker.touch(exist_ok=False)
        except FileExistsError:
            print("Prior attempt on this boot. Checking status only.", flush=True)
            state = initial
        else:
            tap("Download offline speech · en-US", scroll=True, exact_text=True)
            time.sleep(1)
            state = wait_status()
    else:
        state = initial
    if not state.startswith("Use Android speech settings"):
        tap("Check offline speech", scroll=True, exact_text=True)
        time.sleep(1)
        state = wait_status()
    assert "android.permission.RECORD_AUDIO: granted=true" not in shell("dumpsys", "package", package)
    print("Model check left microphone access denied.", flush=True)
    if not state.startswith("Android lists en-US "):
        raise AssertionError("Offline en-US installation remains unverified")


if __name__ == "__main__":
    with reduced_motion():
        check()
