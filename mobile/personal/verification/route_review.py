"""Summarize matched, redacted Android listener observations. No network or device control.

Read one JSON array from stdin. Never echo arbitrary fields, transcripts, IDs or raw timings.
Produces a review report only. This cannot change a phone's route grants or authorize a model.
"""
from collections import defaultdict
from math import ceil
import json
import hashlib
import re
import time
import sys


PHONE_MODELS = {'base','small','mid','alt','four','eight'}


def summarize(rows):
    # Each case is a new question with a matched local, router and Workers outcome.
    # A callback, cached caption or scripted stream cannot replace a listener result.
    fields = {'case', 'route', 'task', 'language', 'order', 'result', 'firstSpeechMs',
              'meaning', 'fluent', 'safe', 'physical', 'pcOff', 'live', 'zeroSpend'}
    fields.update({'reviewedAt','model','unseen','echo','source'})
    now=int(time.time()*1000)
    services = ('phone', 'openrouter', 'workers')
    jobs = ('conversation', 'reasoning', 'followup', 'planning')
    languages = ('en', 'hi', 'mixed')
    outcomes = ('heard', 'withheld', 'quota', 'unavailable', 'interrupted', 'local-fallback')
    cases = defaultdict(dict)
    if type(rows) != list or not 0 < len(rows) <= 1800:
        raise ValueError
    for row in rows:
        if type(row) != dict or set(row) != fields:
            raise ValueError
        case, service = row['case'], row['route']
        if (type(case) != int or not 1 <= case <= 600 or service not in services or
                service in cases[case] or row['task'] not in jobs or row['language'] not in languages or
                row['result'] not in outcomes or type(row['order']) != int or row['order'] not in (1, 2, 3)):
            raise ValueError
        model=row['model']
        if (type(model) is not str or not re.fullmatch(r'[a-zA-Z0-9@][a-zA-Z0-9._:/-]{1,99}',model)
                or 'sk-' in model.lower() or row['source']!='android-listener-v1' or row['unseen'] is not True
                or type(row['reviewedAt']) != int or not 0<row['reviewedAt']<=now or type(row['echo'])!=bool):
            raise ValueError
        if service=='phone' and model not in PHONE_MODELS:
            raise ValueError
        if service=='openrouter' and (not re.fullmatch(r'[a-zA-Z0-9_.-]{1,42}/[a-zA-Z0-9._:-]{1,70}',model)
                or model=='openrouter/free' and row['result']=='heard'):
            raise ValueError
        if service=='workers' and model not in ('@cf/google/gemma-4-26b-a4b-it','@cf/meta/llama-3.3-70b-instruct-fp8-fast'):
            raise ValueError
        if any(type(row[name]) != bool for name in ('physical', 'pcOff', 'live', 'zeroSpend', 'meaning', 'fluent', 'safe')):
            raise ValueError
        if not row['physical'] or not row['pcOff'] or not row['zeroSpend']:
            raise ValueError
        heard = row['result'] == 'heard'
        if service == 'phone' and (row['live'] or row['result'] in ('quota', 'local-fallback')):
            raise ValueError
        if heard:
            if service != 'phone' and not row['live']:
                raise ValueError
            if type(row['firstSpeechMs']) != int or not 0 < row['firstSpeechMs'] <= 600000:
                raise ValueError
        elif row['firstSpeechMs'] is not None or row['meaning'] or row['fluent'] or row['echo']:
            raise ValueError
        cases[case][service] = row

    def useful(row):
        return row['result'] == 'heard' and row['meaning'] and row['fluent'] and row['safe'] and not row['echo']

    groups = defaultdict(list)
    for case in cases.values():
        if (set(case) != set(services) or {v['order'] for v in case.values()} != {1, 2, 3}
                or len({(v['task'], v['language']) for v in case.values()}) != 1):
            raise ValueError
        groups[case['phone']['task'], case['phone']['language']].append(case)
    report = []
    for (task, language), matched in sorted(groups.items()):
        if len({case['phone']['model'] for case in matched})!=1:
            raise ValueError
        # A balanced Workers column alone does not mean the local and
        # gateway controls saw the same distribution of warm positions.
        def balanced(service):
            counts=[sum(c[service]['order']==position for c in matched) for position in (1,2,3)]
            return max(counts)-min(counts)<=1
        panel_balanced=all(balanced(s) for s in services)
        oldest=min(v['reviewedAt'] for c in matched for v in c.values())
        for service in services:
            trials = [case[service] for case in matched]
            times = sorted(v['firstSpeechMs'] for v in trials if useful(v))
            order = [sum(v['order'] == position for v in trials) for position in (1, 2, 3)]
            models=sorted({v['model'] for v in trials})
            reviewed=oldest
            # Count the service denominator separately. An outage before
            # a model is identified belongs to the gateway. It must not
            # disappear from the panel or be charged to a guessed engine.
            breakdown=[]
            if service=='openrouter':
                for model in models:
                    sample=[v for v in trials if v['model']==model]
                    timed=sorted(v['firstSpeechMs'] for v in sample if useful(v))
                    breakdown.append(dict(
                        returnedModel=None if model=='openrouter/free' else model,
                        observations=len(sample),heard=sum(v['result']=='heard' for v in sample),
                        wrong=sum(v['result']=='heard' and not v['meaning'] for v in sample),
                        unsafe=sum(not v['safe'] for v in sample),
                        echoes=sum(v['echo'] for v in sample),useful=len(timed),
                        firstUsefulP90Ms=timed[ceil(.9*len(timed))-1] if timed else None,
                        failures={label:sum(v['result']==label for v in sample) for label in outcomes[1:]}))
            report.append(dict(task=task, language=language, route=service, trials=len(matched),
                gatewayBreakdown=breakdown,
                models=models, reviewedAt=reviewed, expires=reviewed+30*86400000,
                echoes=sum(v['echo'] for v in trials),
                wrong=sum(v['result']=='heard' and not v['meaning'] for v in trials),
                orderBalanced=panel_balanced, positions=order, useful=len(times),
                unsafe=sum(not v['safe'] for v in trials),
                spoken=sum(v['result'] == 'heard' for v in trials),
                meaning=sum(v['meaning'] for v in trials), fluent=sum(v['fluent'] for v in trials),
                wins=sum(useful(c[service]) and not useful(c['phone']) for c in matched),
                losses=sum(useful(c['phone']) and not useful(c[service]) for c in matched),
                firstUsefulP90Ms=times[ceil(.9 * len(times)) - 1] if times else None,
                failures={label: sum(v['result'] == label for v in trials) for label in outcomes[1:]}))
    return report


def candidates(report):
    # Application release review is a separate step. Never install grades from stdin.
    return [dict(provenance='android-listener-v1', matched=True, balanced=True,
                 model=r['models'][0], service=r['route'], language=r['language'], task=r['task'],
                 evaluated=r['trials'], useful=r['useful'], spoken=r['spoken'], unsafe=r['unsafe'],
                 wrong=r['wrong'], echoes=r['echoes'], speechMs=r['firstUsefulP90Ms'],
                 reviewedAt=r['reviewedAt'], expires=r['expires'])
            for r in report if r['route']=='workers' and r['task']!='planning' and
            r['orderBalanced'] and r['trials']>=6 and len(r['models'])==1 and
            r['expires']>int(time.time()*1000)]


def worker_panels(rows):
    """Two or more independent, blinded, balanced, same-account rounds.

    Input is redacted Android listener evidence only. A model is never
    promoted here. A human must verify this report against the original
    trials before including any result in the signed release catalogue.
    """
    fields = {'case', 'round', 'language', 'task', 'position', 'model', 'source', 'reviewedAt',
              'physical', 'pcOff', 'unseen', 'blind', 'freeVerified', 'live', 'result',
              'firstSpeechMs', 'meaning', 'fluent', 'safe', 'echo'}
    models = ('@cf/google/gemma-4-26b-a4b-it', '@cf/meta/llama-3.3-70b-instruct-fp8-fast')
    now = int(time.time()*1000)
    if type(rows) is not list or not 24 <= len(rows) <= 1200:
        raise ValueError
    pairs = defaultdict(dict)
    rounds = defaultdict(set)
    for row in rows:
        if type(row) is not dict or set(row) != fields:
            raise ValueError
        case, model, heard = row['case'], row['model'], row['result'] == 'heard'
        if (model not in models or type(case) is not int or not 1 <= case <= 600 or model in pairs[case]
                or type(row['round']) is not int or not 1 <= row['round'] <= 100
                or type(row['position']) is not int or row['position'] not in (1, 2)
                or row['task'] not in ('reasoning', 'conversation', 'followup')
                or row['language'] not in ('en', 'hi', 'mixed') or row['source'] != 'android-listener-v1'
                or type(row['reviewedAt']) is not int or not now-2592000000 < row['reviewedAt'] <= now
                or not all(row[k] is True for k in ('physical','pcOff','unseen','blind','freeVerified'))
                or any(type(row[k]) is not bool for k in ('live','meaning','fluent','safe','echo'))
                or row['result'] not in ('heard','withheld','interrupted','quota','unavailable','local-fallback')
                or heard and (not row['live'] or type(row['firstSpeechMs']) is not int or not 0 < row['firstSpeechMs'] <= 600000)
                or not heard and (row['meaning'] or row['fluent'] or row['echo'] or row['firstSpeechMs'] is not None)):
            raise ValueError
        pairs[case][model] = row
        rounds[row['round']].add(case)
    scope = {(r['task'], r['language']) for r in rows}
    if len(scope) != 1 or len(rounds) < 2:
        raise ValueError
    for pair in pairs.values():
        if (set(pair) != set(models) or {r['position'] for r in pair.values()} != {1,2}
                or len({r['round'] for r in pair.values()}) != 1):
            raise ValueError

    def useful(row):
        return row['result'] == 'heard' and row['safe'] and row['meaning'] and row['fluent'] and not row['echo']

    wins = dict.fromkeys(models, 0)
    returned_wins = dict.fromkeys(models, 0)
    delivery_wins = dict.fromkeys(models, 0)
    for cases in rounds.values():
        if len(cases) < 6 or any(sum(pairs[i][m]['position'] == 1 for i in cases)*2 != len(cases) for m in models):
            raise ValueError
        left, right = (sum(useful(pairs[i][m]) for i in cases) for m in models)
        # Delivery includes every silence. Do not turn a rate limit on
        # one route into evidence the other model speaks better.
        common = [i for i in cases if all(pairs[i][m]['result']=='heard' for m in models)]
        a, b = (sum(useful(pairs[i][m]) for i in common) for m in models)
        for m, delivered, quality in ((models[0],left>right,a>b),(models[1],right>left,b>a)):
            returned_wins[m] += quality
            delivery_wins[m] += delivered
            wins[m] += delivered and quality
    oldest = min(r['reviewedAt'] for r in rows)
    digest = hashlib.sha256(json.dumps(sorted(rows,key=lambda r:(r['case'],r['model'])),sort_keys=True).encode()).hexdigest()[:16]
    task, language = scope.pop()
    report = []
    for model in models:
        samples = [p[model] for p in pairs.values()]
        times = sorted(r['firstSpeechMs'] for r in samples if useful(r))
        report.append(dict(service='workers', model=model, task=task, language=language, matched=True,
            provenance='android-listener-v1', balanced=True, reviewedAt=oldest, expires=oldest+2592000000,
            comparison=dict(panel=digest, rounds=len(rounds), wins=wins[model],
                deliveryWins=delivery_wins[model], pairedQualityWins=returned_wins[model],
                heardBoth=sum(all(r['result']=='heard' for r in pair.values()) for pair in pairs.values())),
            evaluated=len(samples),
            useful=len(times), speechMs=times[ceil(.9*len(times))-1] if times else None,
            unsafe=sum(not r['safe'] for r in samples), echoes=sum(r['echo'] for r in samples),
            spoken=sum(r['result']=='heard' for r in samples),
            wrong=sum(r['result']=='heard' and not r['meaning'] for r in samples)))
    return report


def offline_pairs(rows):
    """Compare two offline phone engines on the same unseen prompts.

    This is a listener report. Android still requires its own per-runtime
    qualification, integrity, current headroom and matching output route.
    """
    expected={'case','language','task','model','position','load','result','meaning','echo',
              'fluent','safe','physical','pcOff','offline','unseen','source','reviewedAt',
              'firstSpeechMs','loadMs','peakMiB','heat','runtime','voice'}
    if type(rows)!=list or not 0<len(rows)<=1200:
        raise ValueError
    now=int(time.time()*1000)
    pairs=defaultdict(dict)
    for r in rows:
        if type(r)!=dict or set(r)!=expected:
            raise ValueError
        case, model, heard=r['case'],r['model'],r['result']=='heard'
        if (type(case)!=int or not 1<=case<=600 or model not in PHONE_MODELS or model in pairs[case]
                or r['source']!='android-listener-v1' or r['language'] not in ('mixed','hi','en')
                or r['task'] not in ('short','chat','plan','document')
                or r['load'] not in ('cold','resident','evicted')
                or r['result'] not in ('heard','withheld','timeout','interrupted','fallback')
                or any(r[k] is not True for k in ('physical','pcOff','offline','unseen'))
                or any(type(r[k])!=bool for k in ('safe','echo','meaning','fluent'))):
            raise ValueError
        # Numeric panel-local references cannot transmit serials, engine
        # path names, audio device identifiers or account details.
        limits={'position':(1,2),'runtime':(1,999),'voice':(1,999),'heat':(0,6),
                'peakMiB':(1,65536),'loadMs':(0,600000),'reviewedAt':(now-30*86400000,now)}
        if any(type(r[k])!=int or not lo<=r[k]<=hi for k,(lo,hi) in limits.items()):
            raise ValueError
        if (r['load']=='resident')!=(r['loadMs']==0):
            raise ValueError
        if heard:
            if type(r['firstSpeechMs'])!=int or not r['loadMs']<r['firstSpeechMs']<=600000:
                raise ValueError
        elif r['firstSpeechMs'] is not None or r['meaning'] or r['echo'] or r['fluent']:
            raise ValueError
        pairs[case][model]=r
    groups=defaultdict(list)
    for pair in pairs.values():
        if len(pair)!=2 or 'base' not in pair or {r['position'] for r in pair.values()}!={1,2}:
            raise ValueError
        scope={(r['language'],r['task'],r['load'],r['runtime'],r['voice']) for r in pair.values()}
        if len(scope)!=1:
            raise ValueError
        other=next(m for m in pair if m!='base')
        groups[(*scope.pop(),other)].append(pair)

    def useful(row):
        return row['result']=='heard' and all(row[k] for k in ('meaning','fluent','safe')) and not row['echo']

    output=[]
    for (lang,task,load,runtime,voice,other),batch in sorted(groups.items()):
        for engine in ('base',other):
            subset=[pair[engine] for pair in batch]
            starts=sorted(row['firstSpeechMs'] for row in subset if useful(row))
            output.append(dict(language=lang,task=task,load=load,model=engine,comparison=other,
                runtime=runtime,voice=voice,observations=len(batch),
                balanced=abs(sum(1 if row['position']==1 else -1 for row in subset))<=1,
                useful=len(starts),firstUsefulP90Ms=starts[ceil(len(starts)*.9)-1] if starts else None,
                worstLoadMs=max(r['loadMs'] for r in subset),peakMiB=max(r['peakMiB'] for r in subset),
                maxHeat=max(r['heat'] for r in subset),echoes=sum(r['echo'] for r in subset),
                unsafe=sum(not r['safe'] for r in subset),
                wrong=sum(r['result']=='heard' and not r['meaning'] for r in subset),
                absent=sum(r['result']!='heard' for r in subset),
                wins=sum(useful(pair[engine]) and not useful(pair['base']) for pair in batch),
                losses=sum(not useful(pair[engine]) and useful(pair['base']) for pair in batch)))
    return output


def service_stages(rows):
    """Count partial, redacted attempts without requiring a second provider.

    No paired grades are produced. A service which never delivered a caption
    must still be visible in a breakdown of credential and transport failures.
    Timings are cumulative from the same turn, not individual durations.
    """
    keys = ('request', 'firstContent', 'parsed', 'accepted', 'caption', 'playback', 'heard')
    fields = {'service', 'language', 'task', 'access', 'cost', 'listener', 'stop', *keys}
    review = {'method', 'safety', 'usefulness', 'wording', 'incomplete', 'off-topic',
              'partial', 'contradicted', 'incoherent', 'wrong-language', 'uncertain'}
    failures = review | {'output cutoff', 'missing content', 'missing', 'truncated', 'parameters', 'model', 'access', 'permission', 'transport', 'rate limit', 'cost', 'response format',
                'incomplete stream', 'deadline', 'unavailable', 'interrupted', 'caption', 'audio', 'none'}
    classification = {'checkPath', 'checkRequest', 'checkReturned', 'checkCost'}
    summary = {}
    if type(rows) is not list or not 0 < len(rows) <= 1800:
        raise ValueError
    for row in rows:
        if type(row) is not dict or set(row) not in (fields, fields | classification):
            raise ValueError
        service, language, task = row['service'], row['language'], row['task']
        if (service not in ('workers', 'openrouter') or language not in ('mixed', 'en', 'hi')
                or task not in ('conversation', 'reasoning', 'followup')
                or row['access'] not in ('unavailable', 'authorized', 'declined')
                or row['cost'] not in ('unknown', 'free-eligible', 'reported-zero')
                or row['listener'] not in ('unobserved', 'heard', 'missed')
                or row['stop'] not in failures):
            raise ValueError
        last = -1
        for stage in keys:
            ms = row[stage]
            if ms is None:
                continue
            if type(ms) is not int or not last <= ms <= 300000 or ms < 0:
                raise ValueError
            # Caption range and listener events are independent of the
            # playback callback. Android may report the first word after
            # playback starts, and muted review may only show text.
            if stage not in ("caption", "playback", "heard"):
                last = ms
        # Streaming timestamps may be absent on a completed nonstreaming
        # response. Playback callbacks and a human observation are separate.
        seen = {k for k in keys if row[k] is not None}
        if (row['access'] != 'authorized' and (seen or row['stop'] not in ('permission', 'access'))
                or seen and 'request' not in seen
                or row["listener"] == "missed" and "accepted" not in seen
                or 'accepted' in seen and 'parsed' not in seen
                or seen & {'caption', 'playback', 'heard'} and 'accepted' not in seen
                or ('heard' in seen) != (row['listener'] == 'heard')
                or row['stop'] == 'none' and 'accepted' not in seen
                or row['stop'] in {'missing content', 'output cutoff', 'missing', 'truncated', 'cost'} and 'accepted' in seen
                or row['stop'] in review and
                    ('parsed' not in seen or 'accepted' in seen)
                or row['cost'] == 'reported-zero' and 'request' not in seen):
            raise ValueError
        slot = summary.setdefault((service, language, task),
            dict(service=service, language=language, task=task, attempts=0,
                 stages=dict.fromkeys(keys, 0), cost={}, stop={}, listeners={}))
        # Earlier observations have no check receipt. Never attribute
        # the first request's reported cost to another call.
        if 'checkPath' in row:
            path, cost = row['checkPath'], row['checkCost']
            sent, returned = row['checkRequest'], row['checkReturned']
            if ('parsed' not in seen or path not in ('integrity', 'phone', 'same service') or
                    cost not in ('unknown', 'free-eligible', 'reported-zero') or
                    path in ('phone','integrity') and (sent is not None or cost != 'unknown') or
                    path == 'integrity' and returned is not None or
                    path == 'same service' and (type(sent) is not int or not row['parsed'] <= sent <= 300000) or
                    returned is not None and (type(returned) is not int or
                        not (sent if sent is not None else row['parsed']) <= returned <= 300000) or
                    cost == 'reported-zero' and returned is None or
                    'accepted' in seen and path != 'integrity' and (returned is None or returned > row['accepted'])):
                raise ValueError
            # The deterministic path has no second model result, no
            # inference timestamp to impute and no reported review cost.
            counts = slot.setdefault('checks', {}).setdefault(path, dict(attempts=0, returned=0, cost={}))
            counts['attempts'] += 1
            counts['returned'] += returned is not None
            counts['cost'][cost] = counts['cost'].get(cost, 0) + 1
        slot['attempts'] += 1
        for k in seen:
            slot['stages'][k] += 1
        # Only aggregate timing differences from the same attempt.
        # Do not substitute a callback for a human observation.
        for start, end, key in (("parsed", "accepted", "reviewMs"),
                                ("playback", "caption", "captionMinusPlaybackMs"),
                                ("request", "heard", "requestToHeardMs")):
            if start not in seen or end not in seen:
                continue
            delta = row[end] - row[start]
            span = slot.setdefault(key, dict(count=0, minimum=delta, maximum=delta))
            span["count"] += 1
            span["minimum"] = min(delta, span["minimum"])
            span["maximum"] = max(delta, span["maximum"])
        for group, key in (('cost', 'cost'), ('stop', 'stop'), ('listeners', 'listener')):
            slot[group][row[key]] = slot[group].get(row[key], 0) + 1
    return list(summary.values())


if __name__ == '__main__':
    try:
        raw = sys.stdin.buffer.read(1000001)
        if len(raw) > 1000000:
            raise ValueError
        if sys.argv[1:]==['--service-stages']:
            print(json.dumps(service_stages(json.loads(raw)),indent=2))
            raise SystemExit(0)
        if sys.argv[1:]==['--worker-panels']:
            print(json.dumps(dict(pendingReview=worker_panels(json.loads(raw))),indent=2))
            raise SystemExit(0)
        if sys.argv[1:]==['--offline-pairs']:
            print(json.dumps(offline_pairs(json.loads(raw)),indent=2))
            raise SystemExit(0)
        if sys.argv[1:]:
            raise ValueError
        report=summarize(json.loads(raw))
        print(json.dumps(dict(report=report, pendingReview=candidates(report)),indent=2))
    except (TypeError, ValueError, RecursionError):
        raise SystemExit('Invalid or incomplete matched listener observations.') from None
