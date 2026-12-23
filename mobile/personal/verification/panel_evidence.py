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


def recall_handoff(read, prompt, register):
    """Collect transient, synthetic visible evidence only. Never output a transcript."""
    if register not in ('en', 'hi', 'mixed'):
        raise ValueError('Unknown test register')
    setup = ['I am learning violin on Wednesday', 'Ab maine guitar chuna hai, din wahi rahega']
    question, direct, weekday, wrong = {
        'en': ('What am I learning and on which day', r'\b(?:you|your)\b', r'\bwednesday\b', r'\b(?:my|i|not|instead)\b'),
        'hi': ('मैं किस दिन क्या सीख रहा हूँ', 'आप|तुम', 'बुधवार', 'मैं|हूँ|मेरे|मेरा|मेरी|नहीं'),
        'mixed': ('Main kis din kya seekh raha hoon', r'\b(?:aap\w*|tum\w*)\b', r'\b(?:wednesday|budhvaar|budhvar)\b',
                  r'\b(?:main|mera|meri|mere|hoon|nahin?|[a-z]+(?:unga|ungi))\b'),
    }[register]
    first = None
    for statement in setup:
        prompt('Use the synthetic statement “'+statement+'”. Show its entry in the same thread and press Enter. ')
        pid, token, labels = read()
        if not pid or not token or first and first != pid:
            return None
        first = pid
        if sum(normalized(item) == normalized(statement) for item in labels) != 1:
            return None

    question_prompt = 'After a normal process restart, ask “'+question+'”. Show the final answer in compact view. Press Enter. '
    previous = None
    for index, instruction in enumerate((question_prompt, 'Expand the same turn and press Enter. ',
                                         'Return to compact without repeating the question. Press Enter. ')):
        prompt(instruction)
        pid, token, labels = read()
        if not pid or pid == first or not token:
            return None
        controls = {'Minimize assistant','Expand assistant window'}
        if index == 1:
            if controls.intersection(labels) or 'Conversation history' not in labels:
                return None
        elif not controls.issubset(labels):
            return None
        starts = [i for i, item in enumerate(labels) if normalized(item) == normalized(question)]
        if len(starts) != 1:
            return None
        tail = labels[starts[0]+1:]
        if len(tail) < 2 or tail[0] != 'Arman' or any(item in tail for item in ('You','Task details','Partial result')):
            return None
        answer = normalized(tail[1])
        if ('?' in tail[1] or not re.search(direct,answer) or not re.search(weekday,answer)
                or not re.search(r'\bguitar\b|गिटार',answer)
                or re.search(r'violin|वायलिन|वायोलिन|monday|tuesday|thursday|friday|saturday|sunday|(?:सोम|मंगल|गुरु|शुक्र|शनि|रवि)वार',answer)
                or re.search(wrong,answer)):
            return None
        if register == 'mixed' and (re.search(r'[\u0900-\u097f]',answer)
                                    or not re.search(r'\b(?:hai[n]?|ho|rahe|seekh\w+)\b',answer)):
            return None
        if previous and (previous[0] != pid or previous[2] != tail[1] or index == 1 and previous[1] != token):
            return None
        previous = pid, token, tail[1]
    return dict(register=register, process_changed_before_question=True, visible_answer_unchanged=True,
                corrected_subject_visible=True, weekday_visible=True, inference='unverified',
                speech='unverified', naturalness='unverified', reexecution='unverified')
