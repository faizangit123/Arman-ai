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
                counts['in_8s'] += direct(row) and row['elapsed'] <= 8000
                if key != 'current':
                    delta = int(direct(turns[0])) - int(direct(row))
                    pairs[key][('loss','tie','win')[delta+1]] += 1
    if any(first[key] != 1 for key in CONDITIONS):
        raise ValueError('Unbalanced order')
    if any(totals['off'][stage] for stage in ('planner_calls','evidence_calls','drafts','direct')):
        raise ValueError('Disabled inference ran')
    return {'delivery': totals, 'current_vs': pairs}


if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('report', type=Path)
    args = parser.parse_args()
    [result] = json.loads(args.report.read_text(encoding='utf-8'))
    if result.get('error'):
        raise SystemExit('Unmatched model run')
    print(json.dumps(summarize(result['outputs']), indent=2))
