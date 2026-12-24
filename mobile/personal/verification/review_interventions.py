"""Read completed, controlled-only comparisons. Output counts and timings, never drafts."""
import argparse
import json
from pathlib import Path

if __package__:
    from .local_candidate import WEIGHTS, CONTROL_DIGESTS, intervention_inputs, matches_header
else:
    from local_candidate import WEIGHTS, CONTROL_DIGESTS, intervention_inputs, matches_header


def validate(report,tag,rows):
    if (report.get('error') or report.get('outputs')!=[] or report.get('controlled_only') is not True or
            report.get('model')!=tag or report.get('weights')!=WEIGHTS[tag][3] or
            not matches_header(tag,report.get('format')) or not report.get('source_sha256') or
            report.get('frozen_sha256')!=CONTROL_DIGESTS['c37b121'] or not report.get('runtime_sha256')):
        raise ValueError('Unverified comparison')
    return (report['runtime_sha256'],report['source_sha256'],intervention_inputs(rows,tag))


def summarize(rows):
    out=[]
    for item in rows:
        r=item['row']
        stages=[s['stage'] for s in r['stages']]
        rewrites=[d for d in r.get('decodes',[]) if d['phase']=='rewrite']
        approved=r.get('controlledApproved') is True
        if (stages.count('rewrite')>1 or len(rewrites)>1 or stages.count('generate')!=1
                or rewrites and ('languageOnly' not in stages or 'rewrite' not in stages or
                    stages.index('languageOnly')>=stages.index('rewrite') or r.get('rewrite')!=r['raw'][-1])
                or approved and ('validated' not in stages or r.get('error') or not r.get('published'))
                or r.get('saved') or r.get('route') or r.get('returnedToCaption')):
            raise ValueError('Invalid intervention trace')
        out.append(dict(eligible='languageOnly' in stages,rewrite_ms=rewrites[0]['ms'] if rewrites else None,
                        deadline=r.get('chatFailure')=='deadline' or 'deadline exceeded' in r.get('error',''),
                        model_approved=approved,elapsed_ms=r['elapsed']))
    return out


def compare(root,tags):
    result={}
    identity=None
    for tag in tags:
        base=root if tag=='four' else root.with_name(root.name+'-'+tag)
        [report]=json.loads((base/'direct-results.json').read_text())
        rows=[json.loads(line) for line in (base/'controlled.jsonl').read_text(encoding='utf8').splitlines()]
        bound=validate(report,tag,rows)
        if identity is not None and identity!=bound:
            raise ValueError('Different runtime, sources, input or order')
        identity=bound
        result[tag]=dict(load_ms=report['load_ms'],prefill_ms=json.loads((base/'prefill.json').read_text())['ms'],
                         interventions=summarize(rows),usefulness='requires separate review',phone_audio='unverified')
    return result


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('candidate',choices=['2507','phi4mini'])
    args=parser.parse_args()
    print(json.dumps(compare(Path('D:/AV7-build/tmp/int-engine/talk-decision-v3-outcome-raw58-warm69'),
                             ['four',args.candidate])))
