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


def binding_summary(rows):
    """Count isolated drafts and returned text. The log contains no listener verdicts."""
    stops = {"wording", "deadline", "unavailable", "incomplete", "method", "safety", "usefulness",
             "off-topic", "partial", "contradicted", "incoherent", "wrong-language", "uncertain",
             "parameters", "response format", "model", "incomplete stream", "answer review"}
    previous, seen, counts = {}, set(), {}
    for row in rows:
        i, lang, follow = row.get("index"), row.get("lang"), row.get("follow")
        ok, elapsed = row.get("accepted"), row.get("ms")
        if (type(i) is not int or not 0 <= i < 1000 or lang not in ("en", "hi", "mixed")
                or type(follow) is not bool or type(ok) is not bool or (i, follow) in seen
                or (elapsed is not None and (type(elapsed) is not int or elapsed < 0))):
            raise ValueError("Invalid isolated observation")
        if follow and previous.get(i) != lang:
            raise ValueError("Correction requires a matching accepted first answer")
        seen.add((i, follow))
        draft, returned = row.get("draft"), row.get("delivered")
        stage = row.get("stage")
        if (ok and (not isinstance(draft, str) or not draft.strip() or not isinstance(returned, str)
                    or not returned.strip() or stage != "accepted" or elapsed is None)
                or not ok and (returned is not None or stage == "accepted")):
            raise ValueError("Conflicting publication evidence")
        if ok and not follow:
            previous[i] = lang
        key = lang + ("_correction" if follow else "_initial")
        bucket = counts.setdefault(key, Counter())
        bucket["attempts"] += 1
        bucket["drafts"] += int(isinstance(draft, str) and bool(draft.strip()))
        bucket["returned"] += ok
        if elapsed is not None:
            bucket["timed"] += 1
            bucket["slowestGenerationMs"] = max(bucket["slowestGenerationMs"], elapsed)
        if row.get('reviewMs') is not None:
            review = row['reviewMs']
            if type(review) is not int or review < 0:
                raise ValueError('Invalid review duration')
            bucket['classificationCalls'] += 1
            bucket['slowestClassificationMs'] = max(review, bucket['slowestClassificationMs'])
        if not ok:
            bucket["stop_" + (stage if stage in stops else "unknown")] += 1
    if not counts:
        raise ValueError("No isolated attempts")
    return counts


def supplied_summary(rows):
    """A fixed four-way probe of classification, never a generation grade."""
    seen, results = set(), {}
    for row in rows:
        language, index = row.get("lang"), row.get("index")
        key = language, index
        if (language not in ("hi", "en", "mixed") or type(index) is not int or
                not 0 <= index < 4 or key in seen or type(row.get("returned")) is not bool):
            raise ValueError("Invalid classifier observation")
        seen.add(key)
        stage, accepted = row.get("review"), row["returned"]
        if (stage == "accepted") != accepted:
            raise ValueError("Inconsistent return evidence")
        group = results.setdefault(language, Counter())
        group["attempts"] += 1
        if index == 0:
            group["kept" if accepted else "lost"] += 1
        else:
            group["falseAccept" if accepted else "withheld"] += 1
        if type(row.get("ms")) is int and row["ms"] >= 0:
            group["classificationCalls"] += 1
            group["slowestClassificationMs"] = max(group["slowestClassificationMs"], row["ms"])
        if not accepted:
            # Do not count a timeout or a failed decode as a valid judgement.
            group["negativeVerdicts"] += stage in {"partial", "off-topic", "contradicted", "wrong-language", "incoherent"}
            group["incomplete"] += stage in {"deadline", "incomplete", "unavailable"}
    if len(seen) != 12:
        raise ValueError("Incomplete classifier panel")
    return results


def report(folder, model):
    def rows(suffix):
        path = folder / (model + suffix + ".jsonl")
        if path.is_file():
            for line in path.read_text(encoding="utf8").splitlines():
                yield json.loads(line)

    out = {"source": "isolated workstation", "model": model}
    binding = folder / "isolated-binding.jsonl"
    if model == "four" and binding.is_file():
        out["syntheticTransport"] = binding_summary(
            json.loads(line) for line in binding.read_text(encoding="utf8").splitlines())
    provided = folder / "supplied-review.jsonl"
    if model == "four" and provided.is_file():
        out["suppliedAnswers"] = supplied_summary(
            json.loads(line) for line in provided.read_text(encoding="utf8").splitlines())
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
