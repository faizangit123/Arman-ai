"""Release a disposable test grant and check that another draft cannot write."""
from verify_meeting import call, install_release, reduced_motion, reset_activity, shell
from verify_meeting_reminder import enter_keyboard_path
from verify_travel_budget import turn, workspace


def granted():
    lines = shell("dumpsys", "activity", "permissions").splitlines()
    return any("primary%3ADownload%2FArmanWorkspace " in row and
               "targetPkg=ai.arman.personal" in lines[i+1]
               for i, row in enumerate(lines[:-1]))


def check():
    assert call("emu", "avd", "name").splitlines()[0].strip() == "ArmanV6"
    install_release()
    reset_activity()
    enter_keyboard_path()
    assert granted(), "Expected a test grant for ArmanWorkspace"
    before = shell("ls", "-1", workspace)
    assert "NoGrant.txt" not in before
    turn("forget workspace", "I disconnected this workspace")
    assert not granted()
    turn("Create a text file named NoGrant saying Sample", "I prepared NoGrant")
    turn("save here", "select a folder once")
    assert shell("ls", "-1", workspace) == before and not granted()
    print("The test workspace grant was released. A subsequent save requested access and wrote no file.")


if __name__ == "__main__":
    with reduced_motion():
        check()
