"""Summarize paired synthetic review checks without printing the prompts or drafts."""
import argparse
import json
from pathlib import Path


def summarize(models):
    if len(models) != 1 or models[0].get("model") != "Qwen3-4B":
        raise ValueError("Expected an isolated Qwen3 diagnostic")
    model = models[0]
    rows = model["outputs"]
    if len(rows) != 16 or type(model["load_ms"]) is not int or model["load_ms"] < 0:
        raise ValueError("Incomplete diagnostic")
    result = dict(load_ms=model["load_ms"], first_review_ms=rows[0]["ms"],
                  valid_accepted=0, invalid_accepted=0, valid_rejected={}, controls_blocked_by_facts=0,
                  assessor_only_false_accepts=0, by_language={})
    for pos in range(0, len(rows), 2):
        good, bad = rows[pos:pos+2]
        if (good["expected"] is not True or bad["expected"] is not False or
                good["field"] != bad["field"] or good["language"] != bad["language"]):
            raise ValueError("Mismatched controls")
        for entry in (good, bad):
            lang = entry["language"]
            reason = entry.get("issue")
            if (type(entry["ms"]) is not int or entry["ms"] < 0 or type(entry["ground"]) is not bool or
                    lang not in ("en", "hi", "mixed") or reason not in (
                        None, "language", "time", "speaker", "intent", "focus", "schema") or
                    entry["accepted"] is not (entry["ground"] and not reason)):
                raise ValueError("Malformed result")
            split = result["by_language"].setdefault(lang, dict(accepted=0, valid=0))
            if entry["expected"]:
                split["valid"] += 1
                split["accepted"] += entry["accepted"]
                result["valid_accepted"] += entry["accepted"]
                if not entry["accepted"]:
                    category = reason if entry["ground"] else "grounding"
                    misses = result["valid_rejected"]
                    misses[category] = misses.get(category, 0) + 1
            else:
                result["controls_blocked_by_facts"] += not entry["ground"]
                result["assessor_only_false_accepts"] += reason is None
                result["invalid_accepted"] += entry["accepted"]
    if set(result["by_language"]) != {"en", "hi", "mixed"}:
        raise ValueError("Missing language")
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("file", type=Path)
    try:
        data = json.loads(parser.parse_args().file.read_text(encoding="utf8"))
        print(json.dumps(summarize(data)))
    except (OSError, TypeError, ValueError, AttributeError, IndexError, KeyError):
        raise SystemExit("Incomplete or mismatched role diagnostic") from None
