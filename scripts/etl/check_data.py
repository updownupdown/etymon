#!/usr/bin/env python3
"""
The gate before publishing: every claim the app makes about an origin is checked against the
word's own note, by code that shares nothing with the code that made the claim. One failure
stops the build, so a bad data refresh can't reach the site.

  python3 scripts/etl/check_data.py public/data [--previous old/data]
"""

from __future__ import annotations

import argparse
import glob
import json
import os
import re
import sys
import unicodedata
from collections import defaultdict
from typing import Any

HERE = os.path.dirname(os.path.abspath(__file__))
HEDGE = re.compile(r"\b(?:perhaps|possibly|probably|maybe|likely|presumably|apparently|seemingly|supposedly|allegedly|conceivably|plausibly|purportedly)\b", re.I)
LINK = re.compile(r"\b(?:from|via|through|of|to|for)\b|\band (?:its|their) (?:\w+ )?(?:etymon|source)\b", re.I)
BLOCK = re.compile(r"\b(?:cognates?|compare|cf|akin|related|displaced|replaced|doublet|whence|see(?= (?:also|under|there|above|below|more))|influenced|confused|unrelated|equivalent|surface analysis)\b|\+", re.I)
DOUBT = re.compile(r"\b(?:uncertain|unknown|obscure|disputed|unclear|perhaps|possibly|probably|maybe|presumably|apparently)\b", re.I)

WORD_CLASSES = set("noun verb adjective adverb name surname term word phrase participle plural singular stem root form sense infinitive expression compound".split())

NOTE_WORDS = set(
    "language Language languages vocabulary dialect slang student military immigrants medical goddess god city town familiar common strong weak "
    "corresponding antecedent one adjective adjectives noun verb participle past-participle action c ca circa equivalent ancestor "
    "descendant counterpart derivative cognate suffix prefix compound unattested unrecorded combining dialectal".split()
)

fails: dict[str, list[str]] = defaultdict(list)


def load(path: str) -> Any:
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def nfc(s: str) -> str:
    s = unicodedata.normalize("NFC", re.sub(r"\s+", " ", s or ""))
    return re.sub(r"ᵗʰ", "th", s)


def plain(s: str) -> str:
    """Without accents and length marks, which notes add or leave out."""
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")


def outside_brackets(s: str) -> str:
    out, depth = [], 0
    for ch in s:
        if ch in "([“":
            depth += 1
        elif ch in ")]”":
            depth = max(0, depth - 1)
        elif depth == 0:
            out.append(ch)
    return "".join(out)


def visible(note: str) -> str:
    """The note with bracketed remarks blanked out, same length, so positions still match."""
    out, depth, quote = [], 0, 0
    for i, ch in enumerate(note):
        if ch == "“" and depth == 0:
            quote += 1
        if ch in "([" and not quote:
            # brackets that are part of a spelling, as in *(s)pel-
            m = re.match(r"[(\[][^\s()“”,]{1,8}[)\]]", note[i:])
            glued = m and depth == 0 and ((i and note[i - 1] not in " (“") or (i + m.end() < len(note) and note[i + m.end()] not in " ,.;:)”"))
            if glued:
                out.append(ch)
                continue
            depth += 1
        out.append(ch if depth == 0 and not quote else " ")
        if ch in ")]" and depth and not quote:
            depth -= 1
        if ch == "”" and quote and depth == 0:
            quote -= 1
    return "".join(out)


def older_route(lang: str, route: str) -> bool:
    """"From X via Y": only a classical source, or a source of early English, is surely older than X."""
    if "English" in lang:
        return lang != "English" and re.search(r"French|Norman|Latin|Greek|Dutch|Low German|Norse", route) is not None
    if "Greek" in lang:
        return False
    return "Greek" in route or ("Latin" in route and "Latin" not in lang)


def blank_brackets(s: str) -> str:
    """The note with every bracket blanked out, keeping each letter where it was."""
    out, depth = [], 0
    for ch in s:
        depth += ch in "(["
        out.append(" " if depth else ch)
        depth -= ch in ")]" and depth > 0
    return "".join(out)


def first_letter(form: str) -> str:
    return unicodedata.normalize("NFD", form.strip("*-"))[:1]


def find_form(text: str, form: str, start: int) -> int:
    rx = re.compile(r"(?<![\w*])" + re.escape(form) + r"(?![\w])")
    m = rx.search(text, start)
    return m.start() if m else -1


def check_line(word: str, note: str, o: dict[str, Any]) -> None:
    line = o.get("lineage") or []
    raw = nfc(note)
    seen = visible(raw)
    if line and not raw:
        fails["line without a note"].append(word)
        return
    pos = 0
    steps = list(reversed(line))
    unsure = False
    for i, st in enumerate(steps):
        form = nfc(st["form"])
        # The next stage has to follow a "from"; the same spelling may also stand earlier as a variant.
        link = LINK.search(seen, pos) if i else None
        at = find_form(seen, form, link.end() if link else pos)
        if at < 0:
            fails["form not in the note, or out of order"].append(f"{word}: {form}")
            return
        between = seen[pos:at]
        if i:
            if not LINK.search(between):
                fails["no 'from' between two forms"].append(f"{word}: …{between[-60:]}{form}")
            if re.search(r"\b(?:via|through|by way of)\s+(?:[A-Z][\w-]*\s+){0,4}\W*$", between) and not older_route(steps[i - 1]["langName"], st["langName"]):
                fails["route read as an older stage"].append(f"{word}: {steps[i - 1]['langName']} via {st['langName']}")
            # Other spellings may sit between; a cognate, comparison or + may not.
            if BLOCK.search(between):
                fails["cognate, comparison or compound read as a stage"].append(f"{word}: …{between[-80:]}{form}")
        elif re.search(r"\b(?:cognate|compare|akin to|displaced)\b", between, re.I):
            fails["cognate, comparison or compound read as a stage"].append(f"{word}: …{between[-80:]}{form}")
        if HEDGE.search(between):
            unsure = True
        if unsure and not st.get("uncertain"):
            fails["doubt in the note not shown on the line"].append(f"{word}: {form}")
        if form.lower() in WORD_CLASSES and form.lower() != word and re.search(r"\b(?:the|an?|its|this|that|same)\b[^,;.]{0,40}$", seen[:at]):
            fails["name of a word class read as a form"].append(f"{word}: {form}")
        if re.match(r"\s*(?:\+|,?\s*(?:an?\s+|the\s+)?(?:\w+\s+){0,2}(?:form|variant|allomorph|stem)\s+of\s+[^,.;+]{1,40},?\s*\+)", blank_brackets(raw)[at + len(form) :]):
            fails["half of a compound read as a stage"].append(f"{word}: {form}")
        if form in NOTE_WORDS and not form.lower().startswith(word.lower()) and not st.get("meaning"):
            fails["ordinary word of the note read as a form"].append(f"{word}: {form}")
        if re.search(r"\s(?:[mfn]|pl)$", form):
            fails["gender letter left on a form"].append(f"{word}: {form}")
        half = re.match(r"(?:\s*\([^()]*\))?\s+(?:and|&|with)\s+(-[^\W\d_]+|[\u0370-\u03ff\u1f00-\u1fff]+)", nfc(raw)[at + len(form) :]) if len(raw) == len(seen) else None
        if half and form.isascii() is False and first_letter(form) != first_letter(half.group(1)) and i == len(steps) - 1:
            fails["half of a pair read as a stage"].append(f"{word}: {form} and {half.group(1)}")
        plain = form.lstrip("*")
        if plain.startswith("-") or (plain.endswith("-") and not form.startswith("*")):
            fails["prefix or suffix used as a stage"].append(f"{word}: {form}")
        for key in ("meaning", "literal", "translit"):
            v = nfc(st.get(key) or "").rstrip("…").strip()
            if v and v not in raw:
                fails["meaning not in the note"].append(f"{word}: {key} {v[:40]}")
        pos = at + len(form)
    first = outside_brackets(raw).split(". ")[0]
    if DOUBT.search(first) and not o.get("doubt"):
        fails["doubt in the note not shown on the page"].append(word)


def check_order(word: str, o: dict[str, Any], age: dict[str, int]) -> None:
    line = o.get("lineage") or []
    for older, newer in zip(line, line[1:]):
        a, b = age.get(older["lang"]), age.get(newer["lang"])
        if a is not None and b is not None and (a - b >= 2 or (b == 0 and a > 0)):
            fails["older form from a younger language"].append(f"{word}: {older['langName']} before {newer['langName']}")


def check_parts(word: str, note: str, o: dict[str, Any]) -> None:
    raw = nfc(note)
    for p in [*((o.get("parts") or {}).get("items") or []), *(o.get("today") or [])]:
        if nfc(p["form"]) not in raw:
            fails["word part not in the note"].append(f"{word}: {p['form']}")


def form_key(form: str) -> str:
    """The way family ids are spelled: small letters, no accents."""
    return plain(re.sub(r"[?.,;:]+$", "", form.strip())).lower().strip()


BESIDE = re.compile(r"\b(?:cognates?|compare|cf|related|doublets?|displaced|replaced|akin|whence|influenced|confused|equivalent|surface analysis)\b", re.I)
EARLY = ("Old English", "Old Norse", "Proto-West Germanic", "Proto-Germanic", "Proto-Italic", "Proto-Hellenic", "Proto-Indo-European")


def other_source(note: str, line: list[dict[str, Any]], lang: str, form: str) -> str | None:
    """Another form of the same early language that the word's own note gives where its line stops."""
    if lang not in EARLY or not line:
        return None
    top = nfc(line[0]["form"])
    rest = nfc(note)
    rest = re.sub(r"“[^“”]*”", "", rest[rest.find(top) + len(top) :])
    m = BESIDE.search(rest)
    rest = rest[: m.start()] if m else rest
    known = {form_key(st["form"]) for st in line} | {form_key(form)}
    for m in re.finditer(re.escape(lang) + r"\s+(\*[^\s,;.“”]+|(?=[^\x00-\x7f]*[a-z])[^\s,;.()“”]+)", rest):
        f = form_key(m.group(1))
        if len(f) > 2 and f not in known and not f.lstrip("*").startswith("-") and not f.endswith("-") and f not in {"and", "or", "form"}:
            return m.group(1)
    return None


def check_families(words: dict[str, Any], roots: list[dict[str, Any]]) -> None:
    """A word belongs to a family when its own note names the family's root, or when every step from its note
    to that root is one a person has read (family_links.json). And its note may not say anything else."""
    data = load(os.path.join(HERE, "family_links.json"))
    steps: dict[str, dict[str, str]] = defaultdict(dict)
    for link, heads in data["links"].items():
        child, parent = link.split(" < ")
        for h in heads.split():
            steps[h][child] = parent
    names = {r["lang"]: r["langName"] for r in roots}
    alone = lambda key, text: re.search(r"(?<![\w*])" + re.escape(key) + r"(?!\w)", text) is not None
    texts: dict[str, str] = {}
    n = borrowed = 0
    for r in roots:
        rid = re.sub(r"~[23]$", "", r["id"])
        key = rid.split(":", 1)[1]
        members = set(r["wordIds"])
        for w in r["wordIds"]:
            n += 1
            d = words[w]
            settled = [s for s in d["lineage"] if not s.get("uncertain") and s["lang"] != "en"]
            owner = d["base"] if d.get("base") and not settled else w
            own = words[owner]
            if owner not in texts:
                texts[owner] = plain(nfc(own.get("etymologyText") or "")).lower()
            if rid in data["never"].get(owner, "").split():
                fails["known wrong family came back"].append(f"{w}: {rid}")
            if owner in data["apart"].get(rid, {}):
                fails["word in the family of a look-alike"].append(f"{w}: {rid}")
            if alone(key, texts[owner]):
                continue
            borrowed += 1
            at, way, seen = None, [], set()
            for child in steps[owner]:
                if alone(child.split(":", 1)[1], texts[owner]) and child not in steps[owner].values():
                    at = child
            while at in steps[owner] and at not in seen and at != rid:
                seen.add(at)
                at = steps[owner][at]
                way.append(at)
            if at != rid:
                fails["family root not in the word's note, and the way there not read"].append(f"{w}: {rid}")
                continue
            if own.get("end") or any(s.get("uncertain") for s in own["lineage"]):
                fails["family goes past a doubt in the word's note"].append(f"{w}: {rid}")
            for st in way:
                lang, f = st.split(":", 1)
                says = other_source(own.get("etymologyText") or "", own["lineage"], names.get(lang, ""), f)
                if says and owner not in data["agrees"]:
                    fails["family contradicts the word's own origin"].append(f"{w}: {names[lang]} {f}, but its note says {says}")
        for b in r["branches"]:
            if not set(b["wordIds"]) <= members:
                fails["branch holds a word from outside the family"].append(b["id"])
    print(f"[check] {len(roots):,} families, {n:,} places in them, {borrowed:,} over steps read by hand")


def check_known(words: dict[str, Any]) -> None:
    path = os.path.join(HERE, "known_origins.json")
    known = load(path)["words"]
    missing = 0
    for w, exp in known.items():
        d = words.get(w)
        if not d:
            missing += 1
            continue
        if not d.get("etymologyText"):
            continue
        forms = [f"{s['langName']} {nfc(s['form'])}" for s in d["lineage"] if not s.get("uncertain")]
        joined = " | ".join(forms)
        i = -1
        for want in exp.get("line", []):
            k = next((n for n, f in enumerate(forms) if n > i and (re.search(want, f) or re.search(plain(want), plain(f)))), None)
            if k is None:
                fails["known origin not reproduced"].append(f"{w}: wants {want} after step {i + 1}, has {joined or 'no line'}")
                break
            i = k
        for bad in exp.get("not", []):
            if re.search(bad, " | ".join(f"{s['langName']} {nfc(s['form'])}" for s in d["lineage"])):
                fails["known wrong origin came back"].append(f"{w}: {bad}")
        if exp.get("doubt") and not (d.get("doubt") or d.get("end")):
            fails["known doubt not shown"].append(w)
    print(f"[check] {len(known) - missing} of {len(known)} known origins compared")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("data")
    ap.add_argument("--previous")
    a = ap.parse_args()
    at = lambda n: os.path.join(a.data, n)
    words: dict[str, Any] = {}
    shard_of: dict[str, str] = {}
    for sf in sorted(glob.glob(os.path.join(a.data, "shards", "*.json"))):
        got = load(sf)
        words.update(got)
        shard_of.update({w: os.path.basename(sf)[:-5] for w in got})

    sys.path.insert(0, HERE)
    from derive import AGE  # the table of language ages is data, not logic

    for wid, d in words.items():
        for o in [d, *(d.get("others") or [])]:
            note = o.get("etymologyText") or ""
            check_line(wid, note, o)
            check_order(wid, o, AGE)
            check_parts(wid, note, o)
        n_others = len(d.get("others") or [])
        if any(s.get("o", 0) > n_others for s in d["senses"]) or not d["senses"] or d["senses"][0].get("o"):
            fails["meanings filed under the wrong origin"].append(wid)
        b = d.get("base")
        if b and (b not in words or words[b].get("origins", 1) != 1):
            fails["base word unclear"].append(f"{wid}: {b}")

    # Dates
    for wid, label in load(at("attestations.json")).items():
        src = nfc(words[wid].get("etymologyText") or "") + " " + " ".join(words[wid].get("attested") or [])
        digits = re.findall(r"\d+", label)
        if not digits or not all(re.search(rf"(?<!\d){n}", src) for n in digits):
            fails["date without a source"].append(f"{wid}: {label}")
    # Literal meanings
    for wid, (lit, _, _) in load(at("formulas.json")).items():
        note = nfc(words[wid].get("etymologyText") or "")
        if nfc(lit).rstrip("…").strip() not in note or "literally" not in note:
            fails["literal meaning not in the note"].append(wid)
    # Living relatives
    names = {"Bokmål", "Nynorsk", "German", "Dutch", "word", "words"}
    for wid, items in load(at("cognates.json"))["byWord"].items():
        note = nfc(words[wid].get("etymologyText") or "")
        m = re.search(r"\bcognate", note, re.I)
        for it in items:
            if not m or nfc(it[2]) not in note[m.start():] or it[2] in names:
                fails["relative not in the note"].append(f"{wid}: {it}")
    # Families
    root_ids = set()
    for r in load(at("roots.json")):
        root_ids.add(r["id"])
        for w in r["wordIds"]:
            if w not in words:
                fails["family names a missing word"].append(f"{r['id']}: {w}")
    for wid, d in words.items():
        for rid in d.get("rootIds") or []:
            if rid not in root_ids:
                fails["word names a missing family"].append(f"{wid}: {rid}")
    check_families(words, load(at("roots.json")))
    # The files agree with each other
    index = load(at("index.json"))
    if len(index) != len(words) or any(shard_of.get(r[0]) != r[8] for r in index):
        fails["index and word files disagree"].append(str(len(index)))
    for f, (target, kind) in load(at("forms.json")).items():
        if target not in words or f in words:
            fails["other form points nowhere"].append(f"{f}: {target}")
    col = load(at("collections.json"))
    for w in col["dailyPool"]:
        d = words.get(w)
        if not d or d.get("doubt") or not (d["lineage"] or d.get("base")):
            fails["word of the day without a settled origin"].append(w)
    if len(col["dailyPool"]) < 365:
        fails["too few words of the day"].append(str(len(col["dailyPool"])))

    check_known(words)

    lined = sum(1 for d in words.values() if d["lineage"])
    explained = sum(1 for d in words.values() if d["lineage"] or d.get("parts"))
    if len(words) < 27000:
        fails["far fewer words than usual"].append(str(len(words)))
    if explained < 0.8 * len(words):
        fails["far fewer origins than usual"].append(f"{explained} of {len(words)}")
    if a.previous and os.path.isdir(os.path.join(a.previous, "shards")):
        before = {w for sf in glob.glob(os.path.join(a.previous, "shards", "*.json")) for w in load(sf)}
        lost = sorted(before - set(words))
        if lost:
            fails["word page lost (saved words and links from Daily would break)"] = lost
        print(f"[check] {len(before):,} existing word pages, {len(lost)} lost")

    print(f"[check] {len(words):,} words, {lined:,} lines, {explained:,} with a line or parts")
    if not fails:
        print("[check] All checks passed")
        return 0
    for k, v in sorted(fails.items(), key=lambda kv: -len(kv[1])):
        print(f"[check] FAILED {k}: {len(v)}")
        for x in v[:40]:
            print(f"          {x}")
    return 1


if __name__ == "__main__":
    sys.exit(main())
