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
from verification.read_evidence import partial_restart
from verification.android_evidence import WebObservation, read_metrics, GroupEvidence


def public_topic(subject):
    value = subject.strip().casefold()
    if not re.fullmatch(r'[a-zA-Z\u0900-\u097f ]{3,80}', value):
        raise ValueError
    return value


def observe(adb, serial, subject, prompt=input, previous=None, timed=False, process=None, refinement=''):
    evidence = WebObservation(public_topic(subject), previous or {}, datetime.now(timezone.utc),
                              refinement=public_topic(refinement) if refinement else '')
    pid = process[0] if process else None
    metrics = None
    for step in range(8):
        prompt('Show the new answer and its comparison card. Press Enter. ' if step == 0 else
               'Show the next part of the same result, including links and provider status. Press Enter. ')
        current, labels = foreground_labels(adb, serial)
        if pid is not None and pid != current:
            return None
        pid = current
        if process is not None and not process:
            process.append(current)
        visible = read_metrics(labels)
        if visible:
            # These are the last visible counters. They cannot be attributed
            # to the current question without a common operation identifier.
            metrics = visible
        state = evidence.see(labels)
        if state != 'observed' or evidence.unavailable:
            return None
        # A follow-up and a refresh may retain both publishers. Require
        # time-bound attribution to avoid borrowing the previous answer.
        if evidence.comparison() and (not (timed or previous) or evidence.timed_comparison()):
            report = evidence.report(entry='foreground Android, input modality unknown')
            if metrics:
                report['visible_metrics'] = dict(metrics, question_binding='unverified')
            return report
    return None


def observe_group(adb, serial, topics, prompt=input):
    """Read one foreground group without granting permissions or touching the phone."""
    topics = [public_topic(topic) for topic in topics]
    evidence = GroupEvidence(topics)
    pid, started, finished = None, False, False
    for _ in range(10):
        prompt('Show the active research list, including its progress. Press Enter. ' if not started else
               'Show the next part of that list, including counters and checked rows. Press Enter. ')
        current, labels = foreground_labels(adb, serial)
        if not current or pid is not None and current != pid:
            return None
        pid = current
        busy = any(line == 'Stop checking sources' or line.startswith('Pause question ') for line in labels)
        headers = [re.fullmatch(r'Research · (\d+) of (\d+) with sources', line) for line in labels]
        totals = {tuple(map(int, match.groups())) for match in headers if match}
        if any(total != len(topics) or done > total for done, total in totals) or len(totals) > 1:
            return None
        if busy:
            if finished:
                return None
            if any(done < total for done, total in totals):
                started = True
            continue
        if not started:
            return None
        if any(line.startswith(('Retry question ', 'Resume question ')) for line in labels):
            return None
        finished |= any(done == total for done, total in totals)
        if finished:
            sample = evidence.observe(labels)
            if sample:
                return dict(sample, progress_observed=True, input_modality='unverified',
                            native_overlap='unverified', same_operation='unverified',
                            source_quality='unverified')
    return None


def read_recovery(adb, serial, prompt=input):
    prompt('Show the partial result with the pending phone card on the authorized test phone. Press Enter. ')
    before = foreground_labels(adb, serial)
    prompt('After restarting the app, show the same partial result and retry controls. Press Enter. ')
    return partial_restart(before, foreground_labels(adb, serial))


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
    stages = []
    def retain(stage, result):
        # Keep provider failures at their actual stage. A later successful
        # check cannot turn an earlier outage into a successful observation.
        stages.append(dict(stage=stage, providers=result['providers'],
                           discovery_status=result['discovery_status'],
                           matched_checks=dict(result['matched_checks']),
                           matched_answer_times=result['matched_answer_times'],
                           comparison_card=result['comparison_card']))
        if result.get('visible_metrics'):
            stages[-1]['visible_metrics'] = result['visible_metrics']

    before = observe(adb, serial, subject, prompt, timed=timed, process=chain)
    if not before:
        return None
    retain('initial', before)
    if refinement:
        prompt('Press Enter before asking about one additional aspect of this public topic. ')
        before = observe(adb, serial, subject, prompt, before['matched_checks'], timed, chain, refinement)
        if not before or not before['refined_topic']:
            return None
        retain('refinement', before)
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
                stages.append(dict(stage='offline warning', earlier_cards=len(before['matched_checks']),
                                   matched_checks={}, comparison_card=False, matched_answer_times=False))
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
        retain('refresh', before)
    if correction:
        prompt('Press Enter when ready to correct the topic in the same session. ')
        before = observe(adb, serial, correction, prompt, before['matched_checks'], timed, chain)
        if not before:
            return None
        retain('correction', before)
    return dict(before, stages=stages, refreshed=bool(refresh or recovery), prior_offline_warning=bool(recovery),
                corrected=bool(correction), contextual_followup=bool(refinement),
                network_transitions='unverified', action_count='unverified')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('serial', help='Authorized connected device')
    parser.add_argument('--group', nargs='+', help='Observe two to four synthetic public topics in list order')
    parser.add_argument('--partial-restart', action='store_true', help='Inspect a partial phone card before and after process restart')
    parser.add_argument('subject', nargs='?', help='Non-sensitive public test topic as shown in the card')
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
        if options.group:
            if any((options.subject, options.partial_restart, options.correction, options.refresh, options.recovery,
                    options.timed_answer, options.refinement)):
                parser.error('Inspect the public group separately from a single comparison.')
            result = observe_group(options.adb, options.serial, options.group)
        elif options.partial_restart:
            if any((options.subject, options.correction, options.refresh, options.recovery,
                    options.timed_answer, options.refinement)):
                parser.error('Inspect the partial phone task separately from the public web comparison.')
            result = read_recovery(options.adb, options.serial)
        else:
            if not options.subject:
                parser.error('Supply the non-sensitive public topic.')
            result = sequence(options.adb, options.serial, options.subject, options.correction, options.refresh,
                              options.recovery, options.timed_answer, refinement=options.refinement)
    except (OSError, ValueError, EOFError, ET.ParseError, subprocess.SubprocessError):
        result = None
    if not result:
        if options.group:
            raise SystemExit('No complete matching research list observed in this process.')
        raise SystemExit('No matching partial card across processes.' if options.partial_restart else
                         'No complete matching comparison observed.')
    print(result)
    print('Foreground labels only. Source accuracy, physical speech and PC-off operation require separate checks.')
