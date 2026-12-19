"""Typed travel-review checks on an empty disposable Android profile. No web launch."""
from verify_actions import enter, wait_foreground
from verify_meeting import find, install_release, package, reduced_motion, reset_activity, shell
from verify_meeting_reminder import enter_keyboard_path


def expect_review(expected):
    wait_foreground(package)
    find(expected, attempts=18)
    find("Open Google search", exact_text=True, scroll=True)
    wait_foreground(package)


def check():
    install_release()
    reset_activity()
    enter_keyboard_path()
    enter("Find trains from Delhi to Jaipur on Friday for two people in 3A under 4800", chunk_size=2)
    expect_review("2 travellers 3A total budget INR 4800")
    print("Train, passenger count, class and budget reached review.", flush=True)
    reset_activity()
    enter_keyboard_path()
    enter("Actually sleeper", chunk_size=2)
    expect_review("2 travellers Sleeper total budget INR 4800")
    enter("3500 rupaye tak", chunk_size=2)
    expect_review("2 travellers Sleeper total budget INR 3500")
    print("The class and budget changed independently after restart.", flush=True)
    enter("Switch to flights", chunk_size=2)
    expect_review("2 travellers total budget INR 3500")
    find("Flights from Delhi to Jaipur", scroll=True)
    enter("Book it", chunk_size=2)
    find("no verified offer or reservation", attempts=15)
    wait_foreground(package)
    enter("Cancel trip", chunk_size=2)
    find("Search cancelled", attempts=15)
    wait_foreground(package)
    print("Mode change, provider limitation and cancellation passed without opening a browser.", flush=True)


if __name__ == "__main__":
    with reduced_motion():
        check()
