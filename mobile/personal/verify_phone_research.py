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


def public_topic(subject):
    value = subject.strip().casefold()
    if not re.fullmatch(r'[a-zA-Z\u0900-\u097f ]{3,80}', value):
        raise ValueError
    return value


def observe(adb, serial, subject, prompt=input, previous=None, timed=False, process=None, refinement=''):
    evidence = WebObservation(public_topic(subject), previous or {}, datetime.now(timezone.utc),
                              refinement=public_topic(refinement) if refinement else '')
    pid = process[0] if process else None
    for step in range(8):
        prompt('Show the new answer and its comparison card. Press Enter. ' if step == 0 else
               'Show the next part of the same result, including links and provider status. Press Enter. ')
        current, labels = foreground_labels(adb, serial)
        if pid is not None and pid != current:
            return None
        pid = current
        if process is not None and not process:
            process.append(current)
        state = evidence.see(labels)
        if state != 'observed' or evidence.unavailable:
            return None
        # A follow-up and a refresh may retain both publishers. Require
        # time-bound attribution to avoid borrowing the previous answer.
        if evidence.comparison() and (not (timed or previous) or evidence.timed_comparison()):
            return evidence.report(entry='foreground Android, input modality unknown')
    return None


def sequence(adb, serial, subject, correction=None, refresh=False, recovery=False, timed=False,
             prompt=input, refinement=None):
    # Retain no serial, labels, questions, PID or excerpts in the report.
    subject = public_topic(subject)
    if correction is not None:
        correction = public_topic(correction)
        if subject in correction or correction in subject:
            raise ValueError
    if refinement is not None:
        refinement = public_topic(refinement)
        if (set(subject.split()) & set(refinement.split()) or
                correction and (refinement in correction or correction in refinement)):
            raise ValueError
    chain = []
    before = observe(adb, serial, subject, prompt, timed=timed, process=chain)
    if not before:
        return None
    if refinement:
        prompt('Press Enter before asking about one additional aspect of this public topic. ')
        before = observe(adb, serial, subject, prompt, before['matched_checks'], timed, chain, refinement)
        if not before or not before['refined_topic']:
            return None
    if recovery:
        prompt('After a disconnected refresh, show the earlier results warning and original cards. Press Enter. ')
        old = WebObservation(subject, refinement=refinement or '')
        # The heading, cards and status may occupy different viewports.
        # Require the old pair in this process before accepting recovery.
        markers = set()
        for page in range(8):
            if page:
                prompt('Show the next part of the same earlier result and its offline status. Press Enter. ')
            pid, labels = foreground_labels(adb, serial)
            if pid != chain[0] or old.see(labels) != 'observed' or old.repeated:
                return None
            if page == 0 and not (old.marker and old.unavailable):
                return None
            markers.update(line for label in labels for line in label.splitlines()
                           if line in {'Earlier results. Refresh to check for changes.', 'offline'})
            if old.prior_offline(markers, before['matched_checks']):
                break
            if old.providers or any(before['matched_checks'].get(host, at) != at for host, at in old.checked.items()):
                return None
        else:
            return None
        prompt('After restoring connectivity, press Enter before starting a new check. ')
    if refresh or recovery:
        if not recovery:
            prompt('Press Enter when ready to start a fresh check on the phone. ')
        before = observe(adb, serial, subject, prompt, before['matched_checks'], timed, chain, refinement or '')
        if not before:
            return None
    if correction:
        prompt('Press Enter when ready to correct the topic in the same session. ')
        before = observe(adb, serial, correction, prompt, before['matched_checks'], timed, chain)
        if not before:
            return None
    return dict(before, refreshed=bool(refresh or recovery), prior_offline_warning=bool(recovery),
                corrected=bool(correction), contextual_followup=bool(refinement),
                network_transitions='unverified', action_count='unverified')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('serial', help='Authorized connected device')
    parser.add_argument('subject', help='Non-sensitive public test topic as shown in the card')
    parser.add_argument('--adb', default='adb')
    parser.add_argument('--refresh', action='store_true')
    parser.add_argument('--refinement', help='Distinct public aspect of the same topic, with fresh attributed times')
    parser.add_argument('--correction', help='Distinct second non-sensitive public topic')
    parser.add_argument('--recovery', action='store_true',
                        help='Observe offline warning, original check time and fresh cards after connectivity returns')
    parser.add_argument('--timed-answer', action='store_true',
                        help='Require a single attributed reply with both UTC minutes matching its cards')
    options = parser.parse_args()
    try:
        result = sequence(options.adb, options.serial, options.subject, options.correction, options.refresh,
                          options.recovery, options.timed_answer, refinement=options.refinement)
    except (OSError, ValueError, EOFError, ET.ParseError, subprocess.SubprocessError):
        result = None
    if not result:
        raise SystemExit('No complete matching comparison observed.')
    print(result)
    print('Foreground labels only. Source accuracy, physical speech and PC-off operation require separate checks.')
