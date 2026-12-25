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


def collect(runs):
    if [r['model'] for r in runs] not in (['four'],['four','light']):
        raise ValueError('Reference required')
    cells, sheet, identity=[], {}, None
    for run in runs:
        if run.get('frozen')!='c42dc9a' or run['source_sha256'].get('directCases.mjs')!=DIRECT_CASES:
            raise ValueError('Wrong handler or fixture')
        signatures=[(s['id'],s['snapshot'],s['order']) for s in run['outputs']]
        signature=(signatures,run['source_sha256'],run['runtime_sha256'])
        if identity is not None and identity!=signature:
            raise ValueError('Unmatched trials')
        identity=signature
        if len(signatures)!=len(TASKS) or set(s[0] for s in signatures)!=set(TASKS):
            raise ValueError('Missing or duplicate inputs')
        for sample,i,raw,rows,values in sample_rows(run):
            if i or any(len(a)!=1 for a in sample['dialogue'].values()):
                raise ValueError('One scored question per fixture')
            case=sample['id']
            cell=dict(case=case,task=TASKS[case],lang=rows['current']['expected'],model=run['model'],
                      raw_ms=raw['ms'],raw_incomplete=raw['truncated'],attempts={},delivery={})
            for arm,row in rows.items():
                if (not isinstance(row.get('calls'),int) or row['calls']<len(row.get('decodes',[]))
                        or arm=='off' and row['calls']):
                    raise ValueError('Missing or inconsistent call counts')
                ok=bool(direct(row) and row.get('returnedToCaption') and not row.get('deniedPort'))
                if ok and (not row.get('captionMs') or row.get('chatFailure')):
                    raise ValueError('Unconfirmed caption')
                cell['delivery'][arm]=dict(visible=delivered(row),eligible=ok,denied=bool(row.get('deniedPort')),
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
                                              elapsed=[],firstUseful=[],other=[],silent=[],denied=[]))
            success=good(arm) and d['eligible']
            if success:
                stats['successes'].append(cell['case'])
                stats['firstUseful'].append(d['caption'])
            if not d['visible']:
                stats['silent'].append(cell['case'])
            elif not d['eligible']:
                stats['other'].append(cell['case'])
            if d['denied']:
                stats['denied'].append(cell['case'])
            stats['elapsed'].append(d['elapsed'])
            for counter in (stats['counts'],stats['languages'].setdefault(cell['lang'],Counter()),
                            stats['tasks'].setdefault(cell['task'],Counter())):
                counter.update(n=1, direct=int(d['eligible']), useful=int(success),
                               visible=int(d['visible']),calls=d['calls'],planner=d['plans'])
    for stats in totals.values():
        for k in ('elapsed','firstUseful'):
            times=stats[k]
            stats[k]=[median(times),max(times)] if times else None
    return totals


if __name__=='__main__':
    root=Path(os.environ['TEMP']).resolve()
    if root.drive.upper()!='D:':
        raise ValueError('Use the D profile')
    panel=root/'int-engine'/'talk-decision-v3-outcome-raw58-direct86'
    files=[panel,panel.with_name(panel.name+'-light')]
    cells,sheet=collect([json.loads((f/'direct-results.json').read_text('utf8'))[0] for f in files])
    flags=panel/'flags.json'
    if flags.exists():
        print(json.dumps(outcomes(cells,json.loads(flags.read_text('utf8')))))
    else:
        with (panel/'blind.json').open('x',encoding='utf8') as f:
            json.dump(sheet,f)
