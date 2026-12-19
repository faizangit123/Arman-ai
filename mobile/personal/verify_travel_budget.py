"""Check travel budget on a disposable emulator with an empty granted ArmanWorkspace."""
import hashlib
import tempfile
from pathlib import Path
from openpyxl import load_workbook

from verify_actions import enter, foreground
from verify_meeting import call, find, install_release, package, reduced_motion, reset_activity, shell
from verify_meeting_reminder import enter_keyboard_path

workspace = "/sdcard/Download/ArmanWorkspace"
trips = workspace + "/Trips"


def turn(question, expected):
    enter(question, chunk_size=2)
    find(expected, attempts=18)


def verify_copy(path, amount):
    with tempfile.TemporaryDirectory() as folder:
        local = Path(folder) / "copy.xlsx"
        call("pull", path, str(local))
        book = load_workbook(local, read_only=True)
        try:
            assert book.sheetnames == ["Data"]
            rows = list(book["Data"].values)
            assert rows[:4] == [("Category", "Amount (INR)"), ("Transport", 2500),
                                ("Lodging", amount), ("Food", 900)], rows
            assert rows[4][0] == "Other" and rows[4][1] in ("", None)
            assert rows[5] == ("Total", amount + 3400)
        finally:
            book.close()
        return hashlib.sha256(local.read_bytes()).digest()


def check():
    install_release()
    assert "ArmanWorkspace" in shell("ls", "-1", "/sdcard/Download").splitlines()
    assert "Trips" not in shell("ls", "-1", workspace).splitlines(), "Use a fresh empty grant"
    reset_activity()
    enter_keyboard_path()
    turn("Create a travel budget", "costs in rupees")
    turn("train 2500 and hotel 5000 and food 900", "8400")
    turn("B3 ko 4800 kar do", "8200")
    turn("Trips folder bana ke wahin save karo", "Saved and checked Travel budget.xlsx in Trips")
    first = trips + "/Travel budget.xlsx"
    digest = verify_copy(first, 4800)
    print("Verified B3, total and independent XLSX read in Trips.", flush=True)
    turn("B3 ko 4700 kar do", "8100")
    turn("Trips folder bana ke wahin save karo", "Saved and checked Travel budget (2).xlsx in Trips")
    second = trips + "/Travel budget (2).xlsx"
    verify_copy(second, 4700)
    assert verify_copy(first, 4800) == digest
    print("Verified second copy and unchanged original.", flush=True)
    enter("reopen it", chunk_size=2)
    import time
    for _ in range(20):
        active = foreground()
        if active and package not in active:
            print("Android accepted the open request. Inspect the chosen viewer separately.", flush=True)
            return
        time.sleep(.5)
    find("I checked Travel budget (2).xlsx again")
    find("Lodging ₹4700, Food ₹900, Total ₹8100")
    print("Verified the in-app readback of the second copy without a viewer.", flush=True)


if __name__ == "__main__":
    with reduced_motion():
        check()
