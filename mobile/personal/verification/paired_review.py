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


def key(group,index,text):
    return hashlib.sha256(json.dumps([group,index,text]).encode()).hexdigest()[:20] if text else None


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
    totals={k:{} for k in STAGES}
    paired={k:Counter() for k in STAGES if k!='current'}
    transitions=Counter()
    by_language={}
    def timed(row):
        parts=Counter()
        for d in row.get('decodes',[]):
            parts[d['phase']]+=d['ms']
        return dict(planner=row['route'].get('planMs'),decode_ms=dict(parts),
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
