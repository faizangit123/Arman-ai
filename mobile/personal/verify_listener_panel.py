"""Read only the visible Android model panel on an authorized test phone.

This optional connected diagnostic does not start the microphone, install
software, simulate an utterance, tap a listener decision or record audio.
It cannot establish PC-off use. No screenshots or raw dumps are retained.
"""
import argparse
import re
import subprocess
import xml.etree.ElementTree as ET
from verification.android_evidence import labels_of, voice_timing
from verification.panel_evidence import focused_panel, visible_reading, allocation_sequence, recall_handoff, caption_continuity, interruption_continuity, correction_continuity, transient_continuity
from verification.engine_evidence import MatchedCallbacks, AutomaticSnapshot, MODELS, RestartObservation, inspect_panel, startup_samples, online_panel, online_stages, sample_observation

PACKAGE = 'ai.arman.personal'


def foreground_labels(adb, serial, panel=False):
    def read(*cmd):
        return subprocess.check_output([adb, '-s', serial, 'exec-out', *cmd],
                                       stderr=subprocess.DEVNULL, timeout=20)

    def foreground():
        windows = read('dumpsys', 'window', 'windows').decode(errors='replace')
        if panel:
            return focused_panel(windows, PACKAGE)
        focus = [line for line in windows.splitlines() if 'mCurrentFocus=Window{' in line]
        return len(focus) == 1 and re.search(r'\bai\.arman\.personal/', focus[0])

    if serial.startswith('emulator-') or read('getprop', 'ro.kernel.qemu').strip() == b'1':
        raise ValueError
    focus = foreground()
    if read('getprop', 'ro.product.cpu.abi').strip() != b'arm64-v8a' or not focus:
        raise ValueError
    def process():
        pid = read('pidof', PACKAGE).strip()
        if not re.fullmatch(rb'[1-9][0-9]{0,8}', pid):
            raise ValueError
        return int(pid)

    start_pid = process()
    data = read('uiautomator', 'dump', '/dev/tty')
    end_focus = foreground()
    if not end_focus or (panel and end_focus != focus) or process() != start_pid:
        raise ValueError
    start, end = data.find(b'<hierarchy'), data.find(b'</hierarchy>')
    if start < 0 or end <= start:
        raise ValueError
    tree = ET.fromstring(data[start:end + len(b'</hierarchy>')])
    labels = labels_of(tree, PACKAGE)
    return (start_pid, focus, labels) if panel else (start_pid, labels)


def panel_continuity(adb, serial, register, prompt=input):
    # Only fixed, non-personal test questions. Nothing is entered on the phone.
    questions = {'en':'what time is it', 'mixed':'abhi kitne baje hain', 'hi':'अभी कितने बजे हैं'}
    if register not in questions:
        raise ValueError
    initial = None
    for index, compact in enumerate((True, False, True)):
        if not index:
            prompt('Show a new compact clock answer for “'+questions[register]+'” and press Enter. ')
        elif compact:
            prompt('Return to the compact window with the same turn visible and press Enter. ')
        else:
            prompt('Expand the assistant with the same turn visible and press Enter. ')
        pid, token, labels = foreground_labels(adb, serial, panel=True)
        reading = visible_reading(labels, questions[register], compact)
        if not reading:
            return None
        if not initial:
            initial = pid, token, reading
        elif pid != initial[0] or index == 1 and token != initial[1] or reading != initial[2]:
            return None
    return dict(register=register, same_window_on_expansion=True, same_visible_clock_after_return=True,
                input_modality='unverified', reexecution='unverified', physical_audio='unverified')


def inspect(adb, serial, view='pending', task=None):
    start_pid, labels = foreground_labels(adb, serial)
    if view in ('service-test','service-correction'):
        return sample_observation(labels, correction=view=='service-correction')
    if view == 'online-stages':
        return online_stages(labels)
    if view == 'online':
        return online_panel(labels)
    if view == 'startup':
        return startup_samples(labels)
    if view == 'timing':
        return voice_timing(labels)
    if view == 'restart':
        return AutomaticSnapshot.parse(labels, start_pid, task)
    return inspect_panel(labels, view, task)


def paired_callbacks(adb, serial, task, engine, register, prompt=input):
    # Never start a listening check, infer a grade or press a review control.
    if not task or not register or engine not in MODELS - {'SmolLM2 360M'}:
        raise ValueError
    samples = []
    for stage in ('Model load', 'Resident model'):
        row = inspect(adb, serial, 'pending', task)
        if (not row or row.load != stage or row.engine != engine or row.language != register
                or row.first_callback > 3200):
            return None
        samples.append(row)
        if stage == 'Model load':
            prompt('After your own review, show the matching resident check if available. Press Enter. ')
        else:
            prompt('After your own review, show the same scope in Automatic history. Press Enter. ')
    history = inspect(adb, serial, 'restart', task)
    return MatchedCallbacks.compare(*samples, history)


def journey(adb, serial, task, engine, register, prompt=input):
    # Derive both checks from one contiguous set of foreground observations.
    # No saved panel can fill in a missing model load or resident callback.
    if task not in {'short','chat','document'} or register not in {'hi','mixed','en'} or engine not in MODELS - {'SmolLM2 360M'}:
        raise ValueError
    process = None
    samples = []
    for stage in ('Model load', 'Resident model'):
        current, labels = foreground_labels(adb, serial)
        if process is not None and current != process:
            return None
        process = current
        sample = inspect_panel(labels, 'pending', task)
        if (not sample or sample.load != stage or sample.engine != engine or sample.language != register
                or sample.first_callback > 3200):
            return None
        samples.append(sample)
        prompt('After your own review, show the matching resident check and press Enter. ' if len(samples) == 1 else
               'After your own review, show the matching Automatic history and press Enter. ')
    saved = inspect(adb, serial, 'restart', task)
    if not saved or saved.process != process or not MatchedCallbacks.compare(*samples, saved):
        return None
    return after_restart(adb, serial, task, engine, register, saved, prompt)


def restart(adb, serial, task, engine, register, prompt=input):
    # Keep continuity in a single console session. Do not record the serial,
    # run a force-stop, select a model, activate audio or approve a review.
    if not task or not register or engine not in MODELS - {'SmolLM2 360M'}:
        raise ValueError
    before = inspect(adb, serial, 'restart', task)
    if not before or not any(h.engine == engine and h.register == register and
                             h.status == 'Both reviews recorded' for h in before.history):
        return None
    return after_restart(adb, serial, task, engine, register, before, prompt)


def after_restart(adb, serial, task, engine, register, before, prompt):
    prompt('After restarting the app, show the same history before a new request. Press Enter. ')
    reloaded = inspect(adb, serial, 'restart', task)
    if not reloaded or reloaded.process == before.process or reloaded.routes or reloaded.history != before.history:
        return None
    prompt('After one ordinary request, show the same panel and both routes. Press Enter. ')
    after = inspect(adb, serial, 'restart', task)
    return RestartObservation.compare(before, reloaded, after, engine, register)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('serial', help='Explicitly authorized test-device serial')
    parser.add_argument('--adb', default='adb')
    parser.add_argument('--view', choices=('online','online-stages','service-test','service-correction','pending','history','routes','restart','pair','timing','journey','handoff','startup','allocations','recall','competing','relative','captions','interruption','correction','transient'), default='pending')
    parser.add_argument('--task', choices=('short','chat','document'))
    parser.add_argument('--engine', choices=sorted(MODELS - {'SmolLM2 360M'}), default='Qwen3 4B')
    parser.add_argument('--register', choices=('en', 'hi', 'mixed'))
    args = parser.parse_args()
    if args.view in {'pair','restart','journey'} and not (args.task and args.register):
        parser.error('This view requires a task and register.')
    try:
        check = {'pair':paired_callbacks, 'restart':restart, 'journey':journey}.get(args.view)
        if args.view in ('captions', 'interruption', 'correction', 'transient'):
            observer = {'interruption': interruption_continuity, 'captions': caption_continuity,
                        'correction': correction_continuity, 'transient': transient_continuity}[args.view]
            result = observer(lambda: foreground_labels(args.adb, args.serial, panel=True),
                              input, args.register or 'mixed')
        elif args.view in ('recall','competing','relative'):
            result = recall_handoff(lambda: foreground_labels(args.adb, args.serial, panel=True),
                                    input, args.register or 'mixed', competing=args.view == 'competing',
                                    relative=args.view == 'relative')
        elif args.view == 'allocations':
            result = allocation_sequence(lambda: foreground_labels(args.adb, args.serial), input)
        elif args.view == 'handoff':
            result = panel_continuity(args.adb, args.serial, args.register or 'en')
        else:
            result = (check(args.adb, args.serial, args.task, args.engine, args.register)
                      if check else inspect(args.adb, args.serial, args.view, args.task))
    except (OSError, EOFError, ValueError, ET.ParseError, subprocess.SubprocessError):
        raise SystemExit('No eligible foreground ARM64 test panel could be observed.') from None
    if not result:
        raise SystemExit('No matching panel details. No listener decision recorded.')
    if args.view in ('online','online-stages','service-test','service-correction'):
        print(result)
        print('Only the visible Android panel was observed. Billing, local completion, sound and PC-off use need independent evidence.')
    elif args.view == 'startup':
        for row in result:
            print(row)
        print('Local stage durations only. Fallback includes both attempts. No start-to-speech or qualification result.')
    elif isinstance(result, MatchedCallbacks):
        print(result)
        print('Matching callback and panel timings only. Listener identity, sound, meaning, restart and PC-off use remain unverified.')
    elif isinstance(result, RestartObservation):
        print(result.disposition)
        print(result.history, result.decision, result.response)
        print('Connected process transition only. No proof of input modality, a single turn, acoustic output or PC-off use.')
    else:
        print(result)
        print('Foreground panel only. Physical audio, accuracy, restart and PC-off use remain unverified.')
