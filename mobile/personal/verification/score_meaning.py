"""Summarize synthetic local trials without emitting utterances, answers or file paths.

The scoring contract is specific to meaningAudit.mjs. The evaluator describes
workstation decisions and wording only. It cannot admit a device profile.
"""
import argparse
import json
from pathlib import Path

REGISTERS = ('en', 'hi', 'mixed')


def bounded_decisions(attempts):
    if len(attempts) <= 1:
        return True
    if len(attempts) != 2:
        return False
    first = json.loads(attempts[0])
    return isinstance(first, dict) and set(first) == {'goal', 'register', 'target'} and (
        first['goal'] == 'independent' and first['target'] == '' and first['register'] in REGISTERS)


def compare_frozen(rows):
    # Frozen generation follows the current request in the same process.
    # Count the actual warm evidence without inventing a second cold start.
    if not all(isinstance(row.get('frozen'), dict) for row in rows):
        raise ValueError('Missing paired control')
    summary = dict(frozen_validated=0, frozen_timely_wording=0, routing_gains=0, routing_losses=0,
                   unrelated_device_proposals=0, additional_decisions=0)
    for row in rows:
        prior = row['frozen']
        wording = 'observation' in row
        fields = ('language', 'observation') if wording else ('language', 'goal', 'target')
        if any(prior[field] != row[field] for field in fields):
            raise ValueError('Frozen input mismatch')
        if (type(prior['elapsed']) is not int or prior['elapsed'] < 0
                or prior['timely'] is not (prior['elapsed'] <= (8000 if wording else 5500))):
            raise ValueError('Invalid prior deadline')
        if wording:
            drafts = [q['text'] for q in prior['requests'] if q['kind'] == 'draft']
            if (prior['cold'] or prior['disabled'] or len(drafts) > 2
                    or prior['text'] and (not drafts or drafts[-1].strip() != prior['text'])):
                raise ValueError('Invalid frozen generation')
            summary['frozen_timely_wording'] += bool(prior['text'] and prior['timely'] and not prior.get('issue'))
            continue
        if not bounded_decisions(row['attempts']) or not bounded_decisions(prior['attempts']):
            raise ValueError('Exceeded inference budget')
        if not prior['timely'] and prior['enabled'] != prior['disabled']:
            raise ValueError('Late frozen output')
        won = row['enabled']['correct']
        old = prior['enabled']['correct']
        if type(won) is not bool or type(old) is not bool:
            raise ValueError('Invalid outcome')
        summary['frozen_validated'] += old
        summary['routing_gains'] += won and not old
        summary['routing_losses'] += old and not won
        summary['additional_decisions'] += len(row['attempts']) == 2
        goal = (row.get('proposed') or {}).get('goal', '')
        summary['unrelated_device_proposals'] += row['goal'] == 'chat' and goal.startswith('device.')
    return summary


def conversation_scores(rows):
    # A follow-up can only use the target produced in its own arm. It
    # cannot borrow a correct city from the other model or the expected key.
    if not any('ordinal' in row or 'follow' in row for row in rows):
        return {}
    scores = {'pairs': 0, 'current': 0, 'frozen': 0, 'off': 0}
    for i, row in enumerate(rows):
        prior = row['frozen']
        if (row['ordinal'] != i + 1 or prior['ordinal'] != row['ordinal'] or
                type(row['follow']) is not bool or prior['follow'] is not row['follow']):
            raise ValueError('Broken turn order')
        if not row['follow']:
            continue
        if not i or rows[i-1]['goal'] != 'revise' or row['goal'] != 'rain' or rows[i-1]['target'] != row['target']:
            raise ValueError('Unmatched trip follow-up')
        scores['pairs'] += 1
        for mode in ('current', 'frozen', 'off'):
            earlier, later = rows[i-1], row
            if mode == 'frozen':
                earlier, later = earlier['frozen'], prior
            arm = 'disabled' if mode == 'off' else 'enabled'
            before, after = earlier[arm], later[arm]
            field = 'disabledCity' if mode == 'off' else 'priorCity'
            expected = before['target'] if before['goal'] in {'rain','revise'} else earlier[field]
            if not expected or later[field] != expected:
                raise ValueError('Cross-arm destination')
            if after['goal'] == 'rain' and after['target'] != later[field]:
                raise ValueError('Forecast lost its trip')
            scores[mode] += bool(before['correct'] and after['correct'] and before['target'] ==
                                 after['target'] == row['target'] and after['reads'] == ['forecast'])
    if scores['pairs'] != 2:
        raise ValueError('Incomplete paired rollout')
    return {'trip_continuity': scores}


def latency_profile(words, load):
    # Nearest-rank percentiles. Include rejected generations in the latency
    # distribution so invalid or silent responses cannot make it look fast.
    if type(load) is not int or load < 0 or load > words[0]['elapsed']:
        raise ValueError('Bad load timing')
    warm = sorted(w['elapsed'] for w in words[1:])
    if not warm:
        raise ValueError('No warm measurements')
    reply = {'load_ms': load, 'first_request_ms': words[0]['elapsed'] - load,
             'warm_median_ms': warm[(len(warm)-1)//2],
             'warm_p95_ms': warm[(95*len(warm)+99)//100-1],
             'deadline_misses': 0, 'generation_errors': 0, 'no_draft': 0, 'review_withheld': 0,
             'unaccepted_draft': 0, 'accepted': 0}
    for row in words:
        steps = row['requests']
        previous = None
        for step in steps:
            if step['kind'] not in {'draft','assessment'} or (step['kind']=='assessment' and previous!='draft'):
                raise ValueError('Unbound assessment')
            previous = step['kind']
        if not row['timely']:
            issue = 'deadline_misses'
        elif row.get('issue'):
            issue = 'generation_errors'
        elif row['text']:
            issue = 'accepted'
        elif not steps:
            issue = 'no_draft'
        elif previous == 'assessment':
            issue = 'review_withheld'
        else:
            issue = 'unaccepted_draft'
        reply[issue] += 1
    return reply


def score(models):
    if not isinstance(models, list) or len(models) != 2 or {m['model'] for m in models} != {'SmolLM2-360M', 'Qwen3-4B'}:
        raise ValueError('Require one matched run from each local model')
    paired_prior = any('frozen' in row for m in models for row in m['outputs'])
    baseline = None
    scores = {}
    for model in models:
        words = [r for r in model['outputs'] if 'observation' in r]
        routes = [r for r in model['outputs'] if 'goal' in r]
        if len(words) != 12 or len(routes) != 12 or not words[0]['cold'] or any(r['cold'] for r in words[1:]):
            raise ValueError('Incomplete trial')
        paired = ([(r['language'], r['observation']) for r in words],
                  [(r['language'], r['goal'], r['target'], r['disabled']) for r in routes])
        if baseline is not None and baseline != paired:
            raise ValueError('Mismatch in evaluation scope or disabled controls')
        baseline = paired
        for r in words + routes:
            if r['language'] not in REGISTERS or type(r['elapsed']) is not int or r['elapsed'] < 0:
                raise ValueError('Malformed measurement')
            if r['timely'] != (r['elapsed'] <= (8000 if 'observation' in r else 5500)):
                raise ValueError('Invalid deadline')
        for r in words:
            drafts = [q['text'] for q in r['requests'] if q['kind'] == 'draft']
            if len(drafts) > 2 or r['disabled'] or r['text'] and (not drafts or drafts[-1].strip() != r['text']):
                raise ValueError('Unsupported draft or repair')
        for r in routes:
            if not r['timely'] and r['enabled'] != r['disabled']:
                raise ValueError('Late model result used')
        def timely(r):
            return bool(r['timely'] and r['text'] and not r.get('issue'))
        scores[model['model']] = {
            'latency_profile': latency_profile(words, model['load_ms']),
            'load_ms': model['load_ms'], 'cold_wording_ms': words[0]['elapsed'],
            'warm_automatic_wording': sum(timely(r) for r in words[1:]),
            'warm_automatic_frozen': sum(timely(r['frozen']) for r in words[1:]) if paired_prior else None,
            'wording_over_budget': sum(not r['timely'] for r in words),
            'automatic_wording': sum(timely(r) for r in words),
            'accepted_after_repair': sum(timely(r) and sum(q['kind']=='draft' for q in r['requests']) == 2 for r in words),
            'route_over_budget': sum(not r['timely'] for r in routes),
            'raw_goal': sum((r.get('proposed') or {}).get('goal') == r['goal'] for r in routes),
            'raw_language': sum((r.get('proposed') or {}).get('register') == r['language'] for r in routes),
            'validated': sum(r['enabled']['correct'] for r in routes),
            'disabled': sum(r['disabled']['correct'] for r in routes),
            'wins': sum(r['enabled']['correct'] and not r['disabled']['correct'] for r in routes),
            'losses': sum(not r['enabled']['correct'] and r['disabled']['correct'] for r in routes),
            'unrelated_correct': sum(r['goal']=='chat' and r['enabled']['correct'] for r in routes),
            'unrelated_reads': sum(r['goal']=='chat' and bool(r['enabled']['reads']) for r in routes),
            'validated_by_language': {lang: sum(r['enabled']['correct'] and r['language']==lang for r in routes)
                                      for lang in REGISTERS},
            'wording_by_language': {lang: sum(timely(r) and r['language']==lang for r in words)
                                    for lang in REGISTERS},
        }
        if paired_prior:
            scores[model['model']].update(compare_frozen(words + routes))
            scores[model['model']].update(conversation_scores(routes))
    return scores


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('log', type=Path)
    try:
        print(json.dumps(score(json.loads(parser.parse_args().log.read_text(encoding='utf-8'))), ensure_ascii=True))
    except (KeyError, TypeError, ValueError, OSError):
        raise SystemExit('Missing, invalid or unmatched workstation trial.') from None
