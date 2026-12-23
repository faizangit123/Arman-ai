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


def normalized(text):
    text = text.casefold().translate(str.maketrans('०१२३४५६७८९', '0123456789'))
    return ' '.join(re.sub(r'[?.,।!]', ' ', text).split())


def allocation_frame(labels, request, total, reserved, count, register):
    """Require both a checked formula and the latest synthetic transcript."""
    if count < 1 or reserved < 0 or reserved > total or (total-reserved) % count:
        return False
    each = (total-reserved)//count
    starts = [i for i, label in enumerate(labels) if normalized(label) == normalized(request)]
    if len(starts) != 1:
        return False
    tail = labels[starts[0]+1:]
    if tail[:3] != ['Arman', 'Allocation', 'Arithmetic checked'] or len(tail) < 5:
        return False
    expression = f'({total} − {reserved}) ÷ {count} = {each} minutes'
    if tail.count(expression) != 1 or any(key in tail for key in ('Partial result','Task details')):
        return False
    answer = normalized(tail[3])
    if re.findall(r'\d+', answer) != [str(each)] or not re.search(
            rf'(?<!\d){each}\s+(?:minutes?\b|minat\b|मिनट(?:\s|$))', answer):
        return False
    if register == 'hi':
        return bool(re.search(r'हर |प्रति|प्रत्येक',answer) and re.search(r'है|मिल|होग',answer))
    if register == 'mixed':
        return bool(re.search(r'\b(har|prati)\b',answer) and
                    re.search(r'\b(hai|hain|mil[a-z]+|hog[a-z]+)\b',answer))
    return register == 'en' and bool(re.search(r'\b(each|per)\b',answer))


def allocation_sequence(read, prompt):
    # No input injection, taps, recordings or process manipulation.
    steps = [
        ('96 minutes total, reserve 12 minutes for practice and divide the rest equally among 4 groups',12,4,'en'),
        ('Practice ke liye ab 24 minutes rakho',24,4,'mixed'),
        ('अब सिर्फ 3 groups हैं',24,3,'hi'),
    ]
    first = None
    for index,(request,reserved,count,register) in enumerate(steps):
        if index == 2:
            prompt('After a normal app process restart, return to the thread before the final correction. Press Enter. ')
        prompt('Use the synthetic request “'+request+'”. Show the transcript with the calculation and press Enter. ')
        current, labels = read()
        if not current or index == 1 and current != first or index == 2 and current == first:
            return None
        if not allocation_frame(labels,request,96,reserved,count,register):
            return None
        if not index:
            first = current
    return dict(checked_formulas=3, visible_model_replies=3, process_change_before_final=True,
                inference_engine='unverified', input_modality='unverified', speech='unverified',
                naturalness='unverified')
