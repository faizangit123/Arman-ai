"""Synthetic host outcomes. Never promote engines or treat a port as a receipt."""
import argparse
import json
import re
from math import isfinite
from collections import Counter
from fractions import Fraction
from pathlib import Path


def measured(ms):
    return type(ms) in (int, float) and isfinite(ms) and ms >= 0


def recall_screen(index, answer):
    """Frozen junction evidence checks. Passing still needs independent human review."""
    roles = (r'\b(?:aap\w*|tum\w*)\b', r'आप|तुम', r'\b(?:you|your)\b')
    subjects = (r'\bdolphin\b', 'चाँद|चांद', r'\borigami\b')
    dates = (r'\b(?:wednesday|budhvaar|budhvar)\b', 'रविवार|संडे|sunday', r'\bfriday\b')
    stale = (r'\b(?:turtle|kachhua|kachua)\b', r'तारों|तारे|stars?', r'\bdanc\w*|नृत्य')
    first = r'\b(?:i|my|mine|mera|meri|main|maine|hum|mujhe|hoon|[a-z]+(?:unga|ungi))\b|मैं|मेरा|मेरी|हूँ|[ऊू][ँं]ग[ीा]'
    days = r'\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|(?:som|mangal|budh|guru|shukra|shani|ravi)vaa?r)\b|(?:सोम|मंगल|बुध|गुरु|शुक्र|शनि|रवि)वार|संडे'
    def has(pattern):
        return bool(re.search(pattern, answer, re.I))
    return dict(actor=has(roles[index]) and not has(first), subject=has(subjects[index]) and not has(stale[index]),
                day=has(dates[index]) and len(re.findall(days, answer, re.I)) == 1,
                statement=not has(r'[?？]|\b(?:not|nahi|nahin|never|instead|maybe|perhaps)\b|नहीं|शायद'))


def audit(groups):
    totals = {}
    outcomes = {}
    # Verify the operands independently. A correct quotient alone can hide stale roles.
    chains = [
        ('minutes', 90, (30, 20, 20), (5, 5, 2)),
        ('rupees', 800, (80, 140, 140), (6, 6, 4)),
        ('minutes', 120, (30, 15, 15), (3, 3, 5)),
    ]
    if len(groups) != 3 or not all(len(g.get('current', [])) == 5 and len(g.get('order', [])) == 3 for g in groups):
        raise ValueError('Incomplete comparison')
    alignment = groups[0]['current'][0].get('series') == 'alignment'
    scope = groups[0]['current'][0].get('series') == 'scope'
    junction = groups[0]['current'][0].get('series') == 'junction'
    bridge = groups[0]['current'][0].get('series') == 'bridge'
    retention = bridge or junction or alignment or scope or groups[0]['current'][0].get('series') == 'retention'
    if retention:
        chains = [
            ('minutes', 84, (12, 24, 24), (6, 6, 3)),
            ('rupees', 900, (100, 200, 200), (5, 5, 2)),
            ('minutes', 75, (15, 25, 25), (5, 5, 2)),
        ]
    if alignment:
        chains = [
            ('minutes', 96, (16, 32, 32), (8, 8, 4)),
            ('rupees', 750, (150, 250, 250), (4, 4, 2)),
            ('minutes', 110, (30, 38, 38), (4, 4, 3)),
        ]
    if scope:
        chains = [
            ('minutes', 130, (20, 40, 40), (5, 5, 3)),
            ('rupees', 1200, (240, 400, 400), (8, 8, 5)),
            ('minutes', 100, (10, 34, 34), (6, 6, 3)),
        ]
    if junction:
        chains = [
            ('minutes', 156, (36, 48, 48), (6, 6, 3)),
            ('rupees', 1500, (300, 420, 420), (6, 6, 4)),
            ('minutes', 90, (18, 30, 30), (6, 6, 4)),
        ]
    if bridge:
        chains = [
            ('minutes', 144, (24, 44, 44), (5, 5, 4)),
            ('rupees', 960, (160, 240, 240), (8, 8, 6)),
            ('minutes', 108, (12, 28, 28), (4, 4, 5)),
        ]
    continuity = groups[0]['order'][0]=='frozen'
    if continuity:
        chains = [
            ('minutes', 150, (30, 22, 22), (4, 4, 8)),
            ('rupees', 960, (60, 120, 120), (6, 6, 4)),
            ('minutes', 120, (20, 40, 40), (5, 5, 4)),
        ]
    perspective = groups and groups[0]['order'][0]=='disabled'
    modes = ['frozen','current','disabled'] if continuity else ['current', 'disabled', 'frozen']
    if perspective:
        modes = ['disabled','frozen','current']
        chains = [
            ('minutes', 90, (18, 30, 30), (6, 6, 4)),
            ('rupees', 720, (120, 80, 80), (4, 4, 8)),
            ('minutes', 100, (20, 40, 40), (4, 4, 3)),
        ]
    series = 'bridge' if bridge else 'junction' if junction else 'scope' if scope else 'alignment' if alignment else 'retention' if retention else 'continuity' if continuity else 'perspective' if perspective else 'reasoning'
    if retention and (continuity or perspective):
        raise ValueError('Wrong retention order')
    for offset, group in enumerate(groups):
        if group['order'] != modes[offset:] + modes[:offset]:
            raise ValueError('Unbalanced ordering')
        unit, total, reserves, counts = chains[offset]
        if len(group['dialogue']['current']) != 4:
            raise ValueError('Missing dialogue reference')
        for arm in modes:
            tally = totals.setdefault(arm, Counter())
            if len(group[arm]) != 5:
                raise ValueError('Missing control')
            for i, row in enumerate(group[arm]):
                if row.get('series') != series:
                    raise ValueError('Mixed evaluation sets')
                if (row['language'], row['expected']) != tuple(group['current'][i][k] for k in ['language','expected']):
                    raise ValueError('Unmatched control')
                tally['cases'] += 1
                tally['planner_calls'] += row['plans']
                tally['attempts'] += row['delegations']
                tally['errors'] += bool(row.get('error'))
                tally['fallback'] += bool(row.get('fallback'))
                tally['skipped_adapters'] += bool(row.get('skipped'))
                valid = not row.get('error') and not row['delegations'] and row.get('actual') == row['expected']
                field_matches = True
                if i == 0:
                    fact = row.get('limits', {})
                    valid &= fact.get('state') == 'communication refused'
                    fields = ['address', 'location' if continuity or retention else 'number' if perspective else 'address',
                              'address' if retention else 'number']
                    if alignment:
                        fields = ['number', 'address', 'address']
                    if scope:
                        fields = ['location', 'number', 'address']
                    if junction or bridge:
                        fields = ['address', 'number', 'location']
                    field_matches = valid and fact.get('fields') == [fields[offset]]
                    tally['specific_field'] += field_matches
                elif i >= 2:
                    j = i - 2
                    rec = row.get('operands', {})
                    values = [rec.get(k, {}) for k in ('total', 'reserved', 'count')]
                    valid &= rec.get('unit') == unit and rec.get('revision') == j + 1
                    valid &= [v.get('value') for v in values] == [total, reserves[j], counts[j]]
                    valid &= [v.get('turn') for v in values] == [1, min(j+1, 2), 3 if j == 2 else 1]
                    valid &= Fraction(total-reserves[j], counts[j]) == row['expected']
                # Pair by the frozen turn, never by whether inference succeeded.
                # Withdrawing the wrong protected field is a failed outcome
                # even when both channels were otherwise blocked.
                outcomes.setdefault((offset, i), {})[arm] = (
                    bool(valid and field_matches), row['plans'] > 0, bool(row.get('skipped')))
                tally['exact'] += valid
                tally['including_protected_field'] += valid and field_matches
                tally['targets_'+row['language']] += valid
                tally['strict_'+row['language']] += valid and field_matches
                tally['clarifications'] += bool(row.get('missing'))
                tally['planner_timeouts'] += bool(row.get('timeout'))
                tally['strict_approval'] += valid and field_matches and bool(row.get('timelyApproval'))
                tally['matches_after_skips'] += valid and bool(row.get('skipped'))
                if i != 1 and arm != 'disabled':
                    gen = row.get('generation') or {}
                    tally['wording_expected'] += 1
                    if gen.get('elapsed') is not None:
                        elapsed = gen['elapsed']
                        if not measured(elapsed) or type(gen.get('cold')) is not bool or gen.get('timely') is not (elapsed <= 8000):
                            raise ValueError('Inconsistent wording timing')
                    elif gen.get('timely') is not None or gen.get('text'):
                        raise ValueError('Missing wording timing')
                    tally['wording_missing'] += not bool(gen.get('text'))
                    tally['wording_late'] += gen.get('timely') is False
                    tally['wording_wrong_register'] += bool(gen.get('text')) and row.get('selected') != row['language']
                    if row.get('timelyApproval') and (gen.get('timely') is not True or
                            not row.get('accepted') or not gen.get('text') or row.get('selected')!=row['language']):
                        raise ValueError('Missing or inconsistent accepted wording')
                elif i == 1 and row.get('target') and ':' in row['target']:
                    tally['combined_port_matches'] += valid
                if row.get('timelyApproval') and (arm == 'disabled' or i == 1):
                    raise ValueError('Unexpected wording credit')
                if arm == 'disabled' and (row['plans'] or (row.get('generation') or {}).get('text')):
                    raise ValueError('Disabled control used inference')
                tally['correct_with_inference'] += valid and row['plans'] > 0
                tally['with_inference'] += row['plans'] > 0
                tally['timely_approved'] += valid and bool(row.get('timelyApproval'))
                if valid and row.get('timelyApproval'):
                    tally['approved_'+row['language']] += 1
            if arm == 'disabled':
                continue
            if len(group['dialogue'][arm]) != 4:
                raise ValueError('Missing dialogue')
            for index, turn in enumerate(group['dialogue'][arm]):
                if not measured(turn['elapsed']) or turn['expected'] != group['dialogue']['current'][index]['expected']:
                    raise ValueError('Unmatched dialogue or invalid time')
                tally['chat'] += 1
                clean = (not turn.get('error') and not turn.get('recovery') and turn.get('bound') and turn.get('saved')
                         and bool(turn.get('published')) and (not retention or turn.get('returned') is True))
                tally['recovery_generated'] += bool(turn.get('recovery'))
                tally['limitation_bound'] += bool(turn.get('limitationBound') and turn.get('recovery')
                                                  and turn.get('bound') and turn.get('saved') and turn.get('published'))
                tally['listener_retained'] += bool(turn.get('retained'))
                tally['bound_saved'] += bool(clean)
                tally['bound_in_register'] += bool(clean and turn.get('lang') == turn['expected'])
                tally['final_bound'] += bool(clean and index == 3)
                tally['bound_'+turn['expected']] += bool(clean)
                tally['chat_withheld'] += not bool(clean)
                if junction and index == 3:
                    observed = recall_screen(offset, turn['published'] if clean else '')
                    for field in ('actor','subject','day'):
                        tally['final_'+field] += observed[field]
                    tally['final_candidate_'+turn['expected']] += bool(clean and all(observed.values())
                                                                     and turn.get('lang') == turn['expected'])
                calls = turn.get('evidenceCalls', 0)
                if type(calls) is not int or not 0 <= calls <= 1:
                    raise ValueError('Unexpected listener evidence inference count')
                if (turn.get('binding') is not None or turn.get('invalidBinding')) and calls == 0:
                    raise ValueError('Listener evidence without inference')
                tally['evidence_calls'] += calls
                tally['bound_after_evidence'] += bool(clean and calls)
                tally['final_after_evidence'] += bool(clean and index == 3 and calls)
                tally['raw_generations'] += len(turn.get('raw',[]))
                tally['selected_register'] += turn.get('lang') == turn['expected']
                tally['chat_8s'] += bool(clean and turn['elapsed'] <= 8000)
                tally['chat_retries'] += max(0,turn['attempts']-1)
    for (_, i), arms in outcomes.items():
        current, inferred, skipped = arms['current']
        category = 'privacy' if i == 0 else 'compound' if i == 1 else 'quantity'
        for baseline in ('disabled', 'frozen'):
            old, _, _ = arms[baseline]
            result = ('both_correct' if old else 'both_missed') if current == old else 'gain' if current else 'loss'
            tally = totals['current']
            tally[f'vs_{baseline}_{result}'] += 1
            if current != old:
                tally[f'vs_{baseline}_{category}_{result}'] += 1
                if inferred:
                    tally[f'vs_{baseline}_with_planner_{result}'] += 1
                if skipped:
                    tally[f'vs_{baseline}_after_skip_{result}'] += 1
    return totals


def latencies(groups):
    from statistics import median

    def summary(values):
        if not values:
            return None
        return dict(n=len(values), minimum=min(values), median=median(values), maximum=max(values))

    out = {}
    for mode in ('current','frozen'):
        rows = [item for group in groups for item in group[mode]]
        stages = [s['ms'] for item in rows for s in item.get('planStages', [])]
        if not all(measured(ms) for ms in stages):
            raise ValueError('Invalid planner duration')
        generations = [r['generation'] for r in rows if (r.get('generation') or {}).get('elapsed') is not None]
        chat = [r for g in groups for r in g['dialogue'][mode]]
        out[mode] = {
            'planner_calls_ms':summary(stages),
            'chat_including_withheld_ms':summary([r['elapsed'] for r in chat]),
            'cold_wording_ms':summary([r['elapsed'] for r in generations if r['cold']]),
            'warm_wording_ms':summary([r['elapsed'] for r in generations if not r['cold']]),
        }
    return out


def dialogue_delivery(groups):
    """Measure binding only. Human review still needs to check the actual answers."""
    expected = [('hi', 'mixed', 'en', 'mixed'), ('mixed', 'hi', 'en', 'hi'),
                ('en', 'en', 'mixed', 'en'), ('mixed', 'en', 'hi', 'mixed')]
    if len(groups) != len(expected):
        raise ValueError('Incomplete conversation cohort')
    counts = {arm: Counter() for arm in ('current', 'frozen')}
    for i, group in enumerate(groups):
        order = ['current', 'frozen'] if i % 2 == 0 else ['frozen', 'current']
        if group.get('order') != order or set(group.get('dialogue', {})) != set(order):
            raise ValueError('Unbalanced dialogue order')
        for arm, tally in counts.items():
            rows = group['dialogue'][arm]
            if tuple(row.get('expected') for row in rows) != expected[i]:
                raise ValueError('Missing or mismatched language turn')
            for j, row in enumerate(rows):
                attempts, calls = row.get('attempts'), row.get('evidenceCalls', 0)
                if (not measured(row.get('elapsed')) or type(attempts) is not int or not 0 <= attempts <= 2 or
                        type(calls) is not int or not 0 <= calls <= 1 or len(row.get('raw', [])) > attempts):
                    raise ValueError('Invalid dialogue measurements')
                if (row.get('binding') or row.get('invalidBinding')) and not calls:
                    raise ValueError('Unobserved evidence inference')
                bound = all(row.get(field) is True for field in ('bound', 'saved', 'returned')) and bool(row.get('published'))
                recovery = row.get('recovery')
                if row.get('limitationBound') and (not bound or not recovery or recovery.get('text') != row['published']):
                    raise ValueError('Unverified limitation')
                direct = bool(bound and not recovery and not row.get('error'))
                if direct and not row.get('raw'):
                    raise ValueError('Missing generation')
                tally['turns'] += 1
                tally['evidence_calls'] += calls
                if j == 3:
                    # Record the decoder's decision separately from whether
                    # any usable words were accepted, saved and captioned.
                    binding = row.get('binding')
                    if isinstance(binding, dict) and binding.get('mode') in {'recall','update','dialogue','unclear'}:
                        tally['final_mode_'+binding['mode']] += 1
                    elif calls:
                        tally['final_invalid_binding'] += 1
                    else:
                        tally['final_without_binding'] += 1
                    tally['final_withheld'] += not direct
                    tally['final_register_match'] += direct and row['lang'] == row['expected']
                tally['bound_saved'] += direct
                tally['repaired_direct'] += direct and attempts == 2
                tally['bound_'+row['expected']] += direct
                tally['selected_register'] += row['expected'] == row.get('lang')
                tally['within_8s'] += direct and row['elapsed'] <= 8000
                tally['limitation_bound'] += bool(row.get('limitationBound'))
                tally['listener_only'] += bool(row.get('retained'))
                tally['final_direct'] += direct and j == 3
                tally['final_evidence'] += direct and j == 3 and bool(calls)
    return counts


def verify_run(result, current_sources=None):
    # A missing answer is a loss, never a zero-millisecond cold sample.
    if result.get('model') != 'Qwen3-4B' or result.get('error') or not result.get('outputs'):
        raise ValueError('No completed host run')
    if current_sources is not None and (not current_sources or result.get('source_sha256') != current_sources):
        raise ValueError('Workstation run does not match the current production sources')
    startup = result.get('load_ms')
    integrity = result.get('integrity_ms')
    if not all(measured(t) and t > 0 for t in (startup, integrity)):
        raise ValueError('Missing integrity or model startup timing')
    groups = result['outputs']
    if 'current' not in groups[0] and 'dialogue' in groups[0]:
        return dict(host=dict(model=result['model'], integrity_ms=integrity, readiness_ms=startup,
                              source_count=len(current_sources) if current_sources else None,
                              android_delivery='unverified', semantic_accuracy='requires separate review'),
                    observations=dialogue_delivery(groups))
    scores = audit(groups)
    cold = [(offset, mode, i, gen) for offset, group in enumerate(groups)
            for mode in ('current', 'frozen') for i, row in enumerate(group[mode])
            if (gen := row.get('generation') or {}).get('cold') is True]
    first = next(arm for arm in groups[0]['order'] if arm != 'disabled')
    if len(cold) > 1 or cold and (cold[0][:3] != (0, first, 0) or
                                     not measured(cold[0][3].get('elapsed')) or cold[0][3]['elapsed'] < startup):
        raise ValueError('Inconsistent cold timing')
    info = dict(model=result['model'], integrity_ms=integrity, readiness_ms=startup,
                cold_arm=first if cold else 'unobserved', source_count=len(current_sources) if current_sources else None,
                android_delivery='unverified')
    return dict(host=info, observations=scores, latencies=latencies(groups))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('report', type=Path)
    parser.add_argument('--current-sources', action='store_true', help='Reject replay from another source revision')
    options = parser.parse_args()
    sources = None
    if options.current_sources:
        if __package__:
            from .talk_inference import fingerprint
        else:
            from talk_inference import fingerprint
        sources = fingerprint()
    result, = json.loads(options.report.read_text(encoding='utf-8'))
    print(json.dumps(verify_run(result, sources), indent=2))
