# Show whether one Android activity expanded with the same visible test turn.
import re
from verification.android_evidence import labels_of


def focused_panel(windows, package):
    # Window token only, not the underlying app's title, task or content.
    active = [line for line in windows.splitlines() if 'mCurrentFocus=' in line]
    if len(active) != 1:
        return None
    match = re.search(r'mCurrentFocus=Window\{([0-9a-f]+) u\d+ '+re.escape(package)+
                      r'/(?:'+re.escape(package)+r')?\.MainActivity\}',active[0],re.I)
    return match[1] if match else None


_CLOCK = re.compile(r'(?<![\d:])(?:[01]?\d|2[0-3]):[0-5]\d:[0-5]\d(?![\d:])')


def displayed_clock(tree, package, question, compact):
    return visible_reading(labels_of(tree, package), question, compact)


def visible_reading(labels, question, compact):
    controls = {'Minimize assistant', 'Expand assistant window'}
    if compact:
        if not controls.issubset(labels):
            return None
    elif controls.intersection(labels) or 'Conversation history' not in labels:
        return None
    starts = [i for i, label in enumerate(labels) if label.strip().casefold() == question.casefold()]
    if not starts:
        return None
    # Ignore historical messages above the most recent test request and
    # require one distinct time outside chrome and the Android status bar.
    times = {stamp for label in labels[starts[-1]+1:] for stamp in _CLOCK.findall(label)}
    return times.pop() if len(times)==1 else None
