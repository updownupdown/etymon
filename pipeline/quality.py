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
import unicodedata
from collections import Counter
from pathlib import Path

OLD = re.compile(r"^\((?:[^)]*\b)?(obsolete|archaic|dated|rare|historical)\b", re.I)
DIRTY = re.compile(r"\{\{|\}\}|\[\[|\]\]|<[a-z/]|&[a-z]+;")
CORE_MAX = 12  # at most this many core words per root, most frequent first
CORE_MIN_ZIPF = 2.0  # rarer than this is never core (about once per 10 million words)
MAX_COMPLETE = 8
# Inflection-like derivatives that teach nothing new once the base word is there.
DERIVED = (("ingly", ""), ("edly", ""), ("ally", ""), ("ily", "y"), ("ly", ""), ("iness", "y"),
           ("ness", ""), ("ively", "ive"))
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
    """Parts spell the word, the root is one of them, and nothing is left unexplained."""
    parts = (word.get("parts") or {}).get("value") or []
    if not parts:
        return False
    if "".join(p["text"] for p in parts).lower() != word["id"].lower():
        return False
    if not any(p["kind"] == "root" and p.get("gloss") for p in parts):
        return False
    return all(p["kind"] != "other" for p in parts)


def derived_from(word_id, family):
    """The family member this word is a plain derivative of (aggressively -> aggressive)."""
    for suffix, add in DERIVED:
        if word_id.endswith(suffix) and len(word_id) - len(suffix) >= 4:
            base = word_id[: -len(suffix)] + add
            for b in (base, base + "e"):
                if b in family and b != word_id:
                    return b
    return None


LABELS = re.compile(r"^(\([^)]*\)\s*)+")
GAP = re.compile(r"\s[.,;:]|\(\s*\)|,\s*,")  # " ." or "()" left where a template was dropped


def clean_definition(word):
    d = word["senses"][0]["definition"]["value"] if word["senses"] else ""
    body = LABELS.sub("", d)
    return (len(re.sub(r"[^A-Za-z]", "", body)) >= 4 and not DIRTY.search(d)
            and not GAP.search(d) and not OLD.search(d))


LATIN_PREFIXES = ("ab", "abs", "ad", "ac", "af", "ag", "al", "an", "ap", "ar", "as", "at", "circum", "com",
                  "con", "col", "cor", "co", "contra", "de", "dis", "di", "dif", "e", "ex", "ef", "in", "im",
                  "il", "ir", "inter", "intro", "ob", "oc", "of", "op", "per", "prae", "pre", "pro", "re",
                  "red", "se", "sub", "suc", "suf", "sup", "sus", "super", "trans", "tra")


def plain(s):
    d = unicodedata.normalize("NFD", s)
    return "".join(c for c in d if not unicodedata.combining(c)).lower()


def main_lemma(root):
    """The root's first source word: 'from verto, adverto' -> 'verto'."""
    note = ((root.get("note") or {}).get("value") or "").removeprefix("from ")
    return plain(note.split(",")[0].strip()) if note else ""


def related_spelling(form, lemma):
    """True when a spelling plausibly belongs to the main lemma, not to a
    compound or another verb merged in: same first letter, and not a Latin
    prefix stuck on a 3+ letter remainder (perf-, obst-, praest-)."""
    if not lemma:
        return True
    if form[0] != lemma[0]:
        return False
    if form[:3] != lemma[:3]:
        for p in LATIN_PREFIXES:
            if form.startswith(p) and len(form) - len(p) >= 3:
                return False
    return True


def tidy_forms(forms, lemma=""):
    """Spellings shown and matched for a root: drop ones that contain another
    spelling (advert under vert) or belong to merged compounds or other verbs
    (sit- and sin- under pon-, perf- under fund-). Keeps at least one."""
    forms = list(dict.fromkeys(forms))
    keep = [f for f in forms if not any(o != f and o in f for o in forms)]
    keep = [f for f in keep if related_spelling(f, lemma)]
    return keep or forms[:1]


def assign(bundle, hidden=None):
    hidden = load_hidden() if hidden is None else hidden
    words = {w["id"]: w for w in bundle["words"]}
    stats = Counter()
    best = {}  # word id -> (rank, reason); lower rank is better
    for w in words.values():
        main_sense_first(w)

    for root in bundle["roots"]:
        fam = [words[i] for i in root["family"] if i in words]
        ids = {w["id"] for w in fam}
        verdict = {}
        for w in fam:
            if w["id"] in hidden:
                verdict[w["id"]] = (2, "flagged")
            elif root["kind"] == "root" and not transparent(w["id"], root):
                verdict[w["id"]] = (2, "opaque")
            elif (w.get("zipf") or 0) < CORE_MIN_ZIPF:
                verdict[w["id"]] = (1, "rare")
            elif derived_from(w["id"], ids):
                verdict[w["id"]] = (1, "derived form")
            elif not parts_complete(w):
                verdict[w["id"]] = (1, "parts incomplete")
            elif not clean_definition(w):
                verdict[w["id"]] = (1, "definition unclear")
            else:
                verdict[w["id"]] = (0, None)
        # Only the root's most frequent qualifying words are core.
        ok = sorted((w for w in fam if verdict[w["id"]][0] == 0), key=lambda w: -(w.get("zipf") or 0))
        for w in ok[CORE_MAX:]:
            verdict[w["id"]] = (1, "rare")
        for wid, (tier, why) in verdict.items():
            if wid not in best or tier < best[wid][0]:
                best[wid] = (tier, why)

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
        if root.get("kind", "root") == "root" and root.get("origin") == "latin":
            root["forms"] = tidy_forms(root["forms"], main_lemma(root))
        fam = [words[i] for i in root["family"] if i in words]
        order = {"core": 0, "extra": 1, "hidden": 2}
        fam.sort(key=lambda w: (order[w["tier"]], -(w.get("zipf") or 0), w["id"]))
        root["family"] = [w["id"] for w in fam]
        core = sum(w["tier"] == "core" for w in fam)
        root["completeAt"] = max(1, min(MAX_COMPLETE, core))
        root["score"] = round(sum((w.get("zipf") or 0) for w in fam if transparent(w["id"], root)), 1)
    bundle["roots"].sort(key=lambda r: -r["score"])
    return stats
