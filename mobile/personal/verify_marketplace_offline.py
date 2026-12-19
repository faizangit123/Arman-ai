"""Exercise unavailable sources without network or opening any merchant page."""
from verify_actions import enter, wait_foreground
from verify_meeting import find, install_release, package, reduced_motion, reset_activity, shell
from verify_meeting_reminder import enter_keyboard_path


def check():
    install_release()
    reset_activity()
    enter_keyboard_path()
    assert shell("settings", "get", "global", "airplane_mode_on") == "1"
    assert shell("settings", "get", "global", "wifi_on") == "0"
    enter("Compare https://amazon.in/fixture and https://flipkart.com/fixture", chunk_size=2)
    find("price unverified", attempts=20)
    find("Eligibility and checkout totals are unverified", scroll=True)
    wait_foreground(package)
    enter("yes", chunk_size=2)
    find("Which page", attempts=15)
    wait_foreground(package)
    print("Offline comparison disclosed unknown pricing and requested a specific page.", flush=True)


if __name__ == "__main__":
    with reduced_motion():
        check()
