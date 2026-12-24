"""Local-only, shuffled review of matched synthetic outputs. Never opens user storage.

Use four independent flags: G grounded, R relevant to the request, U usable
and complete, F fluent in the requested language. A dash records no flag.
Only the conjunction counts as successful. Review a denial separately from
a tool outcome. No physical delivery or model readiness is inferred.
"""
from collections import Counter
from pathlib import Path
from random import SystemRandom
import json
from .paired_review import sample_rows, key, wording_attempts
from .dialogue_outcomes import delivered, direct
from .local_candidate import matches_header, WEIGHTS, CONTROL_DIGESTS


def conditions(run, dev):
    if not dev:
        for sample, i, _, rows, out in sample_rows(run):
            yield sample['id'], i, rows, out
        return
    for sample in run['outputs']:
        [row]=sample['dialogue']['current']
        [raw]=sample['raw']
        if (sorted(sample['order'])!=['current','direct'] or row['history']!=raw['previous']
                or raw['engine']!=run['model'] or raw['seed']!=58391 or row.get('engine') not in (None,run['model'])):
            raise ValueError('Unmatched baseline')
        if row.get('generation') and any(raw.get(k)!=row['generation'][0].get(k)
            for k in ('budget','temperature','repeat_penalty','repeat_last_n')):
            raise ValueError('Changed raw sampler')
        drafts=wording_attempts(row)
        yield sample['id'],0,{'current':row},dict(raw=raw['text'],first=next(iter(row['raw']),None),
            candidate=next(iter(drafts),None),repair=drafts[1] if len(drafts)==2 else None,
            current=row.get('published') if delivered(row) else None)


# These sets and the source digest describe the frozen panel only.
TASKS = dict.fromkeys(('trim','string','samosa','pack'),'recall')
TASKS.update(dict.fromkeys(('hall','stand','privacy','flow'),'advice'),veto='veto')


def collect(runs,dev=False,followup=False):
    review={}
    cells=[]
    identity=None
    if dev and followup:
        raise ValueError('Cannot pool development and follow-up')
    if [run['model'] for run in runs]!=(['four'] if followup else ['four','2507','phi4mini']):
        raise ValueError('Incomplete model comparison')
    for run in runs:
        tag=run['model']
        if (run.get('error') or run['weights']!=WEIGHTS[tag][3] or not matches_header(tag,run['format'])
                or run.get('frozen_sha256')!=CONTROL_DIGESTS['80aa' if followup else '1ef7544'] or not run.get('runtime_sha256')):
            raise ValueError('Unverified model or frozen handler')
        if run['source_sha256'].get('languageCases.mjs')!='2a87742b36709947112ebdc0a49adf3d90bd319052d4ccc2f7e0e4af281bdacb':
            raise ValueError('Changed case source')
        samples={s['id']:s for s in run['outputs']}
        if followup and (run['source_sha256'].get('detailCases.mjs')!='eb9c4d0092a2cce12eedac7d73793e28cf041a35cd360ad6fc3ea11cb041792b' or
                         set(samples)!={'loom','paint','craft','swap','shade','sound'}):
            raise ValueError('Changed follow-up')
        if len(samples)!=(6 if dev or followup else 9) or len(samples)!=len(run['outputs']) or (
                not dev and not followup and set(samples)!=set(TASKS)):
            raise ValueError('Missing or duplicate language case')
        group=(run['source_sha256'],run['runtime_sha256'],
               [(s['id'],s['snapshot'],s['order']) for s in run['outputs']])
        if identity is not None and group!=identity:
            raise ValueError('Unmatched snapshots')
        identity=group
        for case,i,rows,values in conditions(run,dev):
            cell=dict(model=tag,case=case,lang=rows['current']['expected'],attempts={},delivery={})
            raw=samples[case]['raw'][i]
            cell.update(raw_ms=raw['ms'],raw_incomplete=raw.get('truncated',False))
            for stage,text in values.items():
                if text:
                    k=key(case,i,text)
                    review[k]=dict(case=case,text=text,key=k)
                    cell['attempts'][stage]=k
            for stage,row in rows.items():
                given=delivered(row)
                eligible=direct(row) and row.get('returnedToCaption') and not row.get('deniedPort')
                if eligible and (not row.get('published') or row.get('captionMs') is None or row.get('chatFailure')):
                    raise ValueError('Unconfirmed caption timing or outcome')
                cell['delivery'][stage]=dict(eligible=bool(eligible),visible=given,
                    planner_timeout=bool(row['route'].get('timeout')),
                    denied=bool(row.get('deniedPort')),elapsed=row['elapsed'],failure=row.get('chatFailure'),
                    caption=row.get('captionMs') if eligible else None)
            cells.append(cell)
    return review,cells


def score(cells,marks):
    expected={k for cell in cells for k in cell['attempts'].values()}
    if expected!=set(marks) or any(not m or m!='-' and (len(set(m))!=len(m) or set(m)-set('GRUF')) for m in marks.values()):
        raise ValueError('Incomplete grades')
    results={}
    for cell in cells:
        totals=results.setdefault(cell['model'],{})
        stats=totals.setdefault(cell['lang'],Counter())
        stats['n']+=1
        def quality(stage):
            return set(marks.get(cell['attempts'].get(stage),''))==set('GRUF')
        def success(stage):
            if stage=='raw' and cell.get('raw_incomplete'):
                return False
            return quality(stage) and cell['delivery'].get(stage,{}).get('eligible',True)
        for stage in ('raw','first','candidate','repair','rewrite','current','frozen','plannerOff','off'):
            stats[stage]+=success(stage)
        final=cell['delivery']['current']
        stats['absent']+=not final['visible']
        stats['other_visible']+=final['visible'] and not final['eligible']
        stats['wrong']+=final['eligible'] and not quality('current')
        stats['lost_good']+=success('candidate') and not success('current')
        stats['recovered']+=not success('candidate') and success('current')
        stats['deadline']+=final['failure']=='deadline'
        stats['plan_deadline']+=bool(final.get('planner_timeout'))
        stats['denied']+=final['denied']
        for flag in 'GRUF':
            stats[flag]+=final['eligible'] and flag in marks.get(cell['attempts'].get('current'),'')
        if 'frozen' in cell['delivery']:
            stats[['loss','tie','gain'][1+int(success('current'))-int(success('frozen'))]]+=1
    return results


def comparison(cells,marks):
    # Keep each model, case and handler arm paired. Never impute an
    # answer, count a typed failure as dialogue or infer hardware timing.
    from statistics import median
    score(cells,marks)
    def stats(times):
        return [median(times),max(times)] if times else None

    def useful(c,arm):
        return (c['delivery'][arm]['eligible'] and
                set(marks.get(c['attempts'].get(arm),''))==set('GRUF'))

    table={}
    for model in ('four','2507','phi4mini'):
        batch=[c for c in cells if c['model']==model]
        if len(batch)!=len(TASKS) or {c['case'] for c in batch}!=set(TASKS):
            raise ValueError('Unmatched panel')
        summary=table[model]={}
        for arm in ('frozen','current','plannerOff','off'):
            rows=[c['delivery'][arm] for c in batch]
            passed=[c for c in batch if useful(c,arm)]
            summary[arm]=dict(direct=sum(r['eligible'] for r in rows),
                visible=sum(r['visible'] for r in rows),useful=[c['case'] for c in passed],
                elapsed=stats([r['elapsed'] for r in rows]),
                useful_caption=stats([c['delivery'][arm]['caption'] for c in passed]),
                failure=Counter(r['failure'] for r in rows if r['failure']),
                denied=sum(r['denied'] for r in rows))
        summary['raw_ms']=stats([c['raw_ms'] for c in batch])
        summary['raw_incomplete']=sum(c['raw_incomplete'] for c in batch)
        winner=set(summary['current']['useful'])
        for label,prior in [('handler',summary['frozen']),('engine',table['four']['current'])]:
            reference=set(prior['useful'])
            summary[label]=dict(gains=sorted(winner-reference),losses=sorted(reference-winner))
    return table


def read(dev=False,followup=False):
    panel='details83' if followup else 'baseline80' if dev else 'language80'
    base=Path('D:/AV7-build/tmp/int-engine')/('talk-decision-v3-outcome-raw58-'+panel)
    reports=[]
    for ext in (('',) if followup else ('','-2507','-phi4mini')):
        [run]=json.loads((base.with_name(base.name+ext)/'direct-results.json').read_text(encoding='utf8'))
        reports.append(run)
    review,cells=collect(reports,dev,followup)
    return base,review,cells


def prepare(dev=False,followup=False):
    directory,review,_=read(dev,followup)
    sheet=list(review.values())
    SystemRandom().shuffle(sheet)
    with (directory/('blind.json' if followup else 'multilingual.json')).open('x',encoding='utf8') as f:
        json.dump(sheet,f,ensure_ascii=False)


def replay_report(before,after):
    # A replay can locate a stage regression. It cannot add unseen wins,
    # assign a quality judgement, or establish that a speaker was heard.
    if before.get('regression_only') or after.get('regression_only') is not True or any(
            r.get('error') or r.get('model')!='four' or not matches_header('four',r.get('format')) or
            r.get('weights')!=WEIGHTS['four'][3] or not r.get('runtime_sha256') or
            r.get('frozen_sha256')!=CONTROL_DIGESTS['80aa'] for r in (before,after)):
        raise ValueError('Expected a full follow-up and a verified local replay')
    if any(before[k]!=after[k] for k in ('weights','runtime_sha256','format')):
        raise ValueError('Unmatched runtime')
    _,base=collect([before],followup=True)
    if len(base)!=len(after['outputs']):
        raise ValueError('Partial replay')
    result=[]
    for a,b in zip(before['outputs'],after['outputs'],strict=True):
        if (not a['snapshot'] or a['id']!=b['id'] or a['snapshot']!=b['snapshot'] or
                b['order']!=['current'] or set(b['dialogue'])!={'current'} or 'raw' in b):
            raise ValueError('Changed input or unexpected comparison arms')
        [previous]=a['dialogue']['current']
        [current]=b['dialogue']['current']
        if any(previous[k]!=current[k] for k in ('history','expected','injected','reloaded')):
            raise ValueError('Changed history')
        def stages(row):
            if (row.get('engine') not in (None,'four') or row.get('deniedPort') or
                    row['route'].get('delegations') or row['route'].get('engine') not in (None,'four')):
                raise ValueError('Unbound or delegated turn')
            if direct(row) and (not row.get('returnedToCaption') or row.get('captionMs') is None or
                                row.get('engine')!='four' or row.get('chatFailure')):
                raise ValueError('Unbound caption')
            events=Counter(stage['stage'] for stage in row.get('stages',[]))
            if events['repair']>1 or events['validated']>1:
                raise ValueError('Duplicate wording or repair')
            return dict(visible=delivered(row),direct=direct(row),
                        caption_ms=row.get('captionMs') if direct(row) else None,
                        elapsed_ms=row['elapsed'],repair=events['repair'],validated=events['validated'],
                        evidence=events['evidence'],writer=events['writer'],
                        deadline=row.get('chatFailure')=='deadline',plan_timeout=bool(row['route'].get('timeout')))
        result.append(dict(snapshot=a['snapshot'][:12],language=current['expected'],
                           previous=stages(previous),replay=stages(current)))
    return result


def reviewed(dev=False,followup=False):
    directory,_,cells=read(dev,followup)
    marks=json.loads((directory/('flags.json' if followup else 'independent-flags.json')).read_text('utf8'))
    return score(cells,marks)


if __name__=='__main__':
    import argparse
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('panel',choices=['baseline80','language80','details83','recheck84'])
    parser.add_argument('--prepare',action='store_true',help='Create a shuffled sheet without model identifiers')
    options=parser.parse_args()
    panel=(options.panel=='baseline80',options.panel=='details83')
    if options.panel=='recheck84':
        if options.prepare:
            parser.error('Replays are separate from blind evaluations')
        def local(label):
            folder=Path('D:/AV7-build/tmp/int-engine')/('talk-decision-v3-outcome-raw58-'+label)
            [result]=json.loads((folder/'direct-results.json').read_text('utf8'))
            return result
        print(json.dumps(replay_report(local('details83'),local('recheck84')),indent=2))
    elif options.prepare:
        prepare(*panel)
    else:
        print(json.dumps(reviewed(*panel),indent=2))
