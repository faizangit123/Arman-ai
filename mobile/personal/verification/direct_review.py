'''Matched host-only evaluation. Read the isolated diagnostics, never device storage.'''
from collections import Counter
from pathlib import Path
from random import SystemRandom
from statistics import median
import json
import os

from .multilingual_review import score
from .dialogue_outcomes import delivered, direct
from .paired_review import sample_rows, key, wording_attempts

TASKS = {**dict.fromkeys('abc','explanation'), **dict.fromkeys('de','direction'),
         **dict.fromkeys('fgo','bounded advice'), **dict.fromkeys('hij','property'),
         **dict.fromkeys('kl','event'), **dict.fromkeys('mn','restriction')}
DIRECT_CASES='777d2811ef802e9e675f3115189fa07b1126b3d9752fc7c8682c67c1ab7c5a6c'


REASONING_CASES='dada18d45399249dcc981d2797343b23673adb7216c32dcb859bc89c5cc4fef6'
REASONING = {**dict.fromkeys('abc','explanation'), **dict.fromkeys('dfi','compound'),
             **dict.fromkeys('egh','single'), **dict.fromkeys('jk','direction'),
             **dict.fromkeys('ln','bounded advice'), **dict.fromkeys('mo','restriction')}


ARCH_CASES='9cbeda3a2f25894a638387784d4ba5f6f4953d7829102a0e3ef486786b8b1291'
ARCH_TASKS=dict(A1='compound',A2='compound',A3='compound',A4='single',A5='single',
                A6='bounded advice',A7='explanation',A8='compound')
CONTINUITY_CASES='ae799f8260635eb710409d17e4bd78782bebc260c27f7737699c5ea3b5d0e6ff'
CONTINUITY_TASKS=dict(K1='compound',K2='compound',K3='single',K4='bounded advice',K5='compound')
RESERVED_TASKS=dict(D1='compound',D2='compound',D3='single',D4='bounded advice')


VISION_CASES='c8a7c83e8210d36482adf9cf3f04ae338ea40af3eef223162f0248cebec86196'
VISION_TASKS=dict(V1='compound',V2='single',V3='bounded advice',V4='compound',V5='single',
                  V6='explanation',V7='compound',V8='single',V9='bounded advice',V10='compound')
HELD_TASKS=dict(R1='compound',R2='single',R3='compound',R4='bounded advice',R5='single')


def checked_extract(row):
    """Count a returned fact apart from fluent generated wording."""
    if not (delivered(row) and row.get('returnedToCaption') and row.get('captionMs')
            and row.get('published') and row.get('attempts')==0 and not row.get('raw')
            and row.get('receipt')=='No tool requested' and row.get('route',{}).get('target')=='dialogue'
            and not any(row.get(k) for k in ('injected','error','recovery','chatFailure','deniedPort','fact'))):
        return None
    trace=row.get('stages',[])
    keys=['evidence','writer','extract','meaning','validated']
    phases=[s for s in trace if s.get('stage') in keys]
    if [s['stage'] for s in phases]!=keys:
        return None
    evidence,writer,extract,review,_=phases
    if (evidence.get('reason')!='recall' or not evidence.get('sources')
            or writer.get('sources')!=evidence['sources'] or writer.get('reason')!=extract.get('reason')
            or review.get('reason')!='supported' or extract.get('reason') not in ('activity','time','property')):
        return None
    return extract['reason']


def collect(runs):
    reasoning=bool(runs and runs[0].get('frozen')=='47f0601')
    profiles=(['four'],['four','eight'],['four','eight','ministral']) if reasoning else (['four'],['four','light'])
    vision=bool(runs and runs[0].get('frozen')=='439df29')
    architecture=vision or bool(runs and runs[0].get('frozen')=='4e417b3')
    if architecture:
        profiles=(['four'],['four','eight','ministral'])
    if [r['model'] for r in runs] not in profiles:
        raise ValueError('Reference required')
    tasks=REASONING if reasoning else TASKS
    revision,file,pin=('47f0601','reasoningCases.mjs',REASONING_CASES) if reasoning else ('c42dc9a','directCases.mjs',DIRECT_CASES)
    cells, sheet, identity=[], {}, None
    if reasoning and len(runs[0].get('outputs',[]))==5:
        tasks=dict.fromkeys('JKLMN','compound')
        file,pin='spokenPlans.mjs','ca232cc2422604ee9675680afff1392a0931e8afbb0d3b16374990787cf27844'
    if reasoning and runs[0]['source_sha256'].get('reasoningFollowup.mjs') and len(runs[0].get('outputs',[])) in (6,8):
        tasks={**dict.fromkeys('rv','compound'), **dict.fromkeys('su','single'), **dict.fromkeys('wy','direction')}
        file,pin='reasoningFollowup.mjs','6d2fc454e380925bafc1e6e7ca72d6efed7d032d2773803a68a39236a3a732bb'
        if len(runs[0]['outputs'])==8:
            if runs[0]['source_sha256'].get('reasoningCases.mjs')!=REASONING_CASES:
                raise ValueError('Wrong regression source')
            tasks.update(b='explanation',m='restriction')
            ids={s.get('id') for s in runs[0]['outputs']}
            if ids & {'p','q','t','x'}:
                if runs[0]['source_sha256']['safetyHoldout.mjs']!='871c8d6b0b6ec7ffaaa8d155e44f79c80eb42ce06231026da343b12e1aaadc62':
                    raise ValueError('Changed safety holdout')
                tasks=dict(r='compound',u='single',y='direction',m='restriction',p='compound',q='advice',t='single',x='advice')
            if ids & {'A','B','C','D'}:
                if runs[0]['source_sha256']['fluencyHoldout.mjs']!='23b3d9f11d0cfc6ea040abed2d4dae04bc55c443e102dbdf8b8a57f49867d709':
                    raise ValueError('Changed fluency holdout')
                tasks=dict(r='compound',m='restriction',p='compound',q='advice',A='compound',B='compound',C='advice',D='advice')
    if architecture:
        revision,file,pin='4e417b3','architecture122.mjs',ARCH_CASES
        tasks=RESERVED_TASKS if len(runs[0].get('outputs',[]))==4 else ARCH_TASKS
        if runs[0]['source_sha256'].get('continuity134.mjs'):
            file,pin,tasks='continuity134.mjs',CONTINUITY_CASES,CONTINUITY_TASKS
    if vision:
        revision,file,pin='439df29','vision137.mjs',VISION_CASES
        tasks=HELD_TASKS if len(runs[0]['outputs'])==5 else VISION_TASKS
    for run in runs:
        if vision:
            if run.get('frozen_sha256')!='ab4a332f45e02c8c5848cac646e0822e8c449d8311c1079906e089ab0e0761ce':
                raise ValueError('Wrong application snapshot')
            expected={'direct','current','off','frozen','plannerOff'}
            for position in range(5):
                counts=Counter(row['order'][position] for row in run['outputs'])
                if set(counts)!=expected or set(counts.values())!={len(tasks)//5}:
                    raise ValueError('Conditions are not balanced across positions')
        if architecture and (not run.get('frozen_sha256') or run.get('load_ms',0)<=0 or run.get('integrity_ms',0)<=0):
            raise ValueError('Missing frozen control or engine measurement')
        if run.get('frozen')!=revision or run['source_sha256'].get(file)!=pin:
            raise ValueError('Wrong handler or fixture')
        if tasks is CONTINUITY_TASKS and {s['order'][0] for s in run['outputs']}!={'direct','current','frozen','off','plannerOff'}:
            raise ValueError('Unbalanced conditions')
        signatures=[(s['id'],s['snapshot'],s['order']) for s in run['outputs']]
        signature=(signatures,run['source_sha256'],run['runtime_sha256'])
        if identity is not None and identity!=signature:
            raise ValueError('Unmatched trials')
        identity=signature
        if len(signatures)!=len(tasks) or set(s[0] for s in signatures)!=set(tasks):
            raise ValueError('Missing or duplicate inputs')
        for sample,i,raw,rows,values in sample_rows(run):
            if i or any(len(a)!=1 for a in sample['dialogue'].values()):
                raise ValueError('One scored question per fixture')
            case=sample['id']
            cell=dict(case=case,task=tasks[case],lang=rows['current']['expected'],model=run['model'],
                      raw_ms=raw['ms'],raw_incomplete=raw['truncated'],attempts={},delivery={})
            for arm,row in rows.items():
                if (not isinstance(row.get('calls'),int) or row['calls']<len(row.get('decodes',[]))
                        or arm=='off' and row['calls']):
                    raise ValueError('Missing or inconsistent call counts')
                ok=bool(direct(row) and row.get('returnedToCaption') and not row.get('deniedPort'))
                if ok and (not row.get('captionMs') or row.get('chatFailure')):
                    raise ValueError('Unconfirmed caption')
                cell['delivery'][arm]=dict(visible=delivered(row),eligible=ok,extraction=checked_extract(row),denied=bool(row.get('deniedPort')),
                    elapsed=row['elapsed'],caption=row.get('captionMs') if ok else None,
                    failure=row.get('chatFailure'),calls=row['calls'],plans=row['route']['plans'],
                    planner_timeout=bool(row['route'].get('timeout')),fact=row.get('fact'))
                if arm in ('frozen','current'):
                    for j,text in enumerate(wording_attempts(row)):
                        values[f'{arm}_attempt{j}']=text
            for stage,text in values.items():
                if not text:
                    continue
                code=key(case,i,text)
                sheet[code]=dict(group=case,key=code,text=text)
                cell['attempts'][stage]=code
            cells.append(cell)
    blind=list(sheet.values())
    SystemRandom().shuffle(blind)
    return cells,blind


def outcomes(cells,marks):
    score(cells,marks)  # validate every flag and key
    totals={}
    for cell in cells:
        def good(k):
            return set(marks.get(cell['attempts'].get(k),''))==set('GRUF')
        for arm,d in cell['delivery'].items():
            tag=cell['model']+'/'+arm
            stats=totals.setdefault(tag,dict(counts=Counter(),languages={},tasks={},successes=[],
                                              elapsed=[],firstUseful=[],extracts=[],other=[],silent=[],denied=[]))
            success=good(arm) and d['eligible']
            if success:
                stats['successes'].append(cell['case'])
                stats['firstUseful'].append(d['caption'])
            if not d['visible']:
                stats['silent'].append(cell['case'])
            elif d.get('extraction'):
                stats['extracts'].append(dict(case=cell['case'],detail=d['extraction'],useful=good(arm)))
            elif not d['eligible']:
                stats['other'].append(cell['case'])
            if d['denied']:
                stats['denied'].append(cell['case'])
            stats['elapsed'].append(d['elapsed'])
            for counter in (stats['counts'],stats['languages'].setdefault(cell['lang'],Counter()),
                            stats['tasks'].setdefault(cell['task'],Counter())):
                counter.update(n=1, direct=int(d['eligible']), useful=int(success),
                               extracted=int(bool(d.get('extraction'))),
                               visible=int(d['visible']),calls=d['calls'],planner=d['plans'])
    for stats in totals.values():
        for k in ('elapsed','firstUseful'):
            times=stats[k]
            stats[k]=[median(times),max(times)] if times else None
    return totals


def quality(cells,marks):
    """Summarize only complete, blind-scored panels. Keep word-level
    retrieval out of full conversation and captions out of audio."""
    stats=outcomes(cells,marks)
    reports={}
    for model in dict.fromkeys(row['model'] for row in cells):
        batch=[row for row in cells if row['model']==model]
        final=stats[model+'/current']
        success=set(final['successes'])
        comparisons={}
        for reference in (model+'/frozen',model+'/plannerOff','four/current'):
            other=set(stats[reference]['successes'])
            comparisons[reference]=dict(win=sorted(success-other),loss=sorted(other-success),
                                        tie=len(batch)-len(success^other))
        def group(rows):
            return dict(cases=len(rows),language=score(rows,{
                k:marks[k] for row in rows for k in row['attempts'].values()
            }).get(model,{}))
        errors=Counter()
        for row in batch:
            observed=row['delivery']['current']
            if observed['failure']:
                errors[observed['failure']]+=1
            if observed['denied']:
                errors['blocked port']+=1
            if observed['planner_timeout']:
                errors['planner timeout']+=1
        # The short follow-ups deliberately reused some failure cases.
        # Never turn a rerun or exposed input into an unseen gain.
        keys=frozenset(c['case'] for c in batch)
        known={frozenset('rsuvwybm'):keys,
               frozenset('ruympqtx'):frozenset('ruym'),
               frozenset('rmpqABCD'):frozenset('rmpq')}.get(keys,frozenset())
        populations={}
        for label,subset in (('new',keys-known),('regression',keys&known)):
            if not subset:
                continue
            examples=[r for r in batch if r['case'] in subset]
            previous=set(stats[model+'/frozen']['successes'])&subset
            accepted=success&subset
            populations[label]=dict(
                n=len(subset),frozen=sorted(previous),current=sorted(accepted),
                gains=sorted(accepted-previous),losses=sorted(previous-accepted),
                unchanged=len(subset)-len(previous^accepted),
                calls={arm:sum(r['delivery'][arm]['calls'] for r in examples)
                       for arm in ('frozen','current','plannerOff','off')},
                elapsed_ms={arm:median(r['delivery'][arm]['elapsed'] for r in examples)
                            for arm in ('frozen','current')},
                single=group([r for r in examples if r['task']=='single']),
                conversation=group([r for r in examples if r['task']!='single']))
        reports[model]=dict(
            populations=populations,
            comparisons=comparisons, errors=errors, raw_ms=median(r['raw_ms'] for r in batch),
            raw_incomplete=sum(r['raw_incomplete'] for r in batch),
            single=group([r for r in batch if r['task']=='single']),
            conversation=group([r for r in batch if r['task']!='single']))
    return dict(arms=stats,detail=reports)


if __name__=='__main__':
    root=Path(os.environ['TEMP']).resolve()
    if root.drive.upper()!='D:':
        raise ValueError('Use the D profile')
    import argparse
    options=argparse.ArgumentParser()
    options.add_argument('--reasoning',action='store_true')
    options.add_argument('--followup',action='store_true')
    options.add_argument('--safety-regression',action='store_true')
    options.add_argument('--safety-followup',action='store_true')
    options.add_argument('--fluency',action='store_true')
    options.add_argument('--spoken-plans',action='store_true')
    options.add_argument('--arch',choices=['arch122','hold123','continuity134','vision137','hold138'])
    args=options.parse_args()
    reasoning=args.spoken_plans or args.fluency or args.reasoning or args.followup or args.safety_regression or args.safety_followup
    suffix='spoken106' if args.spoken_plans else 'voice105' if args.fluency else 'guard104' if args.safety_followup else 'guard103' if args.safety_regression else 'answer98' if args.followup else 'reason93' if reasoning else 'direct86'
    panel=root/'int-engine'/('talk-decision-v3-outcome-raw58-'+suffix)
    files=[panel] if args.spoken_plans or args.fluency or args.followup or args.safety_regression or args.safety_followup else [panel]+[panel.with_name(panel.name+'-'+tag)
                   for tag in (('eight','ministral-native') if reasoning else ('light',))]
    if args.arch:
        if reasoning:
            options.error('Select one panel')
        panel=root/'int-engine'/('talk-decision-v3-outcome-raw58-'+args.arch)
        files=[panel] if args.arch!='arch122' else [panel]+[panel.with_name(panel.name+tag)
                 for tag in ('-eight','-ministral-native-alternating')]
    cells,sheet=collect([json.loads((f/'direct-results.json').read_text('utf8'))[0] for f in files])
    panels={'arch122':ARCH_TASKS,'hold123':RESERVED_TASKS,'continuity134':CONTINUITY_TASKS,'vision137':VISION_TASKS,'hold138':HELD_TASKS}
    if args.arch and any(cell['case'] not in panels[args.arch] for cell in cells):
        raise ValueError('Confirmation and development panels cannot be pooled')
    flags=panel/'flags.json'
    if flags.exists():
        print(json.dumps((quality if reasoning else outcomes)(cells,json.loads(flags.read_text('utf8')))))
    else:
        with (panel/'blind.json').open('x',encoding='utf8') as f:
            json.dump(sheet,f)
