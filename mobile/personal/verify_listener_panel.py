"""Read only the visible Android model panel on an authorized test phone.

This optional connected diagnostic does not start the microphone, install
software, simulate an utterance, tap a listener decision or record audio.
It cannot establish PC-off use. No screenshots or raw dumps are retained.
"""
import argparse
import re
import subprocess
import xml.etree.ElementTree as ET
from verification.android_evidence import labels_of
from verification.engine_evidence import ListeningPanel

PACKAGE = 'ai.arman.personal'


def inspect(adb, serial):
    def read(*cmd):
        return subprocess.check_output([adb, '-s', serial, 'exec-out', *cmd],
                                       stderr=subprocess.DEVNULL, timeout=20)

    def foreground():
        windows = read('dumpsys', 'window', 'windows').decode(errors='replace')
        focus = [line for line in windows.splitlines() if 'mCurrentFocus=Window{' in line]
        return len(focus) == 1 and re.search(r'\bai\.arman\.personal/', focus[0])

    if serial.startswith('emulator-') or read('getprop', 'ro.kernel.qemu').strip() == b'1':
        raise ValueError
    if read('getprop', 'ro.product.cpu.abi').strip() != b'arm64-v8a' or not foreground():
        raise ValueError
    data = read('uiautomator', 'dump', '/dev/tty')
    if not foreground():
        raise ValueError
    start, end = data.find(b'<hierarchy'), data.find(b'</hierarchy>')
    if start < 0 or end <= start:
        raise ValueError
    tree = ET.fromstring(data[start:end + len(b'</hierarchy>')])
    return ListeningPanel.read(labels_of(tree, PACKAGE))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('serial', help='Explicitly authorized test-device serial')
    parser.add_argument('--adb', default='adb')
    args = parser.parse_args()
    try:
        result = inspect(args.adb, args.serial)
    except (OSError, ValueError, ET.ParseError, subprocess.SubprocessError):
        raise SystemExit('No eligible foreground ARM64 test panel could be observed.') from None
    if not result:
        raise SystemExit('Missing, stale or inconsistent callback details. No listener decision recorded.')
    print(result)
    print('Pending review only. Physical audio, accuracy, restart and listener acceptance remain unverified.')
