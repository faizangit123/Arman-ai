"""Check interruption, recovery and the real Android reads through a signed app's UI."""
from verify_actions import enter
from verify_meeting import find, install_release, package, read_test_screen, reduced_motion, reset_activity, shell, tap
from verify_meeting_access import test_meeting
from verification.android_evidence import labels_of
from verification.read_evidence import read_only_calendar, resumed_pair


def check():
    install_release()
    with test_meeting() as (_, _, room):
        inspect_pair(room)


def inspect_pair(room):
    calendar='android.permission.READ_CALENDAR'
    # Calendar read can be granted automatically if write for the same group
    # was left enabled by an earlier event-creation test on this emulator.
    for permission in ('android.permission.WRITE_CALENDAR',calendar,'android.permission.POST_NOTIFICATIONS'):
        shell('pm','revoke',package,permission)
        shell('pm','clear-permission-flags',package,permission,'user-set','user-fixed')
    reset_activity()
    tap('Activity',exact_text=True)
    try:find('Cancel phone task',exact_text=True,attempts=1)
    except AssertionError:pass
    else:raise AssertionError('Use a disposable emulator with no unfinished phone task.')
    enter('Show my next meeting and current time')
    # The Android permission dialog holds the task mid-read, independent of model speed.
    find('Don’t allow',exact_text=True,attempts=24)
    before = shell('pidof', package)
    print('Interrupted the task during the Android calendar permission prompt.',flush=True)
    reset_activity()
    shell('pm','grant',package,calendar)
    after = shell('pidof', package)
    if not before or not after or after == before:
        raise AssertionError('No fresh app process observed')
    tap('Activity', exact_text=True)
    find('Resume phone task', exact_text=True)
    tap('Resume phone task', exact_text=True)
    find('Local time · ', attempts=40)
    find('Next meeting · ')
    tree = read_test_screen()
    if tree is None or not resumed_pair(labels_of(tree, package), room):
        raise AssertionError('Missing paired, time-stamped calendar and clock results')
    if not read_only_calendar(shell('dumpsys', 'package', package)):
        raise AssertionError('Read-only grants not verified')
    tap('Activity', exact_text=True)
    find('Reads verified')
    print('The interrupted phone task survived process restart and returned calendar and local clock results.', flush=True)


if __name__ == '__main__':
    with reduced_motion():
        check()
