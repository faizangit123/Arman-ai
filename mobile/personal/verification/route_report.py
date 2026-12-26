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
    stops = {"wording", "missing", "truncated", "deadline", "unavailable", "incomplete", "method", "safety", "usefulness",
             "off-topic", "partial", "contradicted", "incoherent", "wrong-language", "uncertain",
             "parameters", "response format", "model", "incomplete stream", "answer review",
             "output cutoff", "cost", "missing content"}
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
        if row.get('reviewFinish') == 'length':
            bucket['classifierCutoff'] += 1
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
        if row.get('finish') == 'length':
            group['classifierCutoff'] += 1
        if not accepted:
            # Do not count a timeout or a failed decode as a valid judgement.
            group["negativeVerdicts"] += stage in {"partial", "off-topic", "contradicted", "wrong-language", "incoherent"}
            group["incomplete"] += stage in {"deadline", "incomplete", "unavailable", "missing", "truncated"}
    if len(seen) != 12:
        raise ValueError("Incomplete classifier panel")
    return results


def paired_turns(control, working, held_out):
    """Compare returns, never infer quality from the model's own verdict.

    Both arms must run the same initial cases. A correction after a lost
    answer cannot be attempted. Count it separately from semantic stops.
    """
    def group(rows):
        binding_summary(rows)
        return {(row["index"], row["follow"]): row for row in rows}

    previous, current = group(control), group(working)
    base_cases = {i for i, follow in previous if not follow}
    if base_cases != {i for i, follow in current if not follow} or not held_out <= base_cases:
        raise ValueError("Unmatched panel")
    totals = {}
    ordered = any("position" in row or "block" in row for row in (*previous.values(), *current.values()))
    if ordered:
        for rows in (previous, current):
            for (i, follow), row in rows.items():
                initial = rows[i, False]
                if any(type(row.get(k)) is not int or row[k] not in (0, 1) or row[k] != initial.get(k)
                       for k in ("block", "position")):
                    raise ValueError("Invalid paired order")
        for i in base_cases:
            a, b = previous[i, False], current[i, False]
            if a["block"] != b["block"] or a["position"] == b["position"]:
                raise ValueError("Unmatched paired order")
        if len({row["block"] ^ row["position"] for row in previous.values()}) != 1:
            raise ValueError("Unbalanced paired order")
    for key in sorted(previous.keys() | current.keys()):
        i, follow = key
        a, b = previous.get(key), current.get(key)
        language = current[i, False]["lang"]
        if previous[i, False]["lang"] != language:
            raise ValueError("Language mismatch")
        bucket = totals.setdefault(("held_out" if i in held_out else "regression") +
                                   "_" + language + ("_follow" if follow else "_first"), Counter())
        if not a or not b:
            skipped = previous if not a else current
            if not follow or skipped[i, False]["accepted"]:
                raise ValueError("Unexplained missing correction")
            bucket["workingOnly" if b else "controlOnly"] += 1
        else:
            bucket["paired"] += 1
            if a["accepted"] != b["accepted"]:
                bucket["newReturn" if b["accepted"] else "lostReturn"] += 1
            if a.get("draft") and a.get("draft") == b.get("draft"):
                bucket["sameDraft"] += 1
                if a["accepted"] != b["accepted"]:
                    bucket["sameDraftChangedDecision"] += 1
        for side, row in (("working", b), ("control", a)):
            if not row:
                continue
            bucket[side + "Attempted"] += 1
            if "freeBeforeMiB" in row or "freeAfterMiB" in row:
                samples = [row.get("freeBeforeMiB"), row.get("freeAfterMiB")]
                if not all(type(n) is int and n >= 0 for n in samples):
                    raise ValueError("Invalid host memory observation")
                # Endpoint samples only. This is neither peak process
                # consumption nor a measurement of Android headroom.
                name = side + "MinSampledHostFreeMiB"
                bucket[name] = min(bucket.get(name, samples[0]), *samples)
            if ordered:
                position = "First" if row["position"] == 0 else "Second"
                bucket[side + position] += 1
                bucket[side + position + "Deadline"] += row["stage"] == "deadline"
            # A late isolated worker can finish after Android would have
            # withdrawn the turn. Never count that as a semantic rejection.
            if row.get("stage") == "deadline":
                where = "Review" if row.get("reviewMs") is not None else "Draft"
                bucket[side + where + "Deadline"] += 1
            if row.get("ms") is not None:
                bucket[side + "DraftTotalMs"] += row["ms"]
            if row.get("reviewFinish") == "length":
                bucket[side + "ReviewCutoff"] += 1
            if row.get("finish") == "length":
                bucket[side + "DraftCutoff"] += 1
            bucket[side + "Returned"] += row["accepted"]
            if row.get("reviewMs") is not None:
                bucket[side + "Reviews"] += 1
                bucket[side + "ReviewTotalMs"] += row["reviewMs"]
            if row.get("finish") == "length" or row.get("reviewFinish") == "length":
                bucket[side + "Cutoffs"] += 1
    return totals


def report(folder, model):
    def rows(suffix):
        path = folder / (model + suffix + ".jsonl")
        if path.is_file():
            for line in path.read_text(encoding="utf8").splitlines():
                yield json.loads(line)

    out = {"source": "isolated workstation", "model": model}
    # A paired run uses one subdirectory per pinned engine. Do not
    # attribute a shared root log to whichever model the caller selects.
    trial = folder / model if (folder / model).is_dir() else folder
    comparable = model == "four" or model == "2507" and trial != folder
    binding = trial / "isolated-binding.jsonl"
    if comparable and binding.is_file():
        out["syntheticTransport"] = binding_summary(
            json.loads(line) for line in binding.read_text(encoding="utf8").splitlines())
    baseline = folder / 'revision190' / model / 'isolated-binding.jsonl'
    if comparable and baseline.is_file():
        def panel(path):
            return [json.loads(line) for line in path.read_text(encoding='utf8').splitlines()]
        before, after = panel(baseline), panel(binding)
        ids = {row["index"] for row in before}
        if ids == {0, 2, 3, 11, 14, 15, 16}:
            novel = {14, 15, 16}
        elif ids == set(range(14)):
            novel = set(range(10, 14))
        else:
            raise ValueError("Unrecognized frozen panel")
        out['matched190'] = paired_turns(before, after, novel)
    provided = trial / "supplied-review.jsonl"
    if comparable and provided.is_file():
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
    parser.add_argument("--model", choices=("base", "four", "eight", "2507"), default="four")
    args = parser.parse_args()
    print(json.dumps(report(args.folder, args.model), sort_keys=True))
