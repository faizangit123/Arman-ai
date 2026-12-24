"""Review a completed synthetic paired trial without exporting its replies.

Run in the isolated D profile. Use --prepare once, then grade the shuffled
sheet separately. Copies of the same answer to the same question share a
grade. Mark U for a useful answer with full meaning, N for natural language,
F for a complete useful recall, E for a sound answer failing only the requested
register, H for an unsupported claim or participant,
D for reversed advice, Q for an unnecessary clarification, P for other
incomplete or unusable wording. A limitation never counts as a delivered direct answer.
"""
import argparse
import json
import random
import hashlib
from collections import Counter
from pathlib import Path

if __package__:
    from .local_candidate import WEIGHTS, matches_header, CONTROL_DIGESTS
    from .dialogue_outcomes import delivered, direct
else:
    from local_candidate import WEIGHTS, matches_header, CONTROL_DIGESTS
    from dialogue_outcomes import delivered, direct

ARMS=('current','plannerOff','frozen','off')
STAGES=('raw','first','rewrite',*ARMS)


def wording_attempts(app):
    # Script conversion can now occur before the first review. A
    # rendered first attempt must never be credited to a later repair.
    # Older traces retain only the final conversion. Leave any earlier
    # unobserved rendering unknown, never reconstruct it from delivery.
    attempts=list(app.get('raw',[]))
    if len(attempts)>2:
        raise ValueError('Too many wording attempts')
    converted=[i for i,s in enumerate(app.get('stages',[])) if s.get('stage')=='script']
    positions=[sum(s.get('stage')=='repair' for s in app['stages'][:i]) for i in converted]
    if (len(set(positions))!=len(positions) or any(p>=len(attempts) for p in positions)):
        raise ValueError('Unbound script conversion')
    if 'renderings' in app:
        rendered=app['renderings']
        if set(rendered)!={str(p) for p in positions}:
            raise ValueError('Unexpected script conversion')
        for p in positions:
            value=rendered[str(p)]
            if not isinstance(value,str) or not value:
                raise ValueError('Missing rendered candidate')
            attempts[p]=value
        if not positions or attempts[positions[-1]]!=app.get('rendered'):
            raise ValueError('Unmatched final rendering')
    elif positions:
        if not app.get('rendered'):
            raise ValueError('Unbound script conversion')
        for prior in positions[:-1]:
            attempts[prior]=None
        attempts[positions[-1]]=app['rendered']
    return attempts


def key(group,index,text):
    return hashlib.sha256(json.dumps([group,index,text]).encode()).hexdigest()[:20] if text else None


def event_trace(app):
    """Return only local source positions and outcomes. No text or prompts."""
    stages=app.get('stages',[])
    evidence=next((s for s in stages if s['stage']=='evidence'),None)
    if not evidence:
        return None
    sources=evidence.get('sources',[])
    writers=[s for s in stages if s['stage']=='writer']
    protected=[s for s in stages if s['stage']=='protectedSpans']
    if any(s.get('sources')!=sources for s in writers+protected):
        raise ValueError('Changed evidence between selection and wording')
    if len(writers)>1 or len(protected)>1 or sum(s['stage']=='repair' for s in stages)>1:
        raise ValueError('Repeated event handling')
    if protected and (not writers or stages.index(writers[0])>=stages.index(protected[0])):
        raise ValueError('Missing original event')
    decodes=[d for d in app.get('decodes',[]) if d['phase'] in ('draft','rewrite','repair')]
    attempts=[]
    for i,d in enumerate(decodes):
        fields=app.get('writerFields',[])
        meta=fields[i] if i<len(fields) else {}
        attempts.append(dict(phase=d['phase'],duration=d.get('ms'),truncated=d.get('truncated'),
                             object_supplied='object' in meta.get('keys',[]),
                             object_literal=meta.get('completeObject'),question=meta.get('question')))
    return dict(selection=evidence.get('reason'),positions=sources,selection_ms=evidence.get('atMs'),
                protected=bool(protected),attempts=attempts,
                omissions=[s['reason'] for s in stages if s['stage']=='omission'
                           and s.get('reason') in ('question','object','time')],
                caption_ms=app.get('captionMs') if direct(app) and app.get('returnedToCaption') else None)


def replay_stages(prior,after):
    """Compare identical isolated regression snapshots. Never score fluency
    or claim an audible result from a trace or a caption."""
    if any(not run.get('regression_only') or run.get('error') or
           run.get('weights')!=WEIGHTS['four'][3] or run.get('model')!='four' or
           not matches_header('four',run.get('format')) for run in (prior,after)):
        raise ValueError('Expected two closed regression runs')
    if not prior.get('runtime_sha256') or prior['runtime_sha256']!=after['runtime_sha256']:
        raise ValueError('Changed runtime')
    def indexed(run):
        rows={}
        for sample in run['outputs']:
            if sample['order']!=['current'] or set(sample['dialogue'])!={'current'}:
                raise ValueError('Unexpected comparison arm')
            for i,row in enumerate(sample['dialogue']['current']):
                key=(sample['snapshot'],i)
                if not key[0] or key in rows or row.get('deniedPort') or row.get('engine')!='four':
                    raise ValueError('Mismatched or delegated event')
                rows[key]=row
        return rows
    base=indexed(prior)
    reports=[]
    for key,new in indexed(after).items():
        old=base.get(key)
        if not old or any(old.get(k)!=new.get(k) for k in ('history','expected','injected','reloaded')):
            raise ValueError('Event is not a matched replay')
        a,b=event_trace(old),event_trace(new)
        if not a or not b or a['positions']!=b['positions']:
            raise ValueError('Different selection')
        reports.append(dict(snapshot=key[0][:12],language=new['expected'],before=a,after=b))
    if not reports:
        raise ValueError('No matching events')
    return reports


def sample_rows(result):
    if result.get('controlled_only') or not result.get('outputs'):
        raise ValueError('No matched handler outcomes')
    tag=result.get('model')
    if (tag not in WEIGHTS or result.get('error') or result.get('weights')!=WEIGHTS[tag][3]
            or not matches_header(tag,result.get('format')) or not result.get('runtime_sha256')):
        raise ValueError('Unverified serving engine')
    if 'frozen_sha256' in result:
        expected=CONTROL_DIGESTS.get(result.get('frozen'))
        if not expected or result['frozen_sha256']!=expected:
            raise ValueError('Unexpected frozen application')
    for sample in result['outputs']:
        if (set(sample['order'])!=set(ARMS)|{'direct'} or len(sample['order'])!=5 or
                set(sample['dialogue'])!=set(ARMS)):
            raise ValueError('Missing conditions')
        arms=[sample['dialogue'][a] for a in ARMS]
        for i,(raw,*cells) in enumerate(zip(sample['raw'],*arms,strict=True)):
            rows=dict(zip(ARMS,cells,strict=True))
            app=rows['current']
            if len({(r['expected'],r['injected'],r['reloaded']) for r in cells})!=1:
                raise ValueError('Unmatched input')
            if not sample['sequence'] and any(r['history']!=raw['previous'] for r in cells):
                raise ValueError('Unmatched history')
            if raw.get('engine')!=tag or raw.get('seed')!=58391:
                raise ValueError('Unmatched raw engine')
            if app.get('generation') and any(raw.get(k)!=app['generation'][0].get(k) for k in ('temperature','budget','repeat_penalty','repeat_last_n')):
                raise ValueError('Unmatched sampler')
            rewritten=app.get('rewrite')
            if rewritten:
                stages=[s.get('stage') for s in app.get('stages',[])]
                if (stages.count('rewrite')!=1 or stages.count('languageOnly')!=1 or
                        stages.index('rewrite')<stages.index('languageOnly') or
                        len(app['raw'])!=2 or app['raw'][1]!=rewritten or
                        sum(d['phase']=='rewrite' for d in app.get('decodes',[]))!=1):
                    raise ValueError('Unbound rewrite')
            output={'raw':raw['text'],'first':next(iter(app['raw']),None),
                    'rewrite':app.get('rendered',rewritten) if rewritten else None}
            if 'selectionOnly' in app:
                attempts=wording_attempts(app)
                # Keep the literal first decode for comparison. Collect
                # distinct pre-review and content-repair grades as well.
                output['candidate']=next(iter(attempts),None)
                output['repair']=attempts[1] if len(attempts)==2 and not rewritten else None
                if rewritten:
                    output['rewrite']=attempts[1]
            for arm,r in rows.items():
                if r.get('transient') and not delivered(r):
                    raise ValueError('Unverified transient caption')
                if r.get('engine') not in (None,'off',tag) or (direct(r) and
                    (not r.get('returnedToCaption') or r.get('engine')!=tag or r.get('deniedPort'))):
                    raise ValueError('Unbound app output')
                if arm in ('off','plannerOff') and r['route']['plans']:
                    raise ValueError('Unexpected planner')
                if arm=='off' and (r.get('decodes') or r.get('attempts') or r.get('registerChecks') or delivered(r)):
                    raise ValueError('Disabled inference returned text')
                output[arm]=r.get('published') if delivered(r) else None
            yield sample,i,raw,rows,output


def sheet(result):
    entries={}
    for sample,i,_,_,out in sample_rows(result):
        for text in out.values():
            if text:
                k=key(sample['id'],i,text)
                entries[k]=dict(key=k,group=sample['id'],index=i,text=text)
    shuffled=list(entries.values())
    random.SystemRandom().shuffle(shuffled)
    return shuffled


def score(result,marks):
    stages=STAGES
    if any('selectionOnly' in r for group in result.get('outputs',[]) for r in group['dialogue']['current']):
        stages=(*STAGES,'candidate','repair')
    totals={k:{} for k in stages}
    paired={k:Counter() for k in stages if k!='current'}
    transitions=Counter()
    by_language={}
    def timed(row):
        parts=Counter()
        for d in row.get('decodes',[]):
            parts[d['phase']]+=d['ms']
        return dict(planner=row['route'].get('planMs'),decode_ms=dict(parts),event=event_trace(row),
                    caption=row.get('captionMs'),saved=row.get('saveMs'))
    times={}
    seen=set()
    for group,i,raw,rows,out in sample_rows(result):
        app=rows['current']
        lang=app['expected']
        valid={}
        wrong={}
        for stage,text in out.items():
            k=key(group['id'],i,text)
            grade=marks[k] if k else ''
            if k:
                seen.add(k)
                if (not grade or set(grade)-set('UNFHDQPE') or len(grade)!=len(set(grade))
                        or ('U' in grade and ('N' not in grade or set('HDQP')&set(grade)))
                        or ('E' in grade and grade!='E')
                        or ('F' in grade and 'U' not in grade)):
                    raise ValueError('Inconsistent review')
            direct_answer=stage not in rows or direct(rows[stage])
            valid[stage]='U' in grade and direct_answer
            wrong[stage]=bool(text) and direct_answer and not valid[stage]
            for name in ('all',lang,'sequence' if group['sequence'] else 'snapshot'):
                counts=totals[stage].setdefault(name,Counter())
                counts['n']+=1
                if stage in rows and rows[stage].get('transient') and direct_answer:
                    counts['transient']+=1
                counts['absent']+=not text
                counts['limitation']+=bool(text) and not direct_answer
                counts['wrong']+=wrong[stage]
                if stage=='raw':
                    counts['truncated']+=bool(raw.get('truncated'))
                if stage=='rewrite':
                    counts['truncated']+=any(d.get('truncated') for d in app.get('decodes',[]) if d['phase']=='rewrite')
                if stage=='first':
                    counts['truncated']+=any(d.get('truncated') for d in app.get('decodes',[]) if d['phase']=='draft')
                counts['useful']+=valid[stage]
                counts['recall']+='F' in grade and direct_answer
                counts['natural']+='N' in grade
                counts['unsupported']+='H' in grade
                counts['reversed']+='D' in grade
                counts['unnecessary_question']+='Q' in grade
                if stage in rows:
                    counts['deadline']+=rows[stage].get('chatFailure')=='deadline'
                    counts['plan_timeout']+=bool(rows[stage]['route'].get('timeout'))
                    counts['closed_port']+=bool(rows[stage].get('deniedPort'))
                    counts['within_8s']+=valid[stage] and rows[stage]['elapsed']<=8000
        for other,counts in paired.items():
            if other not in valid:
                continue
            counts[['loss','tie','win'][1+int(valid['current'])-int(valid[other])]]+=1
        if not app['injected']:
            times.setdefault(lang,[]).append(dict(raw=raw['ms'],handler=app['elapsed'],**timed(app)))
            # Rejections and timeouts require different fixes. Count a
            # prevention only if a wrong, complete draft met a real check.
            veto=any(s['stage'] in ('repair','rejected') and s.get('reason')
                     for s in app.get('stages',[]))
            complete=bool(out['first']) and not any(d.get('truncated') for d in app.get('decodes',[])
                                                    if d['phase']=='draft')
            for section in [transitions,by_language.setdefault(lang,Counter())]:
                if 'candidate' in valid:
                    section['candidate_vetoed']+=valid['candidate'] and complete and veto
                    section['content_repairs']+=bool(out['repair'])
                    section['content_recovered']+=valid['repair'] and valid['current'] and out['repair']==out['current']
                    section['content_withheld']+=valid['repair'] and not valid['current']
                english=marks.get(key(group['id'],i,out['first']))=='E'
                rewritten=bool(out['rewrite'])
                # A useful draft in the wrong language is eligible for a
                # rewrite. Do not also count it as a factual error prevented.
                section['register_only']+=english
                section['register_only_withheld']+=english and not valid['current']
                section['unqualified_transfer']+=rewritten and not english
                section['same_language_rewrite']+=rewritten and marks.get(key(group['id'],i,out['rewrite']))=='E'
                section['model_fidelity_veto']+=rewritten and any(
                    s.get('stage')=='fidelity' and s.get('reason')!='same' for s in app.get('stages',[]))
                section['register_mismatch']+=bool(app.get('lang')) and app['lang']!=lang
                section['register_rewritten']+=english and rewritten
                section['register_recovered']+=english and rewritten and valid['current'] and out['rewrite']==out['current']
                section['wrong_rewrite']+=rewritten and wrong['rewrite']
                section['unnecessary_rewrite']+=rewritten and valid['first']
                section['unapproved_rewrite']+=valid['rewrite'] and not valid['current']
                section['good_raw_no_draft']+=valid['raw'] and not out['first']
                section['good_raw_bad_draft']+=valid['raw'] and wrong['first']
                section['good_draft_lost']+=valid['first'] and not valid['current']
                section['good_draft_vetoed']+=valid['first'] and complete and veto
                section['poor_draft_not_delivered']+=wrong['first'] and not english and not direct(app)
                section['poor_draft_intercepted']+=complete and wrong['first'] and not english and veto and out['current']!=out['first']
                section['useful_repair']+=wrong['first'] and not english and valid['current']
                section['wrong_delivered']+=wrong['current']
                section['new_error_vs_frozen']+=wrong['current'] and not wrong['frozen']
                section['gain_vs_frozen']+=valid['current'] and not valid['frozen']
                section['loss_vs_frozen']+=valid['frozen'] and not valid['current']
    if set(marks)!=seen:
        raise ValueError('Unmatched score sheet')
    return dict(counts=totals,versus=paired,changes=transitions,by_language=by_language,ms=times)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory',type=Path)
    parser.add_argument('--prepare',action='store_true')
    args=parser.parse_args()
    folder=args.directory.resolve()
    if folder.parent!=Path('D:/AV7-build/tmp/int-engine').resolve() or not folder.name.startswith('talk-decision-v3-outcome-raw58'):
        raise ValueError('Use a local synthetic trial on D')
    [run]=json.loads((folder/'direct-results.json').read_text())
    if args.prepare:
        data=sheet(run)
        with (folder/'blind.json').open('x',encoding='utf8') as f:
            json.dump(data,f,ensure_ascii=False)
    else:
        grades=json.loads((folder/'grades.json').read_text())
        print(json.dumps(score(run,grades)))
