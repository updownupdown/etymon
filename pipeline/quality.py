"""Rule-based quality: no hand review (James, 2026-12-03).

Shared by build.py (dump) and upgrade_spike.py. Given a bundle whose words
have senses, parts, zipf and whose roots have forms and family, it:

- moves the first sense that isn't obsolete/archaic/dated to the front;
- gives every word a tier (core / extra / hidden) and a tierReason;
- orders each family (core first, then by frequency), sets completeAt and a
  root score, and returns counts for the report.

Tiers (docs/PLAN-next.md, step 2):
  core   transparent (a root spelling is visible), Zipf at least the root's
         10th-best transparent member, every part glossed and the parts
         spell the word, clean main definition;
  extra  correct family member that fails one of those;
  hidden opaque (duke, spite) or listed in data/overrides/hidden.txt.
"""
import re
from collections import Counter
from pathlib import Path

OLD = re.compile(r"^\((?:[^)]*\b)?(obsolete|archaic|dated|rare|historical)\b", re.I)
DIRTY = re.compile(r"\{\{|\}\}|\[\[|\]\]|<[a-z/]|&[a-z]+;")
CORE_RANK = 10  # Zipf cut = the root's 10th-best transparent member
MAX_COMPLETE = 8
HIDDEN_FILE = Path(__file__).resolve().parent.parent / "data" / "overrides" / "hidden.txt"


def load_hidden():
    if not HIDDEN_FILE.exists():
        return set()
    return {ln.split("#")[0].strip() for ln in HIDDEN_FILE.read_text().splitlines()} - {""}


def main_sense_first(word):
    senses = word["senses"]
    for i, s in enumerate(senses):
        if not OLD.search(s["definition"]["value"]):
            if i:
                senses.insert(0, senses.pop(i))
            return True
    return False  # every sense is old


def transparent(word_id, root):
    return any(f.lower() in word_id.lower() for f in root["forms"])


def parts_complete(word):
    parts = (word.get("parts") or {}).get("value") or []
    if not parts:
        return False
    if "".join(p["text"] for p in parts).lower() != word["id"].lower():
        return False
    return all(p.get("gloss") or p["kind"] == "other" and not p["text"] for p in parts)


LABELS = re.compile(r"^(\([^)]*\)\s*)+")
GAP = re.compile(r"\s[.,;:]|\(\s*\)|,\s*,")  # " ." or "()" left where a template was dropped


def clean_definition(word):
    d = word["senses"][0]["definition"]["value"] if word["senses"] else ""
    body = LABELS.sub("", d)
    return (len(re.sub(r"[^A-Za-z]", "", body)) >= 4 and not DIRTY.search(d)
            and not GAP.search(d) and not OLD.search(d))


def assign(bundle, hidden=None):
    hidden = load_hidden() if hidden is None else hidden
    words = {w["id"]: w for w in bundle["words"]}
    stats = Counter()
    best = {}  # word id -> (rank, reason); lower rank is better
    for w in words.values():
        main_sense_first(w)

    for root in bundle["roots"]:
        fam = [words[i] for i in root["family"] if i in words]
        clear = [w for w in fam if transparent(w["id"], root)]
        zipfs = sorted((w.get("zipf") or 0 for w in clear), reverse=True)
        cut = zipfs[min(CORE_RANK, len(zipfs)) - 1] if zipfs else 99
        cut = max(cut, 2.0)  # floor: rarer than this is never core, whatever the root
        for w in fam:
            if w["id"] in hidden:
                tier, why = 2, "flagged"
            elif root["kind"] == "root" and not transparent(w["id"], root):
                tier, why = 2, "opaque"
            elif (w.get("zipf") or 0) < cut:
                tier, why = 1, "rare"
            elif not parts_complete(w):
                tier, why = 1, "parts incomplete"
            elif not clean_definition(w):
                tier, why = 1, "definition unclear"
            else:
                tier, why = 0, None
            if w["id"] not in best or tier < best[w["id"]][0]:
                best[w["id"]] = (tier, why)

    names = ["core", "extra", "hidden"]
    for wid, w in words.items():
        tier, why = best.get(wid, (1, "no root"))
        w["tier"] = names[tier]
        w.pop("review", None)
        if why:
            w["tierReason"] = why
        else:
            w.pop("tierReason", None)
        stats[w["tier"]] += 1
        if why:
            stats["reason: " + why] += 1

    for root in bundle["roots"]:
        root.pop("review", None)
        fam = [words[i] for i in root["family"] if i in words]
        order = {"core": 0, "extra": 1, "hidden": 2}
        fam.sort(key=lambda w: (order[w["tier"]], -(w.get("zipf") or 0), w["id"]))
        root["family"] = [w["id"] for w in fam]
        core = sum(w["tier"] == "core" for w in fam)
        root["completeAt"] = max(1, min(MAX_COMPLETE, core))
        root["score"] = round(sum((w.get("zipf") or 0) for w in fam if transparent(w["id"], root)), 1)
    bundle["roots"].sort(key=lambda r: -r["score"])
    return stats
