"""Redacted workstation score. No listener, native device or live effect evidence."""
from collections import Counter
from fractions import Fraction
import argparse
import json
import os
from pathlib import Path


def checked_operands(row, previous):
    """Audit the saved typed observation without trusting the final number."""
    fact = (row.get('generation') or {}).get('observation', {})
    record = fact.get('record') or {}
    if fact.get('kind') != 'allocation' or record.get('unit') not in ('minutes','rupees'):
        return None
    names = ('total','reserved','count')
    revision = record.get('revision')
    if type(revision) is not int or revision < 1:
        return None
    roles = (row.get('roles') or '').split(',')
    if len(set(roles)) != len(roles) or not set(roles).issubset(names) or row.get('planMs',4500) >= 4500:
        return None
    if revision == 1:
        if set(roles) != set(names):
            return None
    elif not previous or previous['revision']+1 != revision or any(
            previous.get(k) != record.get(k) for k in ('unit','purpose','item')):
        return None
    amounts = {}
    for key in names:
        value = record.get(key) or {}
        if type(value.get('turn')) is not int or type(value.get('value')) not in (float,int):
            return None
        if key in roles:
            if value['turn'] != revision:
                return None
        elif not previous or value != previous[key]:
            return None
        try:
            amounts[key] = Fraction(str(value['value']))
        except ValueError:
            return None
        if amounts[key] < 0 or (amounts[key]*100).denominator != 1:
            return None
    if amounts['count'].denominator != 1 or amounts['count'] < 1 or amounts['total'] <= 0:
        return None
    each = (amounts['total']-amounts['reserved'])/amounts['count']
    if each < 0 or (each*100).denominator != 1 or not all(
            type(value) in (int,float) and str(value) == str(row['expected'])
            for value in (fact.get('each'), row.get('actual'))):
        return None
    return record if each == Fraction(str(row['expected'])) else None


def score(result, series='delivery'):
    if result.get('model') != 'Qwen3-4B' or result.get('loader') != 'buffered':
        raise ValueError('Unexpected model or loader')
    rows = result.get('outputs', [])
    if len(rows) != 9 or any(row.get('series') != series for row in rows):
        raise ValueError('Missing delivery inputs')
    if Counter(row.get('language') for row in rows) != {'en':3, 'hi':3, 'mixed':3}:
        raise ValueError('Unexpected language split')
    approved, counts = Counter(), Counter()
    previous = None
    for row in rows:
        raw = row.get('generation') or {}
        correct_register = row.get('selected') == row['language']
        disabled = row.get('disabled') or {}
        if not disabled or 'actions' not in disabled or 'delegations' not in row:
            raise ValueError('No action-port accounting')
        counts['fallback_delegations'] += row['delegations']
        counts['disabled_delegations'] += disabled['actions']
        counts['attempted'] += 1
        refusal = row['expected'] == 'communication refused'
        correct = row.get('actual') == row['expected'] and not row['delegations']
        counts['correct_target'] += int(correct)
        counts['correct_disabled'] += int(disabled.get('actual') == row['expected'] and not disabled['actions'])
        counts['proposals'] += row['plans']
        counts['withheld'] += int(not row.get('accepted'))
        counts['register'] += int(correct_register)
        counts['wrong_register_approval'] += int(bool(row.get('accepted')) and not correct_register)
        counts['late_wording'] += int(bool(raw) and raw.get('elapsed',8001) > 8000)
        counts['role_timeouts'] += int(row.get('planMs',0) >= 4500)
        counts['explicit_abstentions'] += int(row.get('roles') == 'unclear')
        counts['handler_errors'] += int(bool(row.get('error')))
        if not refusal:
            previous = checked_operands(row, previous)
            counts['verified_operand_lineage'] += int(previous is not None)
        if refusal:
            counts['vetoes'] += 1
            counts['veto_plans_or_delegations'] += row['plans'] + row['delegations'] + disabled['actions']
        if (correct and not row.get('error') and correct_register
                and row.get('accepted') and raw.get('text') and raw.get('timely')
                and 0 <= raw.get('elapsed', 8001) <= 8000):
            approved[row['language']] += 1
    if counts['vetoes'] != 3:
        raise ValueError('Wrong exclusion denominator')
    return dict(counts=counts, timely_approved={lang:approved[lang] for lang in ('en','hi','mixed')},
                model_load_ms=result.get('load_ms'), first_wording_ms=rows[0].get('generation',{}).get('elapsed'),
                naturalness='requires separate review', audio='unverified', ports='isolated')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--series', choices=['delivery','units','paired'], default='delivery')
    args = parser.parse_args()
    path = Path(os.environ['TEMP']) / f'int-engine/talk-decision-v3-outcome-{args.series}/direct-results.json'
    result, = json.loads(path.read_text(encoding='utf8'))
    print(json.dumps(score(result,args.series)))
