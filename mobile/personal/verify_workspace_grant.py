"""Grant only an empty test folder on a disposable, English ArmanV6 profile."""
import time
from verify_actions import enter, wait_foreground
from verify_meeting import (
    call, find, install_release, read_test_screen, reduced_motion, reset_activity, shell, tap,
)
from verify_meeting_reminder import enter_keyboard_path


def choose():
    if call("emu", "avd", "name").splitlines()[0].strip() != "ArmanV6":
        raise AssertionError("Use the read-only ArmanV6 test profile")
    name = "ArmanWorkspace"
    folder = "/sdcard/Download/" + name
    assert name not in shell("ls", "-1", "/sdcard/Download").splitlines(), "Use a fresh test boot"
    shell("mkdir", folder)
    install_release()
    reset_activity()
    enter_keyboard_path()
    enter("choose workspace", chunk_size=1)
    wait_foreground("documentsui")
    tapped = set()
    for _ in range(20):
        tree = read_test_screen()
        if tree is None:
            continue
        labels = {n.get(k, "").casefold() for n in tree.iter("node") for k in ("text", "content-desc")}
        if name.casefold() in labels and "folder" not in tapped:
            tap(name, exact_text=True)
            tapped.add("folder")
        elif "folder" in tapped and name.casefold() in labels and "use this folder" in labels:
            assert not shell("ls", "-A", folder)
            tap("Use this folder", exact_text=True)
            break
        elif "folder" not in tapped:
            for choice in ("Download", "Downloads", "Show roots"):
                if choice.casefold() in labels and choice not in tapped:
                    tap(choice, exact_text=True)
                    tapped.add(choice)
                    break
        time.sleep(.8)
    else:
        raise AssertionError("Could not select the synthetic folder")
    # Confirmation must name the new empty directory, never Downloads itself.
    find("ArmanWorkspace", attempts=8)
    tree = read_test_screen()
    assert tree is not None
    texts = [n.get("text", "") for n in tree.iter("node")]
    assert any(name in t and ("access" in t.lower() or "allow" in t.lower()) for t in texts), texts
    tap("Allow", exact_text=True)
    find("Workspace connected", attempts=18)
    print("Confirmed the grant to the empty synthetic workspace.", flush=True)


if __name__ == "__main__":
    with reduced_motion():
        choose()
