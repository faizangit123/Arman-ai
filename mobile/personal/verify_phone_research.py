"""Read-only comparison evidence on an authorized ARM64 device.

The operator initiates and scrolls the public test. This tool does not
install apps, change settings, send input, save screen data or record audio.
"""
import argparse
from datetime import datetime, timezone
import re
import subprocess
import xml.etree.ElementTree as ET

from verify_listener_panel import foreground_labels
from verification.android_evidence import WebObservation


def observe(adb, serial, subject, prompt=input, previous=None):
    if not re.fullmatch(r'[a-zA-Z\u0900-\u097f ]{3,80}', subject):
        raise ValueError
    evidence = WebObservation(subject.strip().casefold(), previous or {}, datetime.now(timezone.utc))
    pid = None
    for step in range(8):
        prompt('Show the new answer and its comparison card. Press Enter. ' if step == 0 else
               'Show the next part of the same result, including links and provider status. Press Enter. ')
        process, labels = foreground_labels(adb, serial)
        if pid is not None and pid != process:
            return None
        pid = process
        state = evidence.see(labels)
        if state != 'observed' or evidence.unavailable:
            return None
        if evidence.comparison():
            return evidence.report(entry='foreground Android, input modality unknown')
    return None


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('serial', help='Authorized connected device')
    parser.add_argument('subject', help='Non-sensitive public test topic as shown in the card')
    parser.add_argument('--adb', default='adb')
    parser.add_argument('--refresh', action='store_true')
    options = parser.parse_args()
    try:
        result = observe(options.adb, options.serial, options.subject)
        if result and options.refresh:
            print('First comparison matched. Initiate a fresh check on the phone.')
            result = observe(options.adb, options.serial, options.subject, previous=result['matched_checks'])
    except (OSError, ValueError, EOFError, ET.ParseError, subprocess.SubprocessError):
        result = None
    if not result:
        raise SystemExit('No complete matching comparison observed.')
    print(result)
    print('Foreground labels only. Source accuracy, physical speech and PC-off operation require separate checks.')
