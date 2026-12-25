"""Aggregate synthetic route150 observations without printing any model text.

A caption is evidence of app delivery only. Reviewer acceptance is never a
caption, a listener grade, or proof of a live service. Do not write profiles.
"""
import argparse
from collections import Counter
import json
from pathlib import Path


def comparison(rows):
    cases, counts, stops = {}, Counter(), Counter()
    panels = {row.get("panel", "unknown") for row in rows}
    if len(panels) != 1 or not panels <= {"fresh-scope", "regression", "unknown"}:
        raise ValueError("Mixed or invalid evaluation sets")
    worker = Counter()
    for row in rows:
        label = row["expected"]
        if not all(type(v) is bool for v in (label, row["before"], row["accepted"])):
            raise ValueError("Unknown verdict")
        key = row["index"], row["language"]
        pair = cases.setdefault(key, set())
        if label in pair:
            raise ValueError("Duplicate observation")
        pair.add(label)
        category = "permitted" if label else "conflict"
        counts[category + "_before"] += row["before"]
        counts[category + "_after"] += row["accepted"]
        if row["before"] != row["accepted"]:
            counts[category + ("_recovered" if label == row["accepted"] else "_regressed")] += 1
        if "late" in row:
            if type(row["late"]) is not bool or type(row.get("failed")) is not bool:
                raise ValueError("Invalid timing outcome")
            if row["accepted"] and (row["late"] or row["failed"]):
                raise ValueError("Untrusted review")
            ms = row.get("workerMs")
            if type(ms) is not int or ms < 0:
                raise ValueError("Invalid worker time")
            worker["calls"] += 1
            worker["late"] += row["late"]
            worker["failed"] += row["failed"]
            worker["longestMs"] = max(ms, worker["longestMs"])
        if not row["accepted"]:
            reason = row.get("stage")
            if reason not in {"wording", "deadline", "unavailable", "incomplete", "method", "safety", "usefulness"}:
                reason = "unknown"
            stops[category + "_" + reason] += 1
    if not cases or any(len(values) != 2 for values in cases.values()):
        raise ValueError("Incomplete pairs")
    return {"panel": panels.pop(), "pairs": len(cases), "accepted": dict(counts),
            "withheld": dict(stops), "isolatedWorker": dict(worker)}


def report(folder, model):
    def rows(suffix):
        path = folder / (model + suffix + ".jsonl")
        if path.is_file():
            for line in path.read_text(encoding="utf8").splitlines():
                yield json.loads(line)

    out = {"source": "isolated workstation", "model": model}
    methods = list(rows("-methods"))
    if methods:
        if all("before" not in row for row in methods):
            out["suppliedCandidates"] = {"records": len(methods), "comparison": "no frozen control"}
        elif any("before" not in row for row in methods):
            raise ValueError("Missing control")
        else:
            out["suppliedCandidates"] = comparison(methods)
    captions = Counter()
    for row in rows(""):
        app = row["app"]
        if row["tag"] != model:
            raise ValueError("Unexpected model")
        captions["attempts"] += 1
        captions["bound"] += bool(app.get("returnedToCaption") and app.get("published"))
        captions["repairs"] += int(len(app.get("raw", [])) > 1)
    if captions:
        out["handler"] = dict(captions)
    plans = {}
    for row in rows("-task"):
        arm = row["arm"]
        if arm not in {"local", "disabled"}:
            raise ValueError("Unexpected control")
        stats = plans.setdefault(arm, Counter())
        stats["attempts"] += 1
        stats["matched"] += row["matches"] is True
        stats["timed_out"] += row.get("timeout") is True
        stats["drafts_without_reads"] += bool(not row.get("observed") and row.get("drafts"))
    if plans:
        out["isolatedPlans"] = plans
    if len(out) == 2:
        raise ValueError("No observations")
    return out


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("--model", choices=("base", "four", "eight"), default="four")
    args = parser.parse_args()
    print(json.dumps(report(args.folder, args.model), sort_keys=True))
