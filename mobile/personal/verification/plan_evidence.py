"""Read only the task card, never infer a phone or spoken pass from text."""
from dataclasses import dataclass, field
from datetime import datetime, timezone
import re
from urllib.parse import urlparse, parse_qs

if __package__:
    from .engine_evidence import MODELS
else:
    from engine_evidence import MODELS


@dataclass(frozen=True)
class PlanCard:
    day: str
    engine: str
    tools: frozenset[str]
    offline: bool
    checked: int | None
    ambiguous: bool
    # Only compare within this observation. No origin, coordinate pair
    # or public URL goes into a report.
    location: tuple | None = field(default=None, repr=False)

    @classmethod
    def read(cls, labels, city, earliest, latest):
        # Require a complete, single foreground task, not an aggregated history.
        start = [i for i, s in enumerate(labels) if s.startswith("Travel and weather · ")]
        if len(start) != 1:
            return None
        rows = labels[start[0]:]
        if "Forget active plan" not in rows or "Stop plan" in labels:
            return None
        rows = rows[:rows.index("Forget active plan")]
        # Status rows may precede the route on a partially resolved plan.
        targets = [label for label in rows[2:] if label.split(" → ")[-1].casefold() == city.casefold()]
        if len(rows) < 3 or len(targets) != 1 or any(" → " in row and row not in targets for row in rows):
            return None
        day = rows[0].split(" · ")[-1]
        try:
            datetime.strptime(day, "%Y-%m-%d")
        except ValueError:
            return None
        engine, *tools = rows[1].split(" · ")
        if engine == "Phone" and tools and tools[0] in MODELS:
            engine = tools.pop(0)
        elif engine in {"Reviewed plan", "Local correction"}:
            pass
        elif engine == "Local rules" and len(tools) >= 2:
            tools.pop(0)
        else:
            return None
        kinds = frozenset(tools)
        if not kinds or not kinds <= {"forecast", "rail", "flight", "umbrella", "agenda"}:
            return None
        pending = "No current forecast. Refresh when connected." in rows
        ambiguous = any(s.startswith("1. ") for s in rows)
        if any("Previous forecast only." in s or "Plan paused." in s for s in rows):
            return None
        stamps = []
        location = None
        for label in rows:
            m = re.fullmatch(r"Open-Meteo · GeoNames · [A-Za-z_/+-]+\s+\d+(?:\.\d+)? mm forecast · checked "
                             r"(20\d\d-\d\d-\d\d \d\d:\d\d:\d\d UTC)\s+(https://\S+)", label)
            if not m:
                continue
            try:
                stamp = int(datetime.strptime(m[1], "%Y-%m-%d %H:%M:%S UTC").replace(tzinfo=timezone.utc).timestamp())
                url = urlparse(m[2])
                args = parse_qs(url.query, strict_parsing=True)
                if (url.netloc != "api.open-meteo.com" or url.path != "/v1/forecast" or url.fragment or
                        args.get("daily") != ["rain_sum,showers_sum"] or
                        args.get("timezone") != ["auto"] or args.get("forecast_days") != ["3"] or
                        set(args) != {"daily", "latitude", "longitude", "timezone", "forecast_days"} or
                        any(len(args[key]) != 1 or not abs(float(args[key][0])) <= limit
                            for key, limit in (("latitude", 90), ("longitude", 180))) or
                        not earliest <= stamp <= latest):
                    return None
                if "forecast" not in kinds:
                    return None
                location = tuple(float(args[k][0]) for k in ("latitude", "longitude"))
                stamps.append(stamp)
            except ValueError:
                return None
        if pending + ambiguous + len(stamps) != 1:
            return None
        return cls(day, engine, kinds, pending, stamps[0] if stamps else None, ambiguous, location)
