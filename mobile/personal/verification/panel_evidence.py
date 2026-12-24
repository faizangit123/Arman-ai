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


def recall_handoff(read, prompt, register, *, competing=False, relative=False):
    """Collect transient, synthetic visible evidence only. Never output a transcript."""
    if register not in ('en', 'hi', 'mixed'):
        raise ValueError('Unknown test register')
    setup = ['I am learning violin on Wednesday', 'Ab maine guitar chuna hai, din wahi rahega']
    if competing:
        setup.insert(1,'My aunt is learning piano on Friday')
        setup[-1]='Maine apne liye classical guitar chuna hai, din wahi rahega'
    question, direct, weekday, wrong = {
        'en': ('What am I learning and on which day', r'\b(?:you|your)\b', r'\bwednesday\b', r'\b(?:my|i|not|instead)\b'),
        'hi': ('मैं किस दिन क्या सीख रहा हूँ', 'आप|तुम', 'बुधवार', 'मैं|हूँ|मेरे|मेरा|मेरी|नहीं'),
        'mixed': ('Main kis din kya seekh raha hoon', r'\b(?:aap\w*|tum\w*)\b', r'\b(?:wednesday|budhvaar|budhvar)\b',
                  r'\b(?:main|mera|meri|mere|hoon|nahin?|[a-z]+(?:unga|ungi))\b'),
    }[register]
    if relative:
        if competing:
            raise ValueError('Choose one scenario')
        setup = ['My sister is learning violin on Wednesday', 'I am learning piano on Friday',
                 'Meri behen ab violin ki jagah classical guitar seekh rahi hai, din wahi hai']
        question, direct, wrong = {
            'en': ('What is my sister learning and when', r'\byour sister\b',
                   r'\b(?:my|mine|me|our|i|you|we|instead|not|brother)\b'),
            'mixed': ('Meri behen kab aur kya seekh rahi hai',
                      r'\b(?:aapki|aap ki|tumhari) (?:behen|behn|bahan|sister)\b',
                      r'\b(?:aap(?! ki )|tum|main|mera|meri|mere|hoon|nahin?|bhai)\b'),
            'hi': ('मेरी बहन कब और क्या सीख रही है', 'आपकी बहन|तुम्हारी बहन',
                   'मैं|हूँ|मेरे|मेरा|मेरी|नहीं|भाई|आप लोग'),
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
        if (competing or relative) and (
            not re.search(r'\bclassical guitar\b|क्लासिकल गिटार|शास्त्रीय गिटार', answer)
            or not re.search(r'\blearn\w*|\bseekh\w*|सीख', answer)
            or re.search(r'\bpiano\b|\baunt\b|पियानो|शुक्रवार|\bshukrava?r\b',answer)
        ):
            return None
        if relative and (re.search(r'\b(?:both|together|also|friend|cousin|saath|dono|dost)\b|दोनों|साथ|दोस्त',answer)
                         or re.search(r'\b(?:you|aap) (?:are|bhi|aur|and)\b|आप भी|आप और',answer)):
            return None
        if register == 'mixed' and (re.search(r'[\u0900-\u097f]',answer)
                                    or not re.search(r'\b(?:hai[n]?|ho|rahe|seekh\w+)\b',answer)):
            return None
        if previous and (previous[0] != pid or previous[2] != tail[1] or index == 1 and previous[1] != token):
            return None
        previous = pid, token, tail[1]
    return dict(register=register, process_changed_before_question=True, visible_answer_unchanged=True,
                competing_source_observed=competing or relative, full_object_visible=(competing or relative) or None,
                relationship_visible=relative or None,
                event_meaning='unverified', corrected_subject_visible=True, weekday_visible=True, inference='unverified',
                speech='unverified', naturalness='unverified', reexecution='unverified')


def caption_continuity(read, prompt, register):
    """Match a visible prefix against one completed reply. Never request or infer sound."""
    request = {
        'en': 'How could a beginner make a sketch of a market more interesting',
        'hi': 'बाज़ार के चित्र में गहराई कैसे दिखाएँ',
        'mixed': 'Market ki sketch mein depth kaise dikhaun',
    }[register]
    controls = {'Minimize assistant', 'Expand assistant window'}
    samples = []
    for phase in ('start', 'expanded', 'returned'):
        prompt({
            'start': 'Use the synthetic question “'+request+'”. Press Enter during compact caption playback. ',
            'expanded': 'Expand the same turn and press Enter once playback finishes. ',
            'returned': 'Return to compact view with that turn visible and press Enter. ',
        }[phase])
        pid, token, labels = read()
        if not pid or not token:
            return None
        if phase == 'expanded':
            if controls.intersection(labels) or 'Conversation history' not in labels:
                return None
        elif not controls.issubset(labels):
            return None
        hits = [i for i, item in enumerate(labels) if normalized(item) == normalized(request)]
        if len(hits) != 1:
            return None
        tail = labels[hits[0]+1:]
        if len(tail) < 2 or tail[0] != 'Arman' or any(
                item in ('You', 'Task details', 'Partial result', 'Arman') for item in tail[1:]):
            return None
        words = tail[1].strip()
        if not words or normalized(words) == normalized(request):
            return None
        samples.append((pid, token, words))
    (old, window, prefix), (new, expanded, full), (last, _, saved) = samples
    if old != new or old != last or window != expanded or full != saved:
        return None
    if (len(prefix.split()) < 2 or len(prefix) >= len(full)
            or not full.startswith(prefix) or not full[len(prefix)].isspace()):
        return None
    return dict(register=register, visible_prefix=True, stable_visible_reply=True,
                same_window_on_expansion=True, synchronized_audio='unverified',
                spoken_words='unverified', completion='unverified', inference='unverified')


def interruption_continuity(read, prompt, register):
    """Observe two distinct UI turns across an interruption and expansion.

    The observer never manipulates the device. Only the visible transcript
    can be assessed. A person must independently verify the audio.
    """
    opening, replacement = {
        'en': ('How can a beginner make a kite from paper', 'What time is it'),
        'mixed': ('Paper se patang kaise banaun', 'Abhi kitne baje hain'),
        'hi': ('कागज की पतंग कैसे बनाऊँ', 'अभी कितने बजे हैं'),
    }[register]
    controls = {'Minimize assistant', 'Expand assistant window'}
    prompt('Use “'+opening+'” in the compact window. Press Enter while the first caption is visible. ')
    pid, token, labels = read()
    if not pid or not token or not controls.issubset(labels):
        return None

    def matching(items, value):
        return [i for i, item in enumerate(items) if normalized(item) == normalized(value)]

    first = matching(labels, opening)
    if len(first) != 1 or matching(labels, replacement):
        return None
    tail = labels[first[0]+1:]
    if len(tail) < 2 or tail[0] != 'Arman' or len(tail[1].split()) < 2 or _CLOCK.search(tail[1]):
        return None
    prior = normalized(tail[1])
    if not prior or prior == normalized(opening):
        return None
    full_reply = None
    for compact in (True, False):
        prompt('Interrupt with “'+replacement+'”. Press Enter once the new time is visible. ' if compact else
               'Expand that answer without entering another request. Press Enter. ')
        current, window, labels = read()
        if current != pid or window != token:
            return None
        if compact and not controls.issubset(labels):
            return None
        if not compact and ('Conversation history' not in labels or controls.intersection(labels)):
            return None
        hits = matching(labels, replacement)
        if len(hits) != 1 or any(i >= hits[0] for i in matching(labels, opening)):
            return None
        tail = labels[hits[0]+1:]
        if len(tail) < 2 or tail[0] != 'Arman' or len(_CLOCK.findall(tail[1])) != 1:
            return None
        if any(name in tail[1:] for name in ('You','Arman','Partial result','Task details')):
            return None
        if any(prior in normalized(item) for item in tail):
            return None
        if full_reply is not None and full_reply != tail[1]:
            return None
        full_reply = tail[1]
    return dict(register=register, same_process_and_window=True, replacement_visible=True,
                latest_answer_unchanged=True, repeated_old_caption_observed=False,
                interruption_timing='unverified', speech='unverified', pc_off='unverified')


def correction_continuity(read, prompt, register):
    """Observe a changed subject during playback without inferring sound or intent."""
    update, question, addressee, activity, when, object_words = {
        'en': ('I changed the paper lantern to a blue kite, same day',
               'What will I bring and when', r'\byou\b', r'\bbring\b',
               r'\btuesday\b', r'\bblue kite\b'),
        'hi': ('मैं अब कागज़ की लालटेन की जगह नीली पतंग लाऊँगी, दिन वही रहेगा',
               'मैं कब क्या लाऊँगी', r'आप|तुम', r'लाएँगे|लाएँगी|लाएंगे|लाएंगी|लाओगी',
               'मंगलवार', 'नीली पतंग'),
        'mixed': ('Ab paper lantern ki jagah main blue kite laungi, din wahi hai',
                  'Main kya laungi aur kab', r'\b(?:aap|tum)\b', r'\b(?:laenge|layenge|laayenge|laayengi|layengi|laengi|laogi)\b',
                  r'\b(?:tuesday|mangalva{1,2}r)\b', r'\bblue kite\b'),
    }[register]
    controls = {'Minimize assistant', 'Expand assistant window'}
    original = 'I will bring a paper lantern on Tuesday'
    other = 'My friend will bring a wooden train on Thursday'

    def position(labels, request):
        ix = [i for i, s in enumerate(labels) if normalized(s) == normalized(request)]
        return ix[0] if len(ix) == 1 else None

    before = None
    for statement in (original, other, update):
        prompt(('Interrupt the previous reply with ' if statement == update else 'Use ')+
               '“'+statement+'” in compact view. Keep this entry visible and press Enter. ')
        pid, token, labels = read()
        if not pid or not token or not controls.issubset(labels) or position(labels, statement) is None:
            return None
        if before is not None and before != (pid, token):
            return None
        before = (pid, token)
        if position(labels, question) is not None:
            return None
        if statement == other:
            tail = labels[position(labels, statement)+1:]
            if len(tail) < 2 or tail[0] != 'Arman' or len(tail[1].split()) < 2 or 'Arman' in tail[1:]:
                return None

    previous = None
    for stage in ('restart', 'expand', 'return'):
        prompt({'restart': 'Restart the app normally. Ask “'+question+'” once. Show the compact answer and press Enter. ',
                'expand': 'Expand that same turn and press Enter. ',
                'return': 'Return to compact without repeating the question. Press Enter. '}[stage])
        pid, token, labels = read()
        if not pid or not token or pid == before[0]:
            return None
        if stage == 'expand':
            if controls.intersection(labels) or 'Conversation history' not in labels or previous[:2] != (pid, token):
                return None
        elif not controls.issubset(labels):
            return None
        ix = position(labels, question)
        if ix is None:
            return None
        tail = labels[ix+1:]
        if len(tail) < 2 or tail[0] != 'Arman' or any(
                t in ('You', 'Arman', 'Task details', 'Partial result') or 'Earlier check' in t for t in tail[1:]):
            return None
        if previous and (pid != previous[0] or tail[1] != previous[2]):
            return None
        answer = normalized(tail[1])
        if re.search(r'[?？]', tail[1]) or any(not re.search(pattern, answer)
                                              for pattern in (addressee, activity, when, object_words)):
            return None
        if re.search(r'\b(?:lantern|train|thursday|guruva{1,2}r|friend|dost|main|i|my|not|nahin?)\b'
                     r'|लालटेन|गुरुवार|रेलगाड़ी|दोस्त|मैं|नहीं', answer):
            return None
        if register == 'mixed' and re.search(r'[\u0900-\u097f]', answer):
            return None
        previous = (pid, token, tail[1])
    return dict(register=register, process_changed=True, correction_visible=True,
                original_day_visible=True, stable_visible_answer=True, prior_reply_visible=True,
                inference='unverified', interruption='unverified', audio='unverified',
                naturalness='unverified', pc_off='unverified', event_meaning='unverified')


def transient_continuity(read, prompt, register):
    """Visible-only synthetic test. Neither disk deletion nor sound is inferred."""
    question = {
        'en': 'Group call sound is muffled. No other headset available. What might help?',
        'mixed': 'Group call mein awaaz halki hai. Doosra headset nahi hai. Kya karun?',
        'hi': 'कॉल में आवाज़ धीमी है. दूसरा हेडसेट नहीं है. क्या करूँ?',
    }[register]
    prompt('Use an empty synthetic conversation. Ask “'+question+'” and open Live transcript during playback. Press Enter while words are visible. ')
    pid, token, live = read()
    if not pid or not token or 'Live transcript' not in live or live.count('Arman') != 1:
        return None
    index = live.index('Arman')+1
    if index >= len(live) or 'Task details' in live or 'Partial result' in live:
        return None
    visible = normalized(live[index])
    if len(visible.split()) < 3 or visible in normalized(question) or visible == 'return to voice':
        return None
    for restart in (False, True):
        prompt('After restarting the app, open the empty Conversation history and press Enter. ' if restart else
               'Finish playback. Open Conversation history on the same surface and press Enter. ')
        process, window, labels = read()
        if not process or not window or (process == pid) == restart:
            return None
        if not restart and token != window:
            return None
        if 'Conversation history' not in labels or 'New conversation' not in labels:
            return None
        joined = normalized(' '.join(labels))
        if visible in joined or normalized(question) in joined or 'Arman' in labels or 'You' in labels:
            return None
    return dict(register=register, visible_only_during_playback=True, history_empty_after_restart=True,
                speech='unverified', rewrite='unverified', private_storage='unverified', pc_off='unverified')
