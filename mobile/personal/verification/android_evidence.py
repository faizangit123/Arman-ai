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
    providers: set[str] = field(default_factory=set)
    marker: bool = False
    unavailable: bool = False
    citations: set[str] = field(default_factory=set)
    checked: dict[str, str] = field(default_factory=dict)
    linked: set[str] = field(default_factory=set)
    timing: str | None = None
    observed_order: dict[int, str] = field(default_factory=dict)
    last_page: tuple = ()
    repeated: int = 0

    def see(self, labels):
        visible = "\n".join(labels)
        current = "web sources · " + self.subject
        if "Stop checking sources" in visible or "Finding public sources" in visible:
            return "checking"
        if "Web sources · " in visible and current not in visible.lower():
            return "different"
        self.marker |= current in visible.lower()
        self.unavailable |= any(word in visible for word in (
            "Earlier results only.", "Earlier results. Refresh", "Refresh failed.",
            "I couldn’t verify an answer.", "Jawab verify nahi hua.", "web check timed out"))
        # Treat an attribution as one answer, never pool single-source replies.
        for label in labels:
            named = {site.lower() for pattern in (QUOTE, LEADING_SOURCE) for site in pattern.findall(label)}
            if self.subject in label.lower() and len(named) >= 2:
                self.citations = named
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
                    stamp = time[1] if moment <= datetime.now(timezone.utc) else None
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
        page = tuple(labels)
        self.repeated = self.repeated + 1 if page == self.last_page else 0
        self.last_page = page
        return "observed"

    def coverage(self):
        prior = max(self.previous.values(), default="")
        # Equal timestamps on independent pages are fine. An older answer
        # cannot establish a refresh of the current turn.
        return {host: stamp for host, stamp in self.checked.items()
                if host in self.citations and host in self.linked
                and host in self.observed_order.values() and stamp > prior}

    def ready(self):
        return bool(self.marker and self.providers and not self.unavailable and
                    len({publisher(h) for h in self.coverage()}) >= 2)

    def report(self):
        return {"providers": sorted(self.providers), "source_cards": len(self.observed_order),
                "matched_checks": self.coverage(), "topic": self.marker,
                "unavailable": self.unavailable, "entry": "typed Android",
                "automatic_playback": "unverified", "audible_speech": "unverified"}
