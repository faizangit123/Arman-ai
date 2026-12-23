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
    # Both arms share a process. Newer sets alternate order after cold startup.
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
            if before.get('awaitingCity'):
                if before['goal'] != 'clarify' or before['reads'] or before['target'] or after['reads']:
                    raise ValueError('Read with unresolved destination')
                expected = ''
            if expected is None or later[field] != expected:
                raise ValueError('Cross-arm destination')
            if after['goal'] == 'rain' and after['target'] != later[field]:
                raise ValueError('Forecast lost its trip')
            scores[mode] += bool(before['correct'] and after['correct'] and before['target'] ==
                                 after['target'] == row['target'] and after['reads'] == ['forecast'])
    if scores['pairs'] != 2:
        raise ValueError('Incomplete paired rollout')
    return {'trip_continuity': scores}


def review_breakdown(words):
    """Count final blockers once, even when a repeated draft skipped review."""
    stages = [row.get('stages') for row in words]
    if not any(stages):
        return {}
    if not all(stages):
        raise ValueError('Incomplete stage trace')
    losses, sums = {}, {}
    duplicates = repairs = 0
    for row, trace in zip(words, stages):
        if len(trace) > 12 or trace[-1].get('stage') not in {'complete','withheld','deadline','interrupted'}:
            raise ValueError('Missing terminal wording stage')
        last, cause, retried, duplicate = 0, None, False, False
        for step in trace:
            stage, ms, reason = step['stage'], step['ms'], step.get('reason')
            if type(ms) is not int or not last <= ms <= row['elapsed'] + 1:
                raise ValueError('Invalid wording clock')
            if reason and reason not in {'time','speaker','focus','language','intent','execution','grounding','schema','meaning'}:
                raise ValueError('Unknown wording issue')
            if stage in {'draft','repair','facts','assessment'}:
                if duplicate:
                    raise ValueError('Repeated assessment of a duplicate repair')
                sums[stage] = sums.get(stage, 0) + ms - last
            if stage == 'repair':
                if retried or not cause or cause != reason:
                    raise ValueError('Unexpected repair')
                retried = True
                repairs += 1
            if stage == 'duplicate':
                if not retried or duplicate or reason != cause:
                    raise ValueError('Invalid duplicate')
                duplicate = True
                duplicates += 1
            if stage in {'assessment','facts'}:
                cause = reason
            last = ms
        if row['text'] and (duplicate or cause or trace[-1]['stage'] != 'complete'):
            raise ValueError('Rejected draft marked as accepted')
        if not row['timely'] or trace[-1]['stage'] == 'deadline':
            cause = 'deadline'
        elif row['text']:
            continue
        elif row.get('issue'):
            cause = 'runner'
        else:
            cause = cause or trace[-1]['stage']
        losses[cause] = losses.get(cause, 0) + 1
    return {'final_losses': losses, 'attempted_repairs': repairs, 'duplicate_repairs': duplicates,
            'total_stage_ms': sums}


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


def warm_pairs(words):
    """Only like-for-like resident requests. Abstentions and deadlines stay in the count."""
    pairs = {lang: dict(count=0, both=0, current_only=0, prior_only=0, neither=0)
             for lang in REGISTERS}
    for word in words:
        other = word['frozen']
        if (other['cold'] or word['language'] != other['language'] or
                word['observation'] != other['observation']):
            raise ValueError('Non-matching warm cases')
        if word['cold']:
            continue
        def accepted(item):
            return bool(item['text'] and item['timely'] and not item.get('issue'))
        row = pairs[word['language']]
        verdict = {(True,True): 'both', (True,False): 'current_only',
                   (False,True): 'prior_only', (False,False): 'neither'}
        row['count'] += 1
        row[verdict[accepted(word),accepted(other)]] += 1
    return pairs


def exposed_controls(rows):
    """An after-run speaker regression has no place in a held-out score."""
    expected = [('mixed','followup'),('hi','followup'),('mixed','clarification'),
                ('hi','workbook'),('mixed','workbook')]
    if [(r['language'], r['observation']['kind']) for r in rows] != expected:
        raise ValueError('Wrong role controls')
    status = []
    for r in rows:
        drafts = [q['text'] for q in r['requests'] if q['kind'] == 'draft']
        if (r['cold'] or r['disabled'] or type(r['elapsed']) is not int or r['elapsed'] < 0
                or r['timely'] is not (r['elapsed'] <= 8000) or len(drafts) > 2
                or r['text'] and (not drafts or drafts[-1].strip() != r['text'])):
            raise ValueError('Inconsistent control evidence')
        status.append(bool(r['text'] and r['timely'] and not r.get('issue')))
    return dict(timely_automated=status, review=review_breakdown(rows))


def score(models):
    if not isinstance(models, list) or len(models) != 2 or {m['model'] for m in models} != {'SmolLM2-360M', 'Qwen3-4B'}:
        raise ValueError('Require one matched run from each local model')
    paired_prior = any('frozen' in row for m in models for row in m['outputs'])
    baseline = controls = None
    include_controls = any('exposed_controls' in m for m in models)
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
            'wording_stages': review_breakdown(words),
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
        if include_controls:
            rows = model['exposed_controls']
            observed = [(r['language'], r['observation']) for r in rows]
            if controls is not None and observed != controls or any(key in paired[0] for key in observed):
                raise ValueError('Mismatched or leaked regression controls')
            controls = observed
            scores[model['model']]['exposed_only'] = exposed_controls(rows)
        if paired_prior:
            scores[model['model']]['warm_pairs'] = warm_pairs(words)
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
