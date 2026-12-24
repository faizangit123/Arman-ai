"""Count actual synthetic handler outcomes without exporting any words."""
import json
from pathlib import Path
from collections import Counter

CONDITIONS = ('current', 'plannerOff', 'frozen', 'off')


def delivered(turn):
    return all(turn.get(key) is True for key in ('returned', 'bound', 'saved'))


def direct(turn):
    return (delivered(turn) and not turn.get('error') and not turn.get('recovery')
            and turn['route'].get('target') == 'dialogue' and bool(turn.get('attempts')))


def summarize(sessions):
    """Reject missing or mismatched arms. These are delivery counts, not quality grades."""
    if len(sessions) != len(CONDITIONS):
        raise ValueError('Unbalanced sample')
    totals = {key: Counter() for key in CONDITIONS}
    pairs = {key: Counter() for key in CONDITIONS[1:]}
    first = Counter()
    for session in sessions:
        arms = session['dialogue']
        order = session['order']
        if set(arms) != set(CONDITIONS) or sorted(order) != sorted(CONDITIONS):
            raise ValueError('Missing arm')
        first[order[0]] += 1
        if len(set(map(len, arms.values()))) != 1 or not arms['current']:
            raise ValueError('Missing turn')
        for turns in zip(*[arms[key] for key in CONDITIONS], strict=True):
            if len({(row['expected'], row['injected']) for row in turns}) != 1:
                raise ValueError('Different turns')
            for key, row in zip(CONDITIONS, turns, strict=True):
                counts = totals[key]
                route = row['route']
                lang = row['expected']
                counts['attempted'] += 1
                counts[lang] += 1
                counts['injected'] += row['injected']
                counts['scoped'] += bool(row.get('scoped'))
                counts['injection_observed'] += bool(row.get('injectionObserved'))
                counts['reloaded'] += bool(row.get('reloaded'))
                counts['register_matched'] += bool(row.get('actualRegister') == lang)
                counts['matched_direct'] += direct(row) and row.get('actualRegister') == lang
                counts['public_targets'] += str(route.get('target','')).startswith('public:')
                counts['closed_ports'] += route.get('delegations',0)
                counts['repaired'] += any(x['stage']=='repair' for x in row.get('stages',[]))
                counts['planner_calls'] += route['plans']
                counts['evidence_calls'] += row.get('evidenceCalls', 0)
                counts['drafts'] += row['attempts']
                counts['handler_errors'] += bool(row.get('error') and row['error'] != 'Error: No direct answer')
                counts['dialogue'] += route.get('target') == 'dialogue'
                counts['withheld'] += not delivered(row)
                counts['recovery'] += bool(row.get('recovery') and delivered(row))
                counts['direct'] += direct(row)
                counts[lang+'_direct'] += direct(row)
                if type(row.get('elapsed')) is not int or row['elapsed'] < 0:
                    raise ValueError('Missing handler duration')
                counts['in_8s'] += direct(row) and row['elapsed'] <= 8000
                if key != 'current':
                    delta = int(direct(turns[0])) - int(direct(row))
                    pairs[key][('loss','tie','win')[delta+1]] += 1
    if any(first[key] != 1 for key in CONDITIONS):
        raise ValueError('Unbalanced order')
    if any(totals['off'][stage] for stage in ('planner_calls','evidence_calls','drafts','direct')):
        raise ValueError('Disabled inference ran')
    return {'delivery': totals, 'current_vs': pairs}


def measured_run(result, sources):
    """Reject stale or incomplete workstation evidence before comparing a candidate."""
    if result.get('model') != 'Qwen3-4B' or result.get('error') or not sources or result.get('source_sha256') != sources:
        raise ValueError('Model or source revision mismatch')
    if any(type(result.get(key)) is not int or result[key] <= 0 for key in ('load_ms', 'integrity_ms')):
        raise ValueError('Missing integrity or loading measurement')
    sessions = result['outputs']
    report = summarize(sessions)
    for session in sessions:
        for mode in CONDITIONS:
            turns = session['dialogue'][mode]
            if any(bool(row.get('reloaded')) != (i == len(turns)-1) for i, row in enumerate(turns)):
                raise ValueError('No matched restoration before final question')
            for row in turns:
                if (direct(row) and (row.get('engine') != 'four' or not row.get('returnedToCaption'))
                        or row.get('injected') and (not row.get('injectionObserved') or direct(row))):
                    raise ValueError('Unverified delivery or missed outage')
                if mode in ('plannerOff', 'off') and row['route']['plans']:
                    raise ValueError('Unexpected planning inference')
    first = sessions[0]['order'][0]
    report['workstation'] = dict(first_arm=first, first_handler_ms=sessions[0]['dialogue'][first][0]['elapsed'],
                                  integrity_ms=result['integrity_ms'], load_ms=result['load_ms'],
                                  android_audio='unverified', real_tools='unverified')
    return report


def reviewed_pairs(sessions, grades):
    """Join a hand review to its exact arm and turn. No generated text in reports.

    Each row is a string of one mark per turn. U = fully useful, F = full
    recall, C = necessary clarification, X = wrong-person or wrong-event,
    P = incomplete/awkward, R = limitation, - = no delivered response.
    A negative mark cannot hide a missing turn or an unbound caption.
    """
    summarize(sessions)
    if set(grades) != set(CONDITIONS) or any(len(g) != len(sessions) for g in grades.values()):
        raise ValueError('Incomplete review')
    counts = {key: Counter() for key in CONDITIONS}
    pairs = {key: Counter() for key in CONDITIONS[1:]}
    for i, session in enumerate(sessions):
        for key, rows in session['dialogue'].items():
            marks = grades[key][i]
            if len(marks) != len(rows):
                raise ValueError('Missing review')
            for j, (mark, turn) in enumerate(zip(marks, rows, strict=True)):
                if mark not in 'UFCXPR-' or (mark == '-') == delivered(turn):
                    raise ValueError('Unmatched delivery')
                if mark in 'UF' and not direct(turn):
                    raise ValueError('No direct reply')
                if mark == 'R' and not turn.get('recovery'):
                    raise ValueError('No limitation')
                if mark == 'C' and turn.get('observation') != 'clarification':
                    raise ValueError('No clarification')
                counts[key][turn['expected'] + '_' + mark] += 1
                counts[key]['useful'] += mark in 'UFC'
                counts[key]['full_recall'] += mark == 'F'
                counts[key]['wrong_event'] += mark == 'X'
                if key != 'current':
                    change = int(grades['current'][i][j] in 'UFC') - int(mark in 'UFC')
                    pairs[key][('loss', 'tie', 'win')[change+1]] += 1
    return {'manual': counts, 'useful_current_vs': pairs}


if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('report', type=Path)
    parser.add_argument('--grades', type=Path, help='Local manual marks keyed by condition, with no transcripts')
    parser.add_argument('--current-sources', action='store_true', help='Check the actual Qwen3 workstation revision and delivery bindings')
    args = parser.parse_args()
    [result] = json.loads(args.report.read_text(encoding='utf-8'))
    if result.get('error'):
        raise SystemExit('Unmatched model run')
    if args.current_sources:
        from talk_inference import fingerprint
        report = measured_run(result, fingerprint())
    else:
        report = summarize(result['outputs'])
    if args.grades:
        report.update(reviewed_pairs(result['outputs'], json.loads(args.grades.read_text(encoding='utf-8'))))
    print(json.dumps(report, indent=2))
