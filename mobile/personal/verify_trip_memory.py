"""Inspect a public, read-only destination correction on a consenting ARM64 handset.

This observer does not install, type, record, trigger a lookup, accept any
approval, or save a screenshot. Only public test destinations are in scope.
"""
import argparse
import re
import subprocess
import time
import xml.etree.ElementTree as ET
from verification.engine_evidence import MODELS
from verification.plan_evidence import PlanCard
from verify_listener_panel import foreground_labels


def destination(value):
    name = ' '.join(value.split())
    if not re.fullmatch(r'[A-Za-z\u0900-\u0963 ]{2,45}', name):
        raise ValueError
    return name.casefold()


def observe_trip(adb, serial, original, replacement, prompt=input, clock=time.time):
    original, replacement = map(destination, (original, replacement))
    if original == replacement:
        raise ValueError
    stages = (
        ('Start a public forecast and rail enquiry, then show the plan. ', original),
        ('Correct the destination only, then show the updated plan. ', replacement),
        ('Ask a weather follow-up without naming a city, then show the plan. ', replacement),
    )
    cards = []
    process = None
    for cue, target in stages:
        since = int(clock())
        prompt(cue+'Press Enter when the whole card is visible. ')
        current, labels = foreground_labels(adb, serial)
        if process is not None and current != process:
            return None
        process = current
        latest = int(clock())
        row = PlanCard.read(labels, target, max(since, latest - 899), latest)
        if (not row or row.ambiguous or row.offline or row.checked is None or
                not row.location or row.tools != {'forecast','rail'}):
            return None
        if cards:
            if row.day != cards[0].day or row.checked <= cards[-1].checked:
                return None
            if (row.location == cards[-1].location) != (len(cards) == 2):
                return None
        cards.append(row)
    return dict(fresh_checked_cards=len(cards), same_process=True,
                engine_labels=[row.engine for row in cards],
                named_phone_engines=all(row.engine in MODELS for row in cards),
                input_language='unverified', tool_arguments='unverified',
                provider_inventory='unverified', spoken_delivery='unverified', pc_off='unverified')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('serial')
    parser.add_argument('original', help='First public test city')
    parser.add_argument('replacement', help='A different public test city')
    parser.add_argument('--adb', default='adb')
    args = parser.parse_args()
    try:
        result = observe_trip(args.adb, args.serial, args.original, args.replacement)
    except (EOFError, OSError, ValueError, subprocess.SubprocessError, ET.ParseError):
        result = None
    if not result:
        raise SystemExit('No complete, fresh correction sequence observed.')
    print(result)
