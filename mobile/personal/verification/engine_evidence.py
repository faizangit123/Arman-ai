'''Inspect one foreground Android AI Engine panel. No voice or user content stored.'''
from dataclasses import dataclass
import re

MODELS = {'SmolLM2 360M', 'SmolLM2 1.7B', 'Qwen2.5 0.5B', 'Qwen3 1.7B', 'Qwen3 4B', 'Qwen3 8B'}


def sample_observation(labels, correction=False):
    """Read one complete ServiceCheck card. Return no free-form labels.

    Use the correction view explicitly. Missing portions of the scroll
    view, a gateway alias, an interrupted answer or contradictory clocks
    cannot stand in for a completed check. No audio inference or grade.
    """
    if labels.count('Clear test') != 1 or 'Stop test' in labels:
        return None
    def unique(pattern):
        rows = [m for line in labels if (m := re.fullmatch(pattern, line))]
        return rows[0] if len(rows)==1 else None

    title = unique(r'(OpenRouter|Cloudflare Workers AI)(?: · (Llama 3\.3 70B|Gemma 4))? · '
                   r'(Accepted · muted|Playback callback complete)')
    ms = r' \+(\d{1,6}|—) ms'
    details = unique(r'([a-zA-Z0-9@_./:-]{1,120}) · (Reported \$0|Cost not reported)\s+'
        r'First content'+ms+r' · Parsed'+ms+r' · Accepted'+ms+
        r'\s+Review · (Local checks · no second model|On phone|Same service) · accepted\s+'
        r'Caption'+ms+r' · First spoken range'+ms+r'\s+Playback'+ms+r' · End'+ms+
        r' · (Caption range observed|No caption range confirmed)')
    if not title or not details:
        return None
    workers = title[1]=='Cloudflare Workers AI'
    allowed = {'Llama 3.3 70B':'@cf/meta/llama-3.3-70b-instruct-fp8-fast',
               'Gemma 4':'@cf/google/gemma-4-26b-a4b-it'}
    def valid(model):
        if workers:
            return allowed.get(title[2])==model
        return (not title[2] and model.lower()!='openrouter/free' and 'sk-' not in model.lower()
                and re.fullmatch(r'[a-zA-Z0-9_.-]{1,42}/[a-zA-Z0-9._:-]{1,70}',model))
    if not valid(details[1]) or not workers and details[2]!='Reported $0':
        return None
    checks = [label for label in labels if label.startswith('Separate check · ')]
    if details[6]=='Same service':
        receipt = unique(r'Separate check · ([a-zA-Z0-9@_./:-]{1,120}) · (Reported \$0|Cost not reported) · HTTP 200')
        if len(checks)!=1 or not receipt or not valid(receipt[1]) or not workers and receipt[2]!='Reported $0':
            return None
    elif checks:
        return None
    first, parsed, accepted, caption, span, began, end = (
        None if details[i]=='—' else int(details[i]) for i in (3,4,5,7,8,9,10))
    if None in (first,parsed,accepted,caption) or not first<=parsed<=accepted<=caption:
        return None
    muted = title[3]=='Accepted · muted'
    if (muted and any(t is not None for t in (span,began,end))
            or not muted and (began is None or end is None or not accepted<=began<=end or caption>end)
            or (span is not None)!=(details[11]=='Caption range observed')
            or span is not None and not max(caption,began)<=span<=end):
        return None
    prior = [s for s in labels if s.startswith('Original sample · ')]
    changed = [s for s in labels if s.startswith('Correction · ')]
    if len(prior)!=int(correction) or len(changed)!=int(correction):
        return None
    result = dict(service='workers' if workers else 'openrouter', model=title[2] or 'routed model',
        correction=correction, observed=details[2], first_content_ms=first, parsed_ms=parsed,
        accepted_ms=accepted, check=details[6], caption_ms=caption, range_callback_ms=span,
        playback_callback_ms=began, completed_callback_ms=end, billing='unverified', audible='unverified')
    if correction:
        original = prior[0].removeprefix('Original sample · ')
        initial = unique(r'Accepted \+(\d{1,6}) ms · (Playback callback complete|No completed playback)'
                         r'\s+Useful · (Yes|No|Unrated) · Heard · (Yes|No|Unreported)')
        if (not valid(original) or not initial or
                initial[2]=='No completed playback' and initial[4]!='Unreported'):
            return None
        result.update(same_model=original==details[1], initial_accepted_ms=int(initial[1]),
                      initial_useful_selection=initial[3],initial_heard_selection=initial[4])
    return result


def online_stages(labels):
    """Accept one visible route and its bounded, ordered callback timeline.

    Account and consent durations are separate from offsets since the turn.
    A callback is never upgraded to an acoustic or payment observation.
    """
    feature=online_panel(labels)
    if not feature or 'provider' not in feature:
        return None
    # Current Android reports stream parsing, check path and acceptance
    # separately. Preserve legacy panels without fabricating extra stages.
    route = r'(Cloudflare Workers AI|OpenRouter)'
    request = route + r' · Request \+(\d{1,6}) ms · First content \+(\d{1,6}|—) ms'
    modern = re.compile(request + r' · Parsed \+(\d{1,6}) ms'
        r'(?: · Review (integrity|phone|same service) · accepted \+(\d{1,6}) ms)?'
        r'(?: · Separate check · ([a-zA-Z0-9@_./:-]{1,120}) · (Reported \$0|Cost not reported) · HTTP 200)?'
        r' · Accepted \+(\d{1,6}) ms')
    stopped = re.compile(request + r' · Parsed \+— ms · Stopped at (transport|deadline|rate limit)')
    caption = re.compile(r'Caption \+(\d{1,6}|—) ms · First spoken range \+(\d{1,6}|—) ms')
    timelines = []
    normalized = []
    for label in labels:
        line = modern.fullmatch(label)
        stop = stopped.fullmatch(label)
        if line:
            if line[3] == '—':
                return None
            first, parsed, approved = map(int, (line[3],line[4],line[9]))
            reviewed = None if line[6] is None else int(line[6])
            if (not first <= parsed <= approved or reviewed is not None and not parsed <= reviewed <= approved
                    or (line[5]=='same service') != bool(line[7]) or line[7] and
                       ('sk-' in line[7].lower() or line[1]=='Cloudflare Workers AI' and line[7]!=feature['model']
                        or line[1]=='OpenRouter' and (line[8]!='Reported $0' or
                            not re.fullmatch(r'[a-zA-Z0-9_.-]{1,42}/[a-zA-Z0-9._:-]{1,70}',line[7])))):
                return None
            timelines.append(dict(parsed_ms=parsed,check_path=line[5],checked_ms=reviewed,
                                  check_model=line[7],check_cost=line[8]))
            label = f'{line[1]} · Request +{line[2]} ms · First content +{line[3]} ms · Accepted +{approved} ms'
        elif stop and stop[3]=='—':
            label = f'{stop[1]} · Request +{stop[2]} ms · First content +— ms · Accepted +— ms'
        elif re.match(route+r' · Request ',label) and ' · Parsed ' in label:
            return None
        normalized.append(label)
    labels=normalized
    timing=re.compile(r'Account checks · (\d{1,6}) ms · Consent · (\d{1,6}) ms')
    attempt=re.compile(r'(Cloudflare Workers AI|OpenRouter) · Request \+(\d{1,6}) ms · First content \+(\d{1,6}|—) ms · Accepted \+(\d{1,6}|—) ms')
    playback=re.compile(r'Android playback callbacks · Start \+(\d{1,6}|—) ms · (Interrupted|End \+(\d{1,6}|—) ms)')
    reason=re.compile(r'(Cloudflare Workers AI|OpenRouter) · (Recovery · )?(conversation|reasoning|planning|followup) · (hi|en|mixed) · (Unrated · [a-z ]+|Reviewed \d+/\d+ useful · p90 \d+ ms)')
    def rows(pattern):
        return [m for s in labels if (m:=pattern.fullmatch(s))]
    account, events, attempts, scope = rows(timing), rows(playback), rows(attempt), rows(reason)
    if len(account)!=1 or len(events)!=1 or len(scope)!=1 or len(attempts) not in (1,2):
        return None
    def service(label):
        return 'workers' if label=='Cloudflare Workers AI' else 'openrouter'
    decision=scope[0]
    if (service(decision[1])!=feature['provider'] or bool(decision[2])!=(len(attempts)==2)
            or feature['mode']!='both' and len(attempts)!=1
            or decision[3] in ('followup','planning') and len(attempts)!=1):
        return None
    probe, consent=map(int,account[0].groups())
    if consent and feature['mode'] not in ('review','workers-review'):
        return None
    ordered=[]
    for i,row in enumerate(attempts):
        destination=service(row[1])
        start=int(row[2])
        if any(r['provider']==destination for r in ordered) or start<probe+consent-1:
            return None
        if i==0 and len(attempts)==2:
            if row[3]!='—' or row[4]!='—':
                return None
            ordered.append(dict(provider=destination,request_ms=start))
            continue
        if '—' in row.groups() or destination!=feature['provider']:
            return None
        first, approval=map(int,(row[3],row[4]))
        if not start<=first<=approval or (ordered and start<ordered[-1]['request_ms']):
            return None
        ordered.append(dict(provider=destination,request_ms=start,content_ms=first,approval_ms=approval))
    event=events[0]
    began=None if event[1]=='—' else int(event[1])
    end=None if event[3] in ('—',None) else int(event[3])
    if (began is not None and began<ordered[-1]['approval_ms']
            or end is not None and (began is None or end<began)
            or decision[3]=='planning' and began is not None):
        return None
    if timelines:
        if len(timelines)!=1 or (decision[3]=='planning') != (timelines[0]['check_path'] is None):
            return None
        ordered[-1].update(timelines[0])
    captions=rows(caption)
    if len(captions)>1:
        return None
    shown=spoken=None
    if captions:
        shown,spoken=(None if v=='—' else int(v) for v in captions[0].groups())
        if (shown is not None and shown < ordered[-1]['approval_ms'] or spoken is not None and
                (shown is None or began is None or spoken<max(shown,began) or end is not None and spoken>end)):
            return None
    return dict(**feature, caption_ms=shown,range_callback_ms=spoken, task=decision[3], language=decision[4],
                rated=decision[5].startswith('Reviewed '), account_ms=probe, consent_ms=consent,
                attempts=ordered, playback_callback_ms=began, end_callback_ms=end,
                interrupted=event[2]=='Interrupted', audible='unverified')


def online_panel(labels):
    # No free text, identifiers, credentials, prompts or answers leave the
    # device observer. Never infer spoken delivery from account metadata.
    choices={'Automatic · Free online AI · Selected':'automatic',
             'Review each turn · Selected':'review',
             'Cloudflare only · Selected':'workers',
             'Cloudflare review · Selected':'workers-review',
             'Automatic switching · Selected':'both'}
    modes=[choices[s] for s in labels if s in choices]
    rows=[s for s in labels if s.startswith('Last online request · ')]
    if len(rows)!=1 or len(modes)!=1:
        return None
    state=rows[0].removeprefix('Last online request · ')
    answer=re.fullmatch(r'Received · (@cf/google/gemma-4-26b-a4b-it|@cf/meta/llama-3.3-70b-instruct-fp8-fast|[a-zA-Z0-9_.-]+/[a-zA-Z0-9._:-]+) · (\d{1,6}) ms · (Reported \$0|Free eligibility only) · (\d{1,6}) in / (\d{1,6}) out tokens',state)
    if answer and 'sk-' not in answer[1].lower() and all(int(answer[i])>0 for i in (2,4,5)):
        workers=answer[1].startswith('@cf/')
        if modes[0]!='both' and modes[0].startswith('workers')!=workers:
            return None
        if not workers and answer[3]!='Reported $0':
            return None
        return dict(mode=modes[0],provider='workers' if workers else 'openrouter',
                    model=answer[1],request_ms=int(answer[2]),
                    input_tokens=int(answer[4]),output_tokens=int(answer[5]),
                    observed=answer[3],billing='unverified',delivery='unverified')
    reasons={'Free access unverified':'cost','Rate limited':'throttled','Offline':'offline',
             'Check your key':'credentials','Service unavailable':'unavailable','Reply unverified':'rejected'}
    for label,reason in reasons.items():
        if re.fullmatch(re.escape(label)+r' · Using phone(?: · \d{1,6} ms)?',state):
            return dict(mode=modes[0],observed=reason,delivery='unverified')
    if state=='Kept on phone':
        return dict(mode=modes[0],observed='declined',delivery='unverified')


@dataclass(frozen=True)
class Completion:
    engine: str
    task: str
    register: str
    validation: str

    @staticmethod
    def read(label):
        fields = label.split(" · ")
        if len(fields) not in (3, 4) or fields[0] not in MODELS:
            return None
        engine, task, register, *status = fields
        if task not in {'short', 'chat', 'document', 'plan'} or register not in {'en', 'hi', 'mixed'}:
            return None
        if status and status[0] not in {'validated', 'withheld'}:
            return None
        return Completion(engine, task, register, status[0] if status else 'not measured')


@dataclass(frozen=True)
class Route:
    requested: str
    routed: str
    register: str
    selected: str
    completed: str

    @classmethod
    def parse(cls, label):
        # Do not retain the free-text reason, which may be provider-specific.
        match = re.fullmatch(
            r'(plan|short|chat|document) → (plan|short|chat|document) · (en|hi|mixed) · '
            r'([^·]+?) → ([^·]+?) · .+', label)
        if not match:
            return None
        route = cls(*match.groups())
        if route.completed not in MODELS or route.selected not in MODELS:
            return None
        if route.requested != route.routed and not (route.requested == 'chat' and route.routed in {'short','document'}):
            return None
        return route


@dataclass(frozen=True)
class EnginePanel:
    decision: Completion | None
    answer: Completion | None

    @classmethod
    def read(cls, labels):
        groups = [row for row in labels if row.startswith("Mode · ")]
        if len(groups) != 1:
            return None
        parts = re.fullmatch(r"Mode · Automatic\nLast decision · ([^\n]+)\nLast response · ([^\n]+)", groups[0])
        if not parts:
            return None
        values = [None if item == 'None this session' else Completion.read(item) for item in parts.groups()]
        if any(value is None and raw != 'None this session' for value, raw in zip(values, parts.groups())):
            return None
        if values[0] and (values[0].task != 'plan' or values[0].validation != 'not measured'):
            return None
        if values[1] and values[1].task == 'plan':
            return None
        return cls(*values)

    def matched_routes(self, labels):
        # Both panels use an arrow. Only exclude a complete, validated
        # startup section. An unrelated arrow or a clipped trace still
        # invalidates a claimed match.
        attempts = ()
        scope = labels
        if START_LABEL in labels or END_LABEL in labels:
            attempts = startup_samples(labels)
            if not attempts:
                return None
            scope = labels[:labels.index(START_LABEL)] + labels[labels.index(END_LABEL)+1:]
        rows = [label for label in scope if ' → ' in label]
        if len(rows) != 2 or not self.decision or not self.answer or self.answer.validation != 'validated':
            return None
        routes = [Route.parse(label) for label in rows]
        if any(r is None for r in routes):
            return None
        ordered = sorted(routes, key=lambda r: r.routed != 'plan')
        for route, result in zip(ordered, (self.decision,self.answer)):
            if (route.routed,route.register,route.completed) != (result.task,result.register,result.engine):
                return None
        if attempts:
            # A cancelled / withheld last decoder must not inherit the
            # name and validation of the last successful turn.
            if attempts[-1].task != self.answer.task or not any(r.task == 'plan' for r in attempts):
                return None
            decision_index = max(i for i,r in enumerate(attempts) if r.task == 'plan')
            for run in attempts[decision_index:]:
                route = ordered[0 if run.task == 'plan' else 1]
                if (run.outcome not in {'ready','fallback'} or
                        (run.task,run.register,run.selected,run.serving) !=
                        (route.routed,route.register,route.selected,route.completed)):
                    return None
        return tuple(ordered)

    def observed_after(self, start, engine, lang, task='chat'):
        # A cached preference, retained panel or loaded probe is insufficient.
        return bool(start == EnginePanel(None, None) and self.decision and self.answer and
                    self.decision.engine == self.answer.engine == engine and
                    self.decision.register == self.answer.register == lang and
                    self.answer.task == task and self.answer.validation == 'validated')


@dataclass(frozen=True)
class ListeningPanel:
    """Only the pending foreground review. Never an acoustic or approval result."""
    engine: str
    language: str
    task: str
    load: str
    first_callback: int
    recognition: int
    decision: int
    generation: int
    synthesis: int
    completion: int

    @classmethod
    def read(cls, labels):
        panel = EnginePanel.read(labels)
        if not panel or not panel.decision or not panel.answer:
            return None
        scope = [label for label in labels if label.startswith('Listening check · ')]
        if len(scope) != 1 or panel.answer.validation != 'validated':
            return None
        task = scope[0].split(' · ', 2)[1]
        if task != panel.answer.task or task not in {'short', 'chat', 'document'}:
            return None
        headers = [line for line in labels if line.endswith(' ms to playback callback')]
        durations = [line for line in labels if ' · Recognition ' in line and ' · Playback complete ' in line]
        if len(headers) != 1 or len(durations) != 1:
            return None
        heading = re.fullmatch(r'(.+) · (hi|mixed|en) · (\d{1,6}) ms to playback callback', headers[0])
        timing = re.fullmatch(
            r'(Model load|Resident model) · Recognition (\d{1,6}) ms · Decision (\d{1,6}) ms · '
            r'Reply (\d{1,6}) ms · Synthesis (\d{1,6}) ms · Playback complete (\d{1,6}) ms after recognition',
            durations[0])
        if not heading or not timing:
            return None
        engine, lang, first = heading.groups()
        if (engine == 'SmolLM2 360M' or engine != panel.answer.engine or engine != panel.decision.engine
                or lang != panel.answer.register or lang != panel.decision.register):
            return None
        load, *stages = timing.groups()
        row = cls(engine, lang, task, load, int(first), *map(int, stages))
        # Synthesis and planning use the app monotonic clock. Acquisition
        # and UI work can add time outside the measured intervals.
        elapsed = row.first_callback - row.recognition
        if (min(row.decision,row.generation) <= 0 or elapsed <= 0 or row.recognition > 30000 or row.completion < elapsed or
                row.decision + row.generation + row.synthesis > elapsed + 5):
            return None
        return row


@dataclass(frozen=True)
class ReviewHistory:
    engine: str
    register: str
    task: str
    load_ms: int | None
    resident_ms: int | None
    status: str

    @classmethod
    def read(cls, labels):
        # Only measurements from the reloaded panel.
        rows = []
        seen = set()
        for label in labels:
            if ' · Load ' not in label or ' · Resident ' not in label:
                continue
            matched = re.fullmatch(
                r'([^·]+) · (en|hi|mixed) · (short|chat|document) · Load (pending|\d+ ms)'
                r' · Resident (pending|\d+ ms) · (Both reviews recorded|Review pending|[1-9]\d* unsuccessful)',
                label)
            if not matched:
                return None
            engine, lang, task, cold, warm, status = matched.groups()
            key = (engine,lang,task)
            if engine not in MODELS or engine == 'SmolLM2 360M' or key in seen:
                return None
            seen.add(key)
            first, second = [None if value == 'pending' else int(value.split()[0]) for value in (cold,warm)]
            if first is None and second is None or first == 0 or second == 0:
                return None
            if status == 'Both reviews recorded' and not (first and second and max(first,second) <= 3200):
                return None
            rows.append(cls(*key,first,second,status))
        return tuple(rows) or None


def inspect_panel(labels, view, requested=None):
    # One foreground snapshot can report callbacks or labels, never audible output.
    panel = EnginePanel.read(labels)
    if not panel:
        return None
    if view == 'history':
        rows = ReviewHistory.read(labels)
        if rows and (requested is None or all(r.task == requested for r in rows)):
            return rows
        return None
    routes = panel.matched_routes(labels)
    if not routes or requested and routes[1].routed != requested:
        return None
    if view == 'routes':
        return routes
    if view != 'pending' or any(r.selected != r.completed for r in routes):
        return None
    pending = ListeningPanel.read(labels)
    if pending and pending.task == routes[1].routed:
        return pending


@dataclass(frozen=True)
class AutomaticSnapshot:
    # Only structured labels, never user input.
    process: int
    task: str
    history: tuple[ReviewHistory, ...]
    routes: tuple[Route, Route] | None

    @classmethod
    def parse(cls, labels, process, task):
        if type(process) is not int or process < 1 or task not in {'short', 'chat', 'document'}:
            return None
        # Keep an isolated audition or any timing-only screen out of normal usage.
        if any(label.endswith(' ms to playback callback') or
               label.startswith(('Cancel listening check', 'I heard and verified this reply',
                                 'Incorrect, late or missing audio')) for label in labels):
            return None
        scope = [label for label in labels if label.startswith('Listening check · ')]
        if len(scope) != 1 or not scope[0].startswith('Listening check · ' + task + ' · '):
            return None
        if sum(label.startswith('Enable one isolated listening check') for label in labels) != 1:
            return None
        history = inspect_panel(labels, 'history', task)
        panel = EnginePanel.read(labels)
        if not panel or not history:
            return None
        routes = None
        if panel.decision or panel.answer:
            routes = panel.matched_routes(labels)
            if not routes or routes[1].routed != task:
                return None
        elif any(' → ' in label for label in labels):
            return None
        return cls(process, task, tuple(sorted(history, key=lambda r: (r.engine, r.register))), routes)


@dataclass(frozen=True)
class RestartObservation:
    history: ReviewHistory
    decision: Route
    response: Route

    @property
    def disposition(self):
        if any(r.selected != r.completed for r in (self.decision, self.response)):
            return 'fallback observed'
        if all(r.completed == self.history.engine for r in (self.decision, self.response)):
            return 'matching engine labels'
        return 'different selection'

    @classmethod
    def compare(cls, before, reloaded, after, engine, register):
        if not all(isinstance(row, AutomaticSnapshot) for row in (before, reloaded, after)):
            return None
        if before.process == reloaded.process or reloaded.process != after.process:
            return None
        if reloaded.routes or not after.routes or before.task != reloaded.task or before.task != after.task:
            return None
        if before.history != reloaded.history or before.history != after.history:
            return None
        matched = [h for h in after.history if h.engine == engine and h.register == register
                   and h.task == after.task and h.status == 'Both reviews recorded']
        if len(matched) != 1 or any(route.register != register for route in after.routes):
            return None
        return cls(matched[0], *after.routes)


@dataclass(frozen=True)
class MatchedCallbacks:
    # Foreground observations only. A human must independently judge audio.
    load: ListeningPanel
    resident: ListeningPanel
    history: ReviewHistory

    @classmethod
    def compare(cls, cold, warm, panel):
        if not isinstance(panel, AutomaticSnapshot):
            return None
        if not all(isinstance(row, ListeningPanel) for row in (cold, warm)):
            return None
        if cold.load != 'Model load' or warm.load != 'Resident model':
            return None
        scope = cold.engine, cold.language, cold.task
        if scope != (warm.engine, warm.language, warm.task) or panel.task != cold.task:
            return None
        if any(not 0 < row.first_callback <= 3200 for row in (cold, warm)):
            return None
        recorded = [h for h in panel.history if (h.engine, h.register, h.task) == scope]
        if len(recorded) != 1 or recorded[0].status != 'Both reviews recorded':
            return None
        if (recorded[0].load_ms, recorded[0].resident_ms) != (cold.first_callback, warm.first_callback):
            return None
        return cls(cold, warm, recorded[0])


@dataclass(frozen=True)
class StartupSample:
    """Latest local decoder stages. No response, user input or speech grade."""
    task: str
    register: str
    phase: str
    selected: str
    serving: str
    outcome: str
    durations: tuple

    @classmethod
    def parse(cls, label):
        if len(label) > 310:
            return None
        match = re.fullmatch(
            r'(plan|short|chat|document) · (en|hi|mixed) · (first load|switch|reload|resident) · '
            r'([^·\n]+) → ([^·\n]+) · (ready|fallback|cancelled|unavailable)\n([^\n]+)', label)
        if not match:
            return None
        task, register, phase, selected, serving, outcome, stages = match.groups()
        if selected not in MODELS | {'Selecting'} or serving not in MODELS | {'Pending'}:
            return None
        times = {}
        order = ('queue', 'selection', 'file', 'context', 'probe', 'decoder')
        for entry in stages.split(' · '):
            pair = re.fullmatch(r'([a-z]+) (0|[1-9][0-9]{0,5})', entry)
            if not pair or pair[1] not in order or pair[1] in times:
                return None
            times[pair[1]] = int(pair[2])
        if 'queue' not in times or tuple(times) != tuple(name for name in order if name in times):
            return None
        if (selected == 'Selecting') != ('selection' not in times):
            return None
        if (serving == 'Pending') != ('decoder' not in times):
            return None
        base = 'SmolLM2 360M'
        if outcome in ('ready','fallback') and serving == 'Pending':
            return None
        if selected == 'Selecting' and len(times) != 1:
            return None
        if outcome == 'ready' and selected != serving:
            return None
        if outcome == 'fallback' and (selected == base or serving != base):
            return None
        if serving != 'Pending' and serving not in {selected, base}:
            return None
        if phase == 'resident':
            if selected != serving or set(times) != {'queue','selection','decoder'}:
                return None
        else:
            if 'context' in times and 'file' not in times:
                return None
            if 'probe' in times and ('context' not in times or selected == base):
                return None
            if serving != 'Pending' and ('context' not in times or serving != base and 'probe' not in times):
                return None
        return cls(task, register, phase, selected, serving, outcome, tuple(times.items()))


START_LABEL = 'Recent local requests · milliseconds'
END_LABEL = 'Decoder includes validation. Playback timing is separate.'


def startup_samples(labels):
    # Bound to one contiguous panel. Reject clipping, pending rows and any
    # unrecognized field. Durations are per stage, never an audible latency.
    start, end = START_LABEL, END_LABEL
    if labels.count(start) != 1 or labels.count(end) != 1:
        return None
    rows = labels[labels.index(start)+1:labels.index(end)]
    if not 1 <= len(rows) <= 3:
        return None
    samples = tuple(StartupSample.parse(row) for row in rows)
    if not all(samples):
        return None
    loaded = False
    for sample in samples:
        if sample.phase == 'first load' and loaded:
            return None
        loaded |= sample.phase != 'first load' or sample.serving != 'Pending'
    return samples
