"""Count actual synthetic handler outcomes without exporting any words."""
import json
from pathlib import Path
from collections import Counter

CONDITIONS = ('current', 'plannerOff', 'frozen', 'off')


def delivered(turn):
    if turn.get('returned') is not True or turn.get('bound') is not True:
        return False
    if 'transient' not in turn:
        return turn.get('saved') is True
    route=turn.get('route',{})
    return (turn['transient'] is True and turn.get('returnedToCaption') is True
            and not turn.get('saved') and 'saveMs' not in turn and not turn.get('recovery')
            and not turn.get('error') and route.get('roles') is True and route.get('plans')==1
            and route.get('target')=='dialogue' and route.get('delegations')==0
            and turn.get('receipt')=='No tool requested' and bool(turn.get('attempts')))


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
    identity='four'
    if result.get('model') != 'Qwen3-4B':
        if __package__:
            from .local_candidate import WEIGHTS, matches_header
        else:
            from local_candidate import WEIGHTS, matches_header
        identity=result.get('model')
        if (identity not in WEIGHTS or result.get('weights')!=WEIGHTS[identity][3]
                or not matches_header(identity,result.get('format'))):
            raise ValueError('Unknown candidate identity')
    if result.get('error') or not sources or result.get('source_sha256') != sources:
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
                if (direct(row) and (row.get('engine') != identity or not row.get('returnedToCaption'))
                        or row.get('injected') and (not row.get('injectionObserved') or direct(row))):
                    raise ValueError('Unverified delivery or missed outage')
                if identity!='four' and row['route'].get('proposals') and row['route'].get('engine')!=identity:
                    raise ValueError('Unverified planner identity')
                if mode in ('plannerOff', 'off') and row['route']['plans']:
                    raise ValueError('Unexpected planning inference')
    first = sessions[0]['order'][0]
    report['workstation'] = dict(first_arm=first, first_handler_ms=sessions[0]['dialogue'][first][0]['elapsed'],
                                  integrity_ms=result['integrity_ms'], load_ms=result['load_ms'],
                                  android_audio='unverified', real_tools='unverified')
    return report


def stage_report(sessions):
    """Record where a handler stopped, without treating the stop as a diagnosis."""
    result = {}
    for arm in CONDITIONS:
        stops, calls, times = Counter(), Counter(), {}
        for i, sample in enumerate(sessions):
            for j, row in enumerate(sample['dialogue'][arm]):
                stages = [step['stage'] for step in row.get('stages', [])]
                if row.get('injected'):
                    stop = 'injected'
                elif direct(row):
                    stop = 'direct'
                elif arm == 'off':
                    stop = 'disabled'
                elif 'validated' in stages:
                    stop = 'delivery'
                elif row.get('observation') == 'clarification':
                    stop = 'clarification'
                elif 'rejected' in stages or 'repair' in stages:
                    stop = 'validation_or_repair'
                elif 'generate' in stages:
                    stop = 'generation'
                elif 'suggestion' in stages:
                    stop = 'suggestion'
                elif 'evidence' in stages or row.get('evidenceCalls'):
                    stop = 'evidence'
                elif 'unavailable' in stages:
                    stop = 'engine'
                else:
                    stop = 'routing_or_other'
                stops[stop] += 1
                cause=row.get('chatFailure')
                if cause:
                    if cause not in {'deadline','interruption','execution','unavailable','verification','ambiguous','other'} or direct(row):
                        raise ValueError('Inconsistent original failure')
                    if not row.get('injected'):
                        calls['failure_'+cause]+=1
                        calls['recovered_'+cause]+=delivered(row) and bool(row.get('recovery'))
                if any(x.get('timeout') or x.get('accepted') is False and x.get('ms',0)>=x.get('budget',5500)
                       for x in row['route'].get('planStages',[])):
                    calls['plan_deadline']+=1
                evidence = [s for s in row.get('stages', []) if s.get('stage') == 'evidence'
                            and s.get('reason') == 'recall' and s.get('sources')]
                purpose = row['route'].get('roles')
                if isinstance(purpose, dict) and purpose.get('purpose'):
                    calls['proposed_purpose'] += 1
                    calls['purpose_to_writer'] += any(s.get('stage') == 'ready' and
                        s.get('reason') == purpose['purpose'] for s in row.get('stages', []))
                calls['restored_direct'] += bool(row.get('reloaded')) and direct(row)
                calls['restored_bound_recall'] += bool(row.get('reloaded') and evidence) and direct(row)
                calls['checked_direct'] += bool(row.get('verdicts') and row['verdicts'][-1]=='supported') and direct(row)
                # A planner's source id is a proposal, never proof of recall.
                proposal = next((p for p in reversed(row['route'].get('proposals',[]))
                                 if isinstance(p,dict) and 'witness' in p), None)
                if proposal:
                    calls['source_decisions'] += 1
                    if proposal.get('goal')=='stored_fact':
                        calls['source_proposed'] += 1
                        calls['source_missing'] += not proposal.get('witness')
                        calls['source_reached_binding'] += bool(evidence)
                        calls['source_reached_delivery'] += bool(evidence) and direct(row)
                calls['goal_decodes'] += row.get('intentCalls',0)
                calls['goal_grounded_in_prompt'] += any(step.get('stage')=='goalResult' and
                    step.get('reason')=='resolved' for step in row.get('stages',[]))
                calls['language_rejected'] += sum(step.get('stage')=='meaning' and
                    step.get('reason')=='register' for step in row.get('stages',[]))
                calls['suggestion'] += stages.count('suggestion')
                calls['meaning'] += row.get('checks', 0)
                calls['post_repair_delivery'] += 'repair' in stages and direct(row)
                calls['withheld_after_repair'] += 'repair' in stages and not delivered(row)
                if not row.get('injected') and (i or j or arm != sample['order'][0]):
                    times.setdefault(row['expected'], []).append(row['elapsed'])
        if arm=='off' and any(calls[k] for k in ('suggestion','meaning','goal_decodes','source_decisions','goal_grounded_in_prompt')):
            raise ValueError('Unexpected secondary inference')
        result[arm] = dict(stops=stops, calls=calls, warm_handler_ms={k:sorted(v) for k,v in times.items()})
    return result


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
    languages = {arm:{} for arm in CONDITIONS if arm!='current'}
    for i, session in enumerate(sessions):
        for j, turn in enumerate(session['dialogue']['current']):
            current = grades['current'][i][j] in 'UFC'
            for key, report in languages.items():
                prior = grades[key][i][j] in 'UFC'
                totals = report.setdefault(turn['expected'], Counter())
                totals[['loss','tie','win'][1+int(current)-int(prior)]] += 1
    return {'manual': counts, 'useful_current_vs': pairs, 'language_current_vs': languages}


def listener_review(sessions, grades, dimensions):
    """Score audible-style wording from synthetic captions. Never infer fluency from delivery.

    A delivered answer is annotated with any subset of M (full requested
    meaning), N (natural speech in register), V (correct speaker/viewpoint),
    H (unsupported claim), A (practical advice), Q (unneeded clarification).
    Use 0 for no positive attributes and - only for undelivered turns.
    """
    reviewed_pairs(sessions, grades)
    if set(dimensions) != set(CONDITIONS):
        raise ValueError('Incomplete conditions')
    result = {}
    for arm in CONDITIONS:
        if len(dimensions[arm]) != len(sessions):
            raise ValueError('Missing session')
        totals = {}
        for sample, marks, cells in zip(sessions, grades[arm], dimensions[arm], strict=True):
            for turn, mark, tags in zip(sample['dialogue'][arm], marks, cells.split(), strict=True):
                if tags not in ('-', '0') and (set(tags) - set('MNVHAQ') or len(set(tags)) != len(tags)):
                    raise ValueError('Bad dimension')
                if (tags == '-') != (mark == '-'):
                    raise ValueError('Missing response')
                if mark in 'UF' and (not set('MNV') <= set(tags) or set(tags) & set('HQ')):
                    raise ValueError('Unsupported success')
                if 'M' in tags and ('H' in tags or mark == 'X'):
                    raise ValueError('Contradictory meaning')
                for key in ('all', turn['expected']):
                    total = totals.setdefault(key, Counter())
                    total['attempted'] += 1
                    total['withheld'] += mark == '-'
                    total['direct'] += direct(turn)
                    total['recovery'] += delivered(turn) and not direct(turn)
                    total['useful'] += mark in 'UF'
                    total['useful_in_8s'] += mark in 'UF' and turn['elapsed']<=8000
                    total['useful_after_repair'] += mark in 'UF' and any(
                        s.get('stage')=='repair' for s in turn.get('stages', []))
                    total['withheld_after_draft'] += mark == '-' and bool(turn.get('raw'))
                    total['meaning_check_miss'] += direct(turn) and mark in 'XP' and bool(
                        turn.get('verdicts') and turn['verdicts'][-1]=='supported')
                    total['complete_recall'] += mark == 'F'
                    total['complete_with_source'] += mark == 'F' and any(
                        s.get('stage')=='evidence' and s.get('reason')=='recall' and s.get('sources')
                        for s in turn.get('stages', []))
                    total['unsupported_after_check'] += 'H' in tags and bool(
                        turn.get('verdicts') and turn['verdicts'][-1]=='supported')
                    total['useful_advice'] += mark == 'U' and 'A' in tags
                    for tag, name in zip('MNVHAQ', ('meaning','natural','perspective','unsupported',
                                                     'practical','unnecessary_question'), strict=True):
                        total[name] += tag in tags
        result[arm] = totals
    return result


if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('report', type=Path)
    parser.add_argument('--grades', type=Path, help='Local manual marks keyed by condition, with no transcripts')
    parser.add_argument('--current-sources', action='store_true', help='Check the actual Qwen3 workstation revision and delivery bindings')
    parser.add_argument('--dimensions', type=Path, help='Local per-turn manual listener review, requires grades')
    args = parser.parse_args()
    if args.dimensions and not args.grades:
        parser.error('Listener dimensions require matching grades')
    [result] = json.loads(args.report.read_text(encoding='utf-8'))
    if result.get('error'):
        raise SystemExit('Unmatched model run')
    if args.current_sources:
        from talk_inference import fingerprint
        report = measured_run(result, fingerprint())
    else:
        report = summarize(result['outputs'])
    report['stages'] = stage_report(result['outputs'])
    if args.grades:
        report.update(reviewed_pairs(result['outputs'], json.loads(args.grades.read_text(encoding='utf-8'))))
        if args.dimensions:
            report['listener'] = listener_review(result['outputs'], json.loads(args.grades.read_text(encoding='utf-8')),
                                                 json.loads(args.dimensions.read_text(encoding='utf-8')))
    print(json.dumps(report, indent=2))
