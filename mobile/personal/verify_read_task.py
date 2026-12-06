"""Check interruption, recovery and the real Android reads through a signed app's UI."""
from verify_actions import enter
from verify_meeting import find, install_release, package, reduced_motion, reset_activity, shell, tap


def check():
    install_release()
    calendar='android.permission.READ_CALENDAR'
    # Calendar read can be granted automatically if write for the same group
    # was left enabled by an earlier event-creation test on this emulator.
    for permission in ('android.permission.WRITE_CALENDAR',calendar):
        shell('pm','revoke',package,permission)
        shell('pm','clear-permission-flags',package,permission,'user-set','user-fixed')
    reset_activity()
    tap('Activity',exact_text=True)
    try:find('Cancel phone task',exact_text=True,attempts=1)
    except AssertionError:pass
    else:tap('Cancel phone task',exact_text=True)
    enter('Show my next meeting and current time')
    # The Android permission dialog holds the task mid-read, independent of model speed.
    find('Don’t allow',exact_text=True,attempts=24)
    print('Interrupted the task during the Android calendar permission prompt.',flush=True)
    reset_activity()
    shell('pm','grant',package,calendar)
    shell('pm','grant',package,'android.permission.POST_NOTIFICATIONS')
    tap('Activity', exact_text=True)
    find('Resume phone task', exact_text=True)
    tap('Resume phone task', exact_text=True)
    find('Local time\n', attempts=80)
    find('Next meeting\n')
    tap('Activity', exact_text=True)
    find('Reads verified')
    print('The interrupted phone task survived process restart and returned calendar and local clock results.', flush=True)


if __name__ == '__main__':
    with reduced_motion():
        check()
