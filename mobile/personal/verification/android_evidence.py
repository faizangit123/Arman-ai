"""Read Android evidence without saving chat content, screen dumps or voice data."""
from dataclasses import dataclass, field
from datetime import datetime, timezone
import re
from urllib.parse import urlsplit

STAMP = r"20\d\d-\d\d-\d\d \d\d:\d\d:\d\d UTC"
SOURCE = re.compile(r"Read source (\d+) · ([a-z0-9.-]+\.[a-z]{2,})(?:$|[, \n])", re.I)
QUOTE = re.compile(
    r"(?<![/\w.])([a-z0-9.-]+\.[a-z]{2,})(?:\s+(?:reports|says|states|ke mutabik|ke anusaar|के अनुसार|के मुताबिक)[,:\s]+|:\s+(?=\S))",
    re.I)
LEADING_SOURCE = re.compile(r"\baccording to\s+([a-z0-9.-]+\.[a-z]{2,}),\s+(?=\S)", re.I)


ANSWER_CHECK = re.compile(
    r'(?:\b(?:checked(?: at)?|check time|jaanch|check kiya(?: gaya)?)\b|ज[ा]ं?च(?: का समय)?|जाँच(?: का समय)?)'
    r'\s*[:–-]?\s*([01]\d:[0-5]\d|2[0-3]:[0-5]\d) UTC(?!\w)', re.I)


def attributed_minutes(label):
    # One displayed reply only. Never retain quotes, query text or full URLs.
    matches = sorted([*QUOTE.finditer(label), *LEADING_SOURCE.finditer(label)], key=lambda match: match.start())
    if len(matches) != 2 or len(ANSWER_CHECK.findall(label)) != 2:
        return {}
    result = {}
    for pos, match in enumerate(matches):
        host = match.group(1).lower()
        end = matches[pos+1].start() if pos+1 < len(matches) else len(label)
        clocks = ANSWER_CHECK.findall(label[match.end():end])
        if len(clocks) != 1 or host in result:
            return {}
        result[host] = clocks[0]
    return result


def bounds(node):
    value = node.get("bounds", "")
    if re.fullmatch(r"\[\d+,\d+\]\[\d+,\d+\]", value):
        return tuple(map(int, re.findall(r"\d+", value)))


def swipe(tree, package, earlier):
    """Choose the largest scrollable app area. Do not swipe another package."""
    rects = [bounds(node) for node in tree.iter("node")
             if node.get("package") == package and node.get("scrollable") == "true"]
    usable = [(x, y, right, bottom) for x, y, right, bottom in filter(None, rects)
              if right - x >= 80 and bottom - y >= 150]
    if not usable:
        return None
    x, y, right, bottom = max(usable, key=lambda r: (r[2] - r[0]) * (r[3] - r[1]))
    middle = (x + right) // 2
    steps = [y + int((bottom - y) * fraction) for fraction in (.28, .73)]
    if not earlier:
        steps.reverse()
    return tuple(map(str, (middle, steps[0], middle, steps[1], 320)))


def labels_of(tree, package):
    return [label.strip() for node in tree.iter("node") if node.get("package") == package
            for key in ("text", "content-desc") if (label := node.get(key, "")).strip()]


def public_words(words, label):
    # Include combining marks when bounding Hindi words. A prefix of a
    # longer topic cannot substantiate a corrected or refined question.
    return bool(re.search(r'(?<![\w\u0900-\u0963])' + re.escape(words) +
                          r'(?![\w\u0900-\u0963])', label, re.I))


def publisher(host):
    suffix = 3 if re.search(r"\.(?:co|com|org|net|ac|gov|edu)\.[a-z]{2}$", host) else 2
    return ".".join(host.lower().split(".")[-suffix:])


def public_host(url):
    try:
        parts = urlsplit(url)
        if (parts.scheme == "https" and parts.hostname and not parts.username and
                not parts.password and not parts.query and not parts.fragment and
                parts.port is None):
            return parts.hostname.lower().removeprefix("www.")
    except ValueError:
        pass
    return None


@dataclass
class WebObservation:
    subject: str
    previous: dict[str, str] = field(default_factory=dict)
    requested: datetime | None = None
    refinement: str = ""
    providers: set[str] = field(default_factory=set)
    provider_status: dict[str, list[str]] = field(default_factory=dict)
    mechanism: bool = False
    marker: bool = False
    unavailable: bool = False
    citations: set[str] = field(default_factory=set)
    checked: dict[str, str] = field(default_factory=dict)
    linked: set[str] = field(default_factory=set)
    answer_minutes: dict[str, str] = field(default_factory=dict)
    observed_order: dict[int, str] = field(default_factory=dict)
    last_page: tuple = ()
    repeated: int = 0
    pair: tuple[str, tuple[tuple[str,str], ...]] | None = None

    evidence_state: str | None = None

    # Definition links are attached to explicit card labels. Preserve only
    # publisher and UTC check time; never retain a passage or the URL.
    definition_cards: dict[str, str] = field(default_factory=dict)

    def definition_links(self):
        count = {'attributed': 1, 'definition': 2}.get(self.evidence_state)
        if (not count or len(self.definition_cards) != count or not self.marker or
                not self.providers or self.unavailable):
            return 0
        now = datetime.now(timezone.utc)
        prior = max(self.previous.values(), default='')
        groups = set()
        for site, stamp in self.definition_cards.items():
            if (self.checked.get(site) != stamp or site not in self.linked or
                    site not in self.observed_order.values() or stamp <= prior):
                return 0
            at = datetime.strptime(stamp, '%Y-%m-%d %H:%M:%S UTC').replace(tzinfo=timezone.utc)
            if not 0 <= (now-at).total_seconds() < 300:
                return 0
            group = publisher(site)
            groups.add('wikipedia.org' if group == 'kiddle.co' else group)
        return count if len(groups) == count else 0

    def compared_pages(self):
        # A paired research card is inspectable even when a concise
        # answer omits names and times. It cannot establish what was said.
        if (self.evidence_state!='paired' or not self.marker or not self.providers
                or self.unavailable or not self.pair):
            return False
        now = datetime.now(timezone.utc)
        prior = max(self.previous.values(),default='')
        seen = set()
        for host, checked in self.pair[1]:
            if (self.checked.get(host)!=checked or host not in self.linked or
                    host not in self.observed_order.values() or checked<=prior):
                return False
            at = datetime.strptime(checked,'%Y-%m-%d %H:%M:%S UTC').replace(tzinfo=timezone.utc)
            if not 0 <= (now-at).total_seconds() < 300:
                return False
            seen.add(publisher(host))
        return len(seen)==2

    def prior_offline(self, labels, prior):
        # An offline mention in the transcript and a single surviving
        # source are insufficient. Bind both prior publishers to their
        # own checked links, plus the application's stale report marker.
        offline = any(line == 'offline' for label in labels for line in label.splitlines())
        return bool(offline and self.marker and self.unavailable and
                    'Earlier results. Refresh to check for changes.' in labels and
                    len({publisher(host) for host in prior}) >= 2 and
                    all(self.checked.get(host) == when and host in self.observed_order.values()
                        and host in self.linked for host, when in prior.items()))

    def comparison(self):
        if not self.pair or not self.ready():
            return None
        relation, cards = self.pair
        covered = self.coverage()
        if len({publisher(host) for host, _ in cards}) != 2:
            return None
        if all(covered.get(host) == when for host, when in cards):
            return relation
        return None

    def timed_comparison(self):
        relation = self.comparison()
        if not relation or not self.pair:
            return None
        expected = {host: when[11:16] for host, when in self.pair[1]}
        return relation if expected == self.answer_minutes else None

    def link_comparison(self, labels):
        # Only retain public site names, UTC checks and the bounded label.
        # Never stitch two halves of a comparison from different screens.
        for i, label in enumerate(labels):
            relation = re.fullmatch(
                r'(figures differ|units differ|years differ|publication dates differ|polarity differs|same figure|same posted hours|posted hours differ)'
                r' · Scope unconfirmed|scope unverified', label)
            if not relation:
                continue
            if 'hours' in (relation[1] or '') and (not i or not re.fullmatch(
                    r'(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday) · Holiday exceptions unverified', labels[i-1])):
                self.pair = None
                continue
            cards = []
            for row in labels[i+1:i+3]:
                item = re.fullmatch(r'([a-z0-9.-]+\.[a-z]{2,}) · (?:[^·\n]{1,60} · )?(' + STAMP + r')', row)
                if item:
                    cards.append(item.groups())
            self.pair = (relation[1] or 'scope unverified', tuple(cards)) if len(cards) == 2 else None

    def see(self, labels):
        # A complete refresh can replace an earlier generation on one
        # screen. Reprocess that screen once, with no inherited evidence.
        had_sources = bool(self.checked or self.observed_order)
        result = self._frame(labels)
        if result == 'different' and had_sources and any(label.startswith('Web sources · ') for label in labels):
            return self._frame(labels)
        return result

    def _frame(self, labels):
        visible = "\n".join(labels)
        # Match the entire normalized question in the route. The cited
        # text must name the subject but need not repeat the question verb.
        current = "web sources · " + self.subject + (" work" if self.mechanism else "")
        if self.refinement:
            current += ' ' + self.refinement
        if "Stop checking sources" in visible or "Finding public sources" in visible:
            self.discard()
            return "checking"
        headings = {label.casefold() for label in labels if label.startswith('Web sources · ')}
        if headings and headings != {current}:
            self.discard()
            return "different"
        states = {'Compared two independent pages':'paired',
                  'One reference · attributed definition':'attributed',
                  'Two independent definitions':'definition',
                  'Subject or property not confirmed':'scope',
                  'Sources differ · check both passages':'disagreement',
                  'A current publication date could not be verified':'stale',
                  'Independent evidence incomplete':'insufficient'}
        if headings:
            visible_states = [states[label] for label in labels if label in states]
            if len(visible_states)>1 or visible_states and self.evidence_state not in (None,visible_states[0]):
                self.discard()
                return 'different'
            if visible_states:
                self.evidence_state = visible_states[0]
        self.marker |= current in headings
        self.link_comparison(labels)
        self.unavailable |= any(word in visible for word in (
            "Earlier results only.", "Earlier results. Refresh", "Refresh failed.",
            "I couldn’t verify an answer.", "Jawab verify nahi hua.", "web check timed out"))
        # Treat an attribution as one answer, never pool single-source replies.
        for label in labels:
            named = {site.lower() for pattern in (QUOTE, LEADING_SOURCE) for site in pattern.findall(label)}
            # A refinement must be visible in the same attributed answer.
            # A stale prior answer on the transcript is never sufficient.
            aligned = all(public_words(word, label) for word in self.refinement.split())
            if aligned and public_words(self.subject, label) and len(named) >= 2:
                self.citations = named
                self.answer_minutes = attributed_minutes(label)
        # A clipped heading might be absent. A checked label immediately above
        # a validated URL still binds to that URL, never to another scroll page.
        stamp = host = None
        definition = False
        for label in labels:
            heading = SOURCE.match(label)
            if heading:
                host = heading[2].lower()
                index = int(heading[1])
                if self.observed_order.get(index, host) != host:
                    self.discard()
                    return "different"
                self.observed_order[index] = host
                stamp = None
                definition = False
            if host and not stamp and label == 'Used in the definition':
                definition = self.evidence_state in ('attributed', 'definition')
            time = re.match(r"Checked (" + STAMP + r")", label)
            if time:
                try:
                    moment = datetime.strptime(time[1], "%Y-%m-%d %H:%M:%S UTC").replace(tzinfo=timezone.utc)
                except ValueError:
                    stamp = None
                else:
                    now = datetime.now(timezone.utc)
                    current = not self.requested or moment >= self.requested.replace(microsecond=0)
                    stamp = time[1] if current and 0 <= (now - moment).total_seconds() < 900 else None
            if label.startswith("https://"):
                site = public_host(label)
                if site and (host is None or site == host):
                    self.linked.add(site)
                    if stamp:
                        if self.checked.get(site, stamp) != stamp:
                            self.discard()
                            return "different"
                        self.checked[site] = stamp
                        if definition and site == host:
                            self.definition_cards[site] = stamp
                host = stamp = None
            if label.startswith("Open source "):
                host = stamp = None
            # Provider counts measure discovery only. Preserve negative
            # results even if another provider succeeded for this subject.
            # Ignore raw site failures, URLs and arbitrary chat fragments.
            for line in label.splitlines():
                status = re.fullmatch(
                    r'(mwmbl|wiby) · (0 eligible links|[1-9]\d{0,4} eligible links|quota reached|sign-in required|'
                    r'access denied|payment required|timed out|offline|network unavailable|redirect declined|unavailable)',
                    line)
                if status:
                    provider, result = status.groups()
                    seen = self.provider_status.setdefault(provider, [])
                    if result not in seen:
                        seen.append(result)
                    if result[0] in '123456789':
                        self.providers.add(provider)
        # Use a process-local comparison only. Do not retain screen contents.
        page = (hash(tuple(labels)), len(labels))
        self.repeated = self.repeated + 1 if page == self.last_page else 0
        self.last_page = page
        return "observed"

    def discard(self):
        # Never pool visible fragments across interrupted requests.
        self.evidence_state = None
        self.marker = self.unavailable = False
        self.pair = None
        self.provider_status.clear()
        self.last_page = ()
        self.repeated = 0
        for group in (self.citations, self.answer_minutes, self.providers, self.checked,
                      self.linked, self.observed_order, self.definition_cards):
            group.clear()

    def coverage(self):
        prior = max(self.previous.values(), default="")
        # Equal timestamps on independent pages are fine. An older answer
        # cannot establish a refresh of the current turn.
        now = datetime.now(timezone.utc)
        return {host: stamp for host, stamp in self.checked.items()
                if 0 <= (now - datetime.strptime(stamp, '%Y-%m-%d %H:%M:%S UTC').replace(tzinfo=timezone.utc)).total_seconds() < 900
                and host in self.citations and host in self.linked
                and host in self.observed_order.values() and stamp > prior}

    def ready(self):
        return bool(self.marker and self.providers and not self.unavailable and
                    len({publisher(h) for h in self.coverage()}) >= 2)

    def report(self, entry="typed Android"):
        return {"providers": sorted(self.providers), "source_cards": len(self.observed_order),
                "discovery_status": {key: list(values) for key, values in self.provider_status.items()},
                "mechanism_query": self.mechanism and self.marker,
                "refined_topic": bool(self.refinement and self.marker),
                "matched_checks": self.coverage(), "topic": self.marker,
                "unavailable": self.unavailable, "entry": entry, "comparison_card": self.comparison(),
                "matched_answer_times": bool(self.timed_comparison()),
                "definition_links": self.definition_links(),
                "research_card": self.evidence_state, "paired_links": self.compared_pages(),
                "automatic_playback": "unverified", "audible_speech": "unverified"}


# Read only the app's generated timing labels. Reject arbitrary UI text even
# when it has the same prefix. These numbers never serve as listener evidence.
_REASONS = 'execution|grounding|meaning|time|speaker|intent|focus|language|schema|agreement|recipient'
_WORDING = re.compile(
    r'(load and probe|queue and setup|draft|repair|assessment|facts|duplicate|complete|withheld|deadline|interrupted)'
    r'(?: \((' + _REASONS + r')\))? ([0-9]{1,8}) ms')
_CALLBACK = re.compile(
    r'(progress playback|result ready|reply playback|playback complete|playback issue|stop call returned in)'
    r' ([0-9]{1,8}) ms')


def wording_metrics(label):
    if not label.startswith('Wording · ') or len(label) > 768:
        return None
    parts = label.split(' · ')[1:]
    if not parts or len(parts) > 14:
        return None
    stages, elapsed, previous = [], 0, ''
    transitions = {
        '': {'load and probe', 'model resident', 'queue and setup'},
        'load and probe': {'queue and setup'}, 'model resident': {'queue and setup'},
        'queue and setup': {'draft'}, 'draft': {'facts'},
        'facts': {'assessment', 'repair'}, 'assessment': {'repair'},
        'repair': {'facts', 'duplicate'}, 'duplicate': set(),
    }
    for index, token in enumerate(parts):
        if token == 'model resident':
            name, reason, ms = token, None, 0
        else:
            match = _WORDING.fullmatch(token)
            if not match:
                return None
            name, reason, ms = match[1], match[2], int(match[3])
        if name in ('complete', 'withheld', 'deadline', 'interrupted'):
            if reason or index != len(parts)-1 or elapsed > ms:
                return None
            if name == 'complete' and (previous not in ('facts', 'assessment') or stages[-1][2]):
                return None
            return dict(stages=stages, outcome=name, total_ms=ms)
        if name not in transitions[previous] or name == 'repair' and any(s[0] == 'repair' for s in stages):
            return None
        if name == 'repair' and (not reason or stages[-1][2] != reason):
            return None
        if reason and name not in ('assessment', 'facts', 'repair', 'duplicate'):
            return None
        previous = name
        elapsed += ms
        stages.append((name, ms, reason))
    return None


def typed_timing(labels):
    return _turn_timing(labels, ('Typed',))


def voice_timing(labels):
    # The input label identifies a recognition callback, not a human speaker.
    return _turn_timing(labels, ('Speech result', 'Partial speech result', 'Spoken correction'))


def _turn_timing(labels, accepted):
    suffix = '. Android callbacks only. Audio not measured.'
    samples = [label for label in labels if label.startswith('From request acceptance · ')]
    if len(samples) != 1 or not samples[0].endswith(suffix):
        return None
    fields = samples[0][:-len(suffix)].split(' · ')
    if len(fields) < 3 or fields[1] not in accepted:
        return None
    times = {}
    for token in fields[2:]:
        if token == 'stop requested':
            if token in times:
                return None
            times[token] = True
            continue
        m = _CALLBACK.fullmatch(token)
        if not m or m[1] in times:
            return None
        times[m[1]] = int(m[2])
    # These are mutually exclusive terminal paths in turnTiming.mark.
    if sum(key in times for key in ('playback complete', 'playback issue', 'stop requested',
                                    'stop call returned in')) > 1:
        return None
    if 'playback complete' in times and ('reply playback' not in times or
            times['reply playback'] > times['playback complete'] or
            any(key in times for key in ('playback issue', 'stop requested', 'stop call returned in'))):
        return None
    clauses = [wording_metrics(label) for label in labels if label.startswith('Wording · ')]
    if len(clauses) > 6 or None in clauses:
        return None
    return dict(entry=fields[1].lower(), callbacks_ms=times, visible_clauses=clauses,
                audible_speech='unverified', physical_speaker='unverified')


_READ_SAMPLE = re.compile(
    r'Last (phone|web) check · (\d{1,3}) started · peak (\d) · longest wait '
    r'(\d{1,8}(?:[.]\d{1,16})?) ms · (\d{1,8}(?:[.]\d{1,16})?) (ms|s) elapsed')


_QUESTIONS = re.compile(
    r'Questions · ([0-9]{1,3}) started · peak ([0-9]) · longest wait '
    r'([0-9]{1,8}(?:[.][0-9]{1,16})?) ms · ([0-9]{1,8}[.][0-9]) s')
_TRANSPORT = re.compile(
    r'Network · ([1-9][0-9]{0,6}) attempts · peak ([1-3]) · longest wait '
    r'([0-9]{1,8}) ms(?: · ([1-3]) still closing)?')


def read_metrics(labels):
    """Parse phone and web worker counters, never infer cross-queue overlap.

    No chat, source, URL, message, contact or profile is captured. A worker
    can time out, fail or be cancelled, so it is not a successful read.
    """
    records = {}
    transport = None
    current_panel = False
    for label in labels:
        if label.startswith('Network · '):
            sample = _TRANSPORT.fullmatch(label)
            if not sample:
                return None
            attempts, peak, queued, active = map(int, sample.groups('0'))
            if active > peak or peak > attempts:
                return None
            item = dict(attempts=attempts, peak_requests=peak, longest_wait_ms=queued,
                        still_closing=active, provider_success='unverified')
            if transport is not None and transport != item:
                return None
            transport = item
            continue
        if label.startswith('Questions · '):
            questions = _QUESTIONS.fullmatch(label)
            if not questions:
                return None
            current_panel = True
            lane, unit = 'web', 's'
            count, peak, queued, elapsed = questions.groups()
        elif label.startswith(('Last phone check · ', 'Last web check · ')):
            matched = _READ_SAMPLE.fullmatch(label)
            if not matched:
                return None
            lane, count, peak, queued, elapsed, unit = matched.groups()
        else:
            continue
        count, peak = int(count), int(peak)
        if count > (100 if lane == 'web' else 10) or peak > min(3, count) or bool(peak) != bool(count):
            return None
        if (lane == 'web') != (unit == 's'):
            return None
        duration = float(elapsed) * (1000 if unit == 's' else 1)
        # Web UI rounds seconds to one decimal place. Never overstate precision.
        resolution = 100 if unit == 's' else 1
        if float(queued) > duration + resolution/2:
            return None
        record = dict(started=count, peak_workers=peak, last_start_ms=round(float(queued)),
                      elapsed_ms=round(duration), display_resolution_ms=resolution)
        if lane in records and records[lane] != record:
            return None
        records[lane] = record
    if not records:
        return None
    result = dict(queues=records, cross_queue_overlap='unverified', completed_reads='unverified')
    # Multiple discovery and page requests can serve one logical question.
    # Require both counters on one screen. Never add peaks across lanes.
    if transport and current_panel:
        web = records['web']
        if not web['started'] or transport['longest_wait_ms'] > web['elapsed_ms'] + 50:
            return None
        result['transport'] = transport
    return result


class GroupEvidence:
    """Inspect a fresh typed run. One screen may expose only part of the list."""
    def __init__(self, topics):
        if not 2 <= len(topics) <= 4 or len(set(topics)) != len(topics):
            raise ValueError('Use two to four distinct synthetic topics')
        self.topics = tuple(topics)
        self.reset()

    def reset(self):
        self.rows = set()
        self.workers = None
        self.header = None

    def observe(self, labels):
        if any(s.startswith(('Stop checking sources', 'Retry question ', 'Resume question ', 'Pause question ')) for s in labels):
            self.reset()
            return
        for label in labels:
            header = re.fullmatch(r'Research · (\d+) of (\d+) with sources', label)
            if header:
                if tuple(map(int, header.groups())) != (len(self.topics),)*2:
                    self.reset()
                    return
                self.header = label
        if not self.header:
            return
        if any(s.startswith('Questions · ') for s in labels):
            counters = read_metrics(labels)
            web = counters and counters['queues'].get('web')
            if not web or web['started'] != len(self.topics) or self.workers and web != self.workers:
                self.reset()
                return
            self.workers = web
        for label in labels:
            row = re.fullmatch(r'(\d+)\. (.+?)(?:,? (?:[1-9]\d* sources? · Read answer))?', label)
            if not row:
                continue
            index = int(row[1])-1
            if not 0 <= index < len(self.topics) or row[2].casefold() != self.topics[index]:
                self.reset()
                return
            self.rows.add(index)
        if self.workers and len(self.rows) == len(self.topics):
            return dict(sourced_rows=len(self.rows), workers=self.workers,
                        provider_success='unverified', audible_speech='unverified')
