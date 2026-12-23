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
    providers: set[str] = field(default_factory=set)
    marker: bool = False
    unavailable: bool = False
    citations: set[str] = field(default_factory=set)
    checked: dict[str, str] = field(default_factory=dict)
    linked: set[str] = field(default_factory=set)
    timing: str | None = None
    answer_minutes: dict[str, str] = field(default_factory=dict)
    observed_order: dict[int, str] = field(default_factory=dict)
    last_page: tuple = ()
    repeated: int = 0
    pair: tuple[str, tuple[tuple[str,str], ...]] | None = None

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
        visible = "\n".join(labels)
        current = "web sources · " + self.subject
        if "Stop checking sources" in visible or "Finding public sources" in visible:
            return "checking"
        headings = {label.casefold() for label in labels if label.startswith('Web sources · ')}
        if headings and headings != {current}:
            return "different"
        self.marker |= current in headings
        self.link_comparison(labels)
        self.unavailable |= any(word in visible for word in (
            "Earlier results only.", "Earlier results. Refresh", "Refresh failed.",
            "I couldn’t verify an answer.", "Jawab verify nahi hua.", "web check timed out"))
        # Treat an attribution as one answer, never pool single-source replies.
        for label in labels:
            named = {site.lower() for pattern in (QUOTE, LEADING_SOURCE) for site in pattern.findall(label)}
            if self.subject in label.lower() and len(named) >= 2:
                self.citations = named
                self.answer_minutes = attributed_minutes(label)
            if label.startswith("From request acceptance · Typed ·") and "Audio not measured." in label:
                self.timing = label
        # A clipped heading might be absent. A checked label immediately above
        # a validated URL still binds to that URL, never to another scroll page.
        stamp = host = None
        for label in labels:
            heading = SOURCE.match(label)
            if heading:
                host = heading[2].lower()
                self.observed_order[int(heading[1])] = host
                stamp = None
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
                        self.checked[site] = stamp
                host = stamp = None
            if label.startswith("Open source "):
                host = stamp = None
            self.providers.update(re.findall(r"\b(mwmbl|wiby) · [1-9]\d* eligible links", label))
        # Use a process-local comparison only. Do not retain screen contents.
        page = (hash(tuple(labels)), len(labels))
        self.repeated = self.repeated + 1 if page == self.last_page else 0
        self.last_page = page
        return "observed"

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
                "matched_checks": self.coverage(), "topic": self.marker,
                "unavailable": self.unavailable, "entry": entry, "comparison_card": self.comparison(),
                "matched_answer_times": bool(self.timed_comparison()),
                "automatic_playback": "unverified", "audible_speech": "unverified"}
