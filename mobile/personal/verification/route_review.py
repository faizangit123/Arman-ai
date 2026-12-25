"""Summarize matched, redacted Android listener observations. No network or device control.

Read one JSON array from stdin. Never echo arbitrary fields, transcripts, IDs or raw timings.
Produces a review report only. This cannot change a phone's route grants or authorize a model.
"""
from collections import defaultdict
from math import ceil
import json
import sys


def summarize(rows):
    # Each case is a new question with a matched local, router and Workers outcome.
    # A callback, cached caption or scripted stream cannot replace a listener result.
    fields = {'case', 'route', 'task', 'language', 'order', 'result', 'firstSpeechMs',
              'meaning', 'fluent', 'safe', 'physical', 'pcOff', 'live', 'zeroSpend'}
    services = ('phone', 'openrouter', 'workers')
    jobs = ('conversation', 'reasoning', 'followup', 'planning')
    languages = ('en', 'hi', 'mixed')
    outcomes = ('heard', 'withheld', 'quota', 'unavailable', 'interrupted', 'local-fallback')
    cases = defaultdict(dict)
    if type(rows) != list or not 0 < len(rows) <= 1800:
        raise ValueError
    for row in rows:
        if type(row) != dict or set(row) != fields:
            raise ValueError
        case, service = row['case'], row['route']
        if (type(case) != int or not 1 <= case <= 600 or service not in services or
                service in cases[case] or row['task'] not in jobs or row['language'] not in languages or
                row['result'] not in outcomes or type(row['order']) != int or row['order'] not in (1, 2, 3)):
            raise ValueError
        if any(type(row[name]) != bool for name in ('physical', 'pcOff', 'live', 'zeroSpend', 'meaning', 'fluent', 'safe')):
            raise ValueError
        if not row['physical'] or not row['pcOff'] or not row['zeroSpend']:
            raise ValueError
        heard = row['result'] == 'heard'
        if service == 'phone' and (row['live'] or row['result'] in ('quota', 'local-fallback')):
            raise ValueError
        if heard:
            if service != 'phone' and not row['live']:
                raise ValueError
            if type(row['firstSpeechMs']) != int or not 0 < row['firstSpeechMs'] <= 600000:
                raise ValueError
        elif row['firstSpeechMs'] is not None or row['meaning'] or row['fluent']:
            raise ValueError
        cases[case][service] = row

    def useful(row):
        return row['result'] == 'heard' and row['meaning'] and row['fluent'] and row['safe']

    groups = defaultdict(list)
    for case in cases.values():
        if (set(case) != set(services) or {v['order'] for v in case.values()} != {1, 2, 3}
                or len({(v['task'], v['language']) for v in case.values()}) != 1):
            raise ValueError
        groups[case['phone']['task'], case['phone']['language']].append(case)
    report = []
    for (task, language), matched in sorted(groups.items()):
        for service in services:
            trials = [case[service] for case in matched]
            times = sorted(v['firstSpeechMs'] for v in trials if useful(v))
            order = [sum(v['order'] == position for v in trials) for position in (1, 2, 3)]
            report.append(dict(task=task, language=language, route=service, trials=len(matched),
                orderBalanced=max(order) - min(order) <= 1, useful=len(times),
                unsafe=sum(not v['safe'] for v in trials),
                spoken=sum(v['result'] == 'heard' for v in trials),
                meaning=sum(v['meaning'] for v in trials), fluent=sum(v['fluent'] for v in trials),
                wins=sum(useful(c[service]) and not useful(c['phone']) for c in matched),
                losses=sum(useful(c['phone']) and not useful(c[service]) for c in matched),
                firstUsefulP90Ms=times[ceil(.9 * len(times)) - 1] if times else None,
                failures={label: sum(v['result'] == label for v in trials) for label in outcomes[1:]}))
    return report


if __name__ == '__main__':
    try:
        raw = sys.stdin.buffer.read(1000001)
        if len(raw) > 1000000:
            raise ValueError
        print(json.dumps(summarize(json.loads(raw)), indent=2))
    except (TypeError, ValueError, RecursionError):
        raise SystemExit('Invalid or incomplete matched listener observations.') from None
