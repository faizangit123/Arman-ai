"""Read-only outcome checks. Never return a private preview or an Android identifier."""
import re


def meeting_answer(labels, request, room, lookup):
    """Bind a room to a generated response after the exact follow-up.

    Earlier activity, a title, the input field and a duplicate preview are
    insufficient. This is a foreground text check only.
    """
    starts = [i for i, label in enumerate(labels) if label == request]
    if len(starts) != 1:
        return False
    later = labels[starts[0]+1:]
    if 'Arman' not in later:
        return False
    reply = later[later.index('Arman')+1:]
    if lookup:
        if reply[:2] != ['Meeting details', 'Event verified']:
            return False
        reply = reply[2:]
    return bool(reply and reply[0] != room and room in reply[0] and
                not any(word in reply[0].lower() for word in ('earlier check', 'partial result', 'unverified')))


def pending_read(labels):
    """Require one consistent pending card, including actual retry controls."""
    if labels.count('Phone task') != 1:
        return None
    card = labels[labels.index('Phone task')+1:]
    if 'Resume phone task' not in card or 'Cancel phone task' not in card:
        return None
    end = card.index('Resume phone task')
    if end >= card.index('Cancel phone task') or not end:
        return None
    status = re.fullmatch(r'(\d+) of (\d+) sources checked', card[0])
    if not status:
        return None
    ready, total = map(int, status.groups())
    if not 0 < ready < total <= 10:
        return None
    # Only the labelled, time-stamped sources count. Ignore raw values,
    # errors and previews. Do not use an earlier reading as live evidence.
    headers = {'Next meeting', 'Today’s calendar', 'Tomorrow’s calendar', 'Saved notes', 'Local time',
               'Scheduled reminders', 'Unread email', 'WhatsApp previews', 'Personal commitments', 'Saved preferences'}
    stamped = []
    for line in card[1:end]:
        name, sep, stamp = line.partition(' · ')
        if name in headers and sep and re.search(r'\d+:\d{2}', stamp):
            stamped.append(name)
    if len(stamped) != ready or len(set(stamped)) != ready:
        return None
    return dict(checked=ready, total=total, remaining=total-ready)


def partial_restart(first, second):
    before, after = first[1], second[1]
    if not first[0] or not second[0] or first[0] == second[0]:
        return None
    original = pending_read(before)
    if original is None or original != pending_read(after):
        return None
    marker = 'Partial result'
    if not all(frame.count(marker) == 1 and not any(line.startswith('Earlier check') or
               line.startswith('Partial result · Earlier check') for line in frame) for frame in (before, after)):
        return None
    return dict(visible_counts=original, process_changed=True, partial_marker=True,
                task_identity='unverified', audio='unverified', side_effects='unverified')


def read_only_calendar(permissions):
    """Fail closed if the app's permission dump is missing or ambiguous."""
    for name, wanted in [('READ_CALENDAR', 'true'), ('WRITE_CALENDAR', 'false'),
                         ('POST_NOTIFICATIONS', 'false')]:
        values = re.findall(r'(?m)^\s*android\.permission\.' + name + r': granted=(true|false)\b', permissions)
        if values != [wanted]:
            return False
    return True


def resumed_pair(labels, room):
    """Require the time-stamped previews and the generated fixture's exact location."""
    meeting = [line for line in labels if line.startswith('Next meeting · ')]
    clock = [line for line in labels if line.startswith('Local time · ')]
    if len(meeting) != 1 or len(clock) != 1:
        return False
    def stamped(line):
        return re.search(r'\d+:\d{2}', line.partition('\n')[0])
    return bool(stamped(meeting[0]) and stamped(clock[0]) and room in meeting[0].splitlines()[1:]
                and re.fullmatch(r'(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d', clock[0].partition('\n')[2])
                and 'Resume phone task' not in labels and 'Cancel phone task' not in labels)
