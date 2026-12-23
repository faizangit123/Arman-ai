"""Review and dismiss a synthetic message on a blank disposable emulator.

No communication account, contact permission, tap on an approval control,
dialer or composer handoff is used. No physical speech evidence.
"""
import time

from verification.android_evidence import labels_of, swipe
from verify_actions import enter, wait_foreground
from verify_meeting import (call, install_release, package, read_test_screen,
                            reduced_motion, reset_activity, shell)
from verify_meeting_reminder import enter_keyboard_path

ADDRESS = "review@example.test"


def matches_card(tree, expected):
    fields = [
        node for node in tree.iter('node')
        if node.get('package') == package and node.get('class') == 'android.widget.EditText'
        and node.get('content-desc') == 'Draft body'
    ]
    labels = labels_of(tree, package)
    return (len(fields) == 1 and fields[0].get('text') == expected
            and any(label.startswith("To ") and ADDRESS in label for label in labels)
            and 'Send email' not in labels and 'Schedule email' not in labels)


def observe(body):
    deadline = time.monotonic() + 100
    while time.monotonic() < deadline:
        wait_foreground(package)
        tree = read_test_screen()
        if tree is None:
            time.sleep(1)
            continue
        if matches_card(tree, body):
            return
        gesture = swipe(tree, package, False)
        if gesture:
            shell('input', 'swipe', *gesture)
        time.sleep(2)
    raise AssertionError('Draft card missing or changed. Do not replay the request.')


def check():
    if shell('getprop', 'ro.kernel.qemu') != '1' or call('reverse', '--list').strip():
        raise AssertionError('Use a blank, unforwarded disposable emulator')
    if package in shell('pm', 'list', 'packages', package):
        raise AssertionError('Preserve existing app data. A blank emulator is required.')
    install_release()
    reset_activity()
    enter_keyboard_path()
    enter('Draft an email to ' + ADDRESS + ' saying Please review page 7', chunk_size=1)
    observe('Please review page 7')
    enter('Change the body to Please review page 9', chunk_size=1)
    observe('Please review page 9')
    reset_activity()
    enter_keyboard_path()
    enter('Resume my draft', chunk_size=1)
    observe('Please review page 9')
    enter('Cancel the draft', chunk_size=1)
    wait_foreground(package)
    # Do not infer dismissal from a hidden keyboard or a scrolled card.
    deadline = time.monotonic() + 90
    while time.monotonic() < deadline:
        tree = read_test_screen()
        if tree is not None:
            labels = labels_of(tree, package)
            if 'Draft body' not in labels and any('Cancelled' in label for label in labels):
                print('Typed local draft observed after edit and restart, then dismissed. No delivery tested.')
                return
        time.sleep(2)
    raise AssertionError('No visible cancellation receipt. Do not retry an action.')


if __name__ == '__main__':
    with reduced_motion():
        check()
