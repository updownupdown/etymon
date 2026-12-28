#!/usr/bin/env python3
"""
Reads the English Wiktionary dump (Kaikki.org, wiktextract JSONL) into the app's word data.

This step only collects: meanings, sounds and origin notes, with every separate origin of a
spelling kept apart. What the app says about origins is worked out from those notes afterwards
by build_enrichments.py, so run that next.

Usage:
  python3 scripts/etl/build_lexicon.py --out public/data --max-words 28000 [--previous old/data]
"""

from __future__ import annotations

import argparse
import datetime
import gzip
import hashlib
import json
import re
import sys
import urllib.request
from collections import defaultdict
from pathlib import Path
from typing import Any

SCRIPT_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPT_DIR))

from curated_data import CURATED_DOUBLETS, CURATED_KINSHIP_PUZZLES, CURATED_TRACKS
from origins import strip_tree

KAIKKI_EN_URL = "https://kaikki.org/dictionary/English/kaikki.org-dictionary-English.jsonl.gz"
NUM_SHARDS = 64

WORD_RE = re.compile(r"^[a-zA-Z][a-zA-Z'-]{1,26}$")
FORM_OF_PREFIXES = (
    "plural of ",
    "simple past and past participle of ",
    "simple past of ",
    "past participle of ",
    "present participle of ",
    "present participle and gerund of ",
    "third-person singular simple present indicative of ",
    "second-person singular simple present indicative of ",
    "comparative form of ",
    "superlative form of ",
    "alternative spelling of ",
    "alternative form of ",
    "obsolete spelling of ",
    "obsolete form of ",
    "archaic spelling of ",
    "archaic form of ",
    "misspelling of ",
    "eye dialect spelling of ",
    "initialism of ",
    "acronym of ",
    "abbreviation of ",
    "clipping of ",
    "inflection of ",
)

KEEP_POS = {"noun", "verb", "adj", "adv", "prep", "conj", "intj", "pron", "det"}
POS_LABELS = {
    "noun": "noun",
    "verb": "verb",
    "adj": "adjective",
    "adv": "adverb",
    "prep": "preposition",
    "conj": "conjunction",
    "intj": "interjection",
    "pron": "pronoun",
    "det": "determiner",
}

KEEP_TAGS = {
    "formal", "literary", "archaic", "poetic", "colloquial", "informal",
    "slang", "figurative", "humorous", "derogatory", "dated", "rare",
    "technical", "scientific", "philosophy", "medicine", "law", "music",
    "astronomy", "biology", "rhetoric", "linguistics", "historical",
}


def shard_for(word_id: str) -> str:
    h = hashlib.md5(word_id.encode("utf-8")).digest()[0] % NUM_SHARDS
    return f"{h:02x}"


def clean_etymology_prose(text: str) -> str:
    """Remove raw Wiktionary 'Etymology tree' block from prose text."""
    if not text:
        return ""
    lines = text.splitlines()
    if lines and lines[0].strip().lower() == "etymology tree":
        # Find the first line that looks like real prose ("From ...", "Borrowed ...", etc.)
        prose_lines = []
        found_prose = False
        for line in lines[1:]:
            s = line.strip()
            if not s:
                continue
            if not found_prose:
                if (
                    len(s) > 48
                    or s.startswith(("From ", "Borrowed ", "Inherited ", "Learned ", "Coined ", "Compare ", "Cognate ", "Derived ", "Compound ", "Blend ", "Alteration ", "Shortening ", "Back-formation ", "Variant ", "Clipped ", "Via ", "Ultimately ", "First attested "))
                    or ". " in s
                ):
                    found_prose = True
                    prose_lines.append(s)
            else:
                prose_lines.append(s)
        return " ".join(prose_lines).strip()
    return " ".join(l.strip() for l in lines if l.strip())


# "UK standard spelling of odor.": a spelling told in the meaning's own words, without a marked link.
SPELLING_GLOSS = re.compile(r"^(?:[^.:;]{0,110}\s)?(?:spelling|[Ee]longated form|American form) of ([A-Za-z][A-Za-z'-]*)\s*(?:\([^)]*\))?\.?$")


def spelling_target(sense: dict[str, Any]) -> str | None:
    m = SPELLING_GLOSS.match(((sense.get("glosses") or [""])[0]).strip())
    return m.group(1) if m else None


def is_form_of_sense(sense: dict[str, Any], keep_spelling: bool = False) -> bool:
    if sense.get("form_of") or sense.get("alt_of") or (spelling_target(sense) and not keep_spelling):
        return True
    glosses = sense.get("glosses") or []
    if not glosses:
        return True
    g = glosses[0].strip().lower()
    return any(g.startswith(p) for p in FORM_OF_PREFIXES)


def extract_ipa_and_audio(sounds: list[dict[str, Any]]) -> tuple[dict[str, Any], dict[str, str]]:
    ipa_us = None
    ipa_uk = None
    ipa_other: list[str] = []
    audio_us = None
    audio_uk = None

    for s in sounds:
        tags = {t.lower() for t in (s.get("tags") or [])}
        ipa = s.get("ipa")
        if ipa and isinstance(ipa, str):
            ipa = ipa.strip()
            is_phonemic = ipa.startswith("/") and ipa.endswith("/")
            if any(t in tags for t in ("us", "general-american", "ga", "california", "canada")):
                if not ipa_us or (is_phonemic and not ipa_us.startswith("/")):
                    ipa_us = ipa
            elif any(t in tags for t in ("uk", "received-pronunciation", "rp", "british")):
                if not ipa_uk or (is_phonemic and not ipa_uk.startswith("/")):
                    ipa_uk = ipa
            else:
                if ipa not in ipa_other and len(ipa_other) < 3:
                    if is_phonemic:
                        ipa_other.insert(0, ipa)
                    else:
                        ipa_other.append(ipa)

        mp3 = s.get("mp3_url") or s.get("ogg_url")
        if mp3 and isinstance(mp3, str) and mp3.startswith("https://upload.wikimedia.org/"):
            fname = mp3.lower()
            if (not audio_us) and ("en-us" in fname or "us" in tags or "general-american" in tags):
                audio_us = mp3
            elif (not audio_uk) and ("en-uk" in fname or "en-gb" in fname or "uk" in tags or "received-pronunciation" in tags):
                audio_uk = mp3
            elif not audio_us and not audio_uk:
                audio_us = mp3

    # Fill fallback IPA
    if not ipa_us and ipa_other:
        ipa_us = ipa_other.pop(0)
    if not ipa_us and ipa_uk:
        ipa_us = ipa_uk

    ipa_obj: dict[str, Any] = {}
    if ipa_us:
        ipa_obj["us"] = ipa_us
    if ipa_uk and ipa_uk != ipa_us:
        ipa_obj["uk"] = ipa_uk
    if ipa_other:
        ipa_obj["other"] = ipa_other[:2]

    audio_obj: dict[str, str] = {}
    if audio_us:
        audio_obj["us"] = audio_us
    if audio_uk:
        audio_obj["uk"] = audio_uk

    return ipa_obj, audio_obj


def download_kaikki(cache_path: Path) -> Path:
    cache_path.parent.mkdir(parents=True, exist_ok=True)
    if cache_path.exists() and cache_path.stat().st_size > 100_000_000:
        print(f"[ETL] Using cached dump: {cache_path} ({cache_path.stat().st_size / 1e6:.1f} MB)")
        return cache_path

    print(f"[ETL] Downloading {KAIKKI_EN_URL} -> {cache_path} ...")
    tmp = cache_path.with_suffix(".tmp")
    req = urllib.request.Request(KAIKKI_EN_URL, headers={"User-Agent": "Etymon-ETL/1.0 (+https://github.com/updownupdown/etymon)"})
    with urllib.request.urlopen(req, timeout=120) as resp, open(tmp, "wb") as out:
        total = int(resp.headers.get("Content-Length") or 0)
        done = 0
        last_pct = -1
        while True:
            chunk = resp.read(1024 * 1024)
            if not chunk:
                break
            out.write(chunk)
            done += len(chunk)
            if total:
                pct = int(done * 100 / total)
                if pct >= last_pct + 10:
                    last_pct = pct
                    print(f"[ETL] Download progress: {pct}% ({done / 1e6:.1f} / {total / 1e6:.1f} MB)", flush=True)
    tmp.replace(cache_path)
    print(f"[ETL] Download complete: {cache_path.stat().st_size / 1e6:.1f} MB")
    return cache_path


# Capitalised words people look up. Everything else capitalised is a name and stays out.
CAPITALISED = set("""
Monday Tuesday Wednesday Thursday Friday Saturday Sunday January February March April May June July August
September October November December Mercury Venus Mars Jupiter Saturn Uranus Neptune Pluto Christmas Easter
Lent Hogmanay Halloween Yule English French German Dutch Latin Greek Spanish Welsh Scottish Irish Viking Bible
Christian Jew Muslim Hindu Buddhist Antarctic Arctic Renaissance Internet OK
""".split())

OBSCURE = {"obsolete", "dialectal", "archaic", "rare"}
SKIP_ALT = {"obsolete", "archaic", "dialectal", "rare", "nonstandard", "eye-dialect", "pronunciation-spelling", "historical", "abbreviation", "initialism", "acronym", "Scotland", "Ireland", "Internet", "slang", "uncommon"}


def clip_note(text: str, limit: int = 1500) -> str:
    """Long notes end at a full sentence, never inside a word or bracket."""
    if len(text) <= limit:
        return text
    cut = text[:limit]
    last = max(cut.rfind(". "), cut.rfind("! "), cut.rfind("? "))
    if last >= 400:
        return cut[: last + 1]
    return cut.rsplit(" ", 1)[0] + "…"


def form_kind(sense: dict[str, Any], pos: str = "") -> str | None:
    """How a "form of" entry relates to its word, in the few kinds the app words differently."""
    tags = set(sense.get("tags") or [])
    if "misspelling" in tags:
        return "misspelling"
    if sense.get("alt_of"):
        return None if tags & SKIP_ALT else "spelling"
    if sense.get("form_of"):
        if tags & {"obsolete", "archaic", "dialectal", "nonstandard"}:
            return None
        if "plural" in tags and pos != "verb":
            return "plural"
        if "past" in tags:
            return "past"
        if tags & {"comparative", "superlative"}:
            return "comparison"
        return "form"
    return None


def regular_base(form: str) -> list[str]:
    """Words a regular ending could belong to, best guess first. The app applies the same rules."""
    out: list[str] = []

    def add(stem: str, *ends: str) -> None:
        for e in ends:
            out.append(stem + e)
        if len(stem) > 3 and stem[-1] == stem[-2] and "" in ends:
            out.append(stem[:-1])

    if form.endswith("'s"):
        add(form[:-2], "")
    for suffix, repl in (("ies", "y"), ("ied", "y"), ("ier", "y"), ("iest", "y"), ("ily", "y")):
        if form.endswith(suffix) and len(form) > len(suffix) + 1:
            out.append(form[: -len(suffix)] + repl)
    for suffix in ("ed", "ing", "er", "est"):
        if form.endswith(suffix) and len(form) > len(suffix) + 2:
            add(form[: -len(suffix)], "e", "") if form[-len(suffix) - 1] in "cgsuvz" else add(form[: -len(suffix)], "", "e")
    if form.endswith("es") and len(form) > 4:
        add(form[:-2], "", "e") if re.search(r"(?:[sxz]|ch|sh|o)es$", form) else out.append(form[:-1])
    elif form.endswith("s") and not form.endswith("ss") and len(form) > 3:
        out.append(form[:-1])
    return out


def curated_words() -> set[str]:
    """Words the hand-made lists refer to; they always stay in."""
    keep: set[str] = set()
    for t in CURATED_TRACKS:
        keep.update(w.lower() for w in t["wordIds"])
    for group in CURATED_DOUBLETS:
        keep.update(w.lower() for w in group)
    for p in CURATED_KINSHIP_PUZZLES:
        keep.update(w.lower() for w in p["kinWords"] + p["decoys"])
    read = lambda n: json.loads((SCRIPT_DIR / n).read_text(encoding="utf-8"))
    for pair in read("curated_doublets.json"):
        keep.update((pair["left"].lower(), pair["right"].lower()))
    for grp in read("curated_nuances.json"):
        keep.update(i["word"].lower() for i in grp.get("words", []))
    keep.update(k.lower() for k in read("curated_quotes.json"))
    return keep


def read_senses(raw: dict[str, Any], pos_label: str, keep_spelling: bool) -> list[dict[str, Any]]:
    out = []
    for s in raw.get("senses") or []:
        if is_form_of_sense(s, keep_spelling):
            continue
        gloss = ((s.get("glosses") or [""])[0]).strip()
        if len(gloss) < 4:
            continue
        sense: dict[str, Any] = {"pos": pos_label, "gloss": gloss[:280]}
        examples = [t for ex in (s.get("examples") or [])[:2] if 12 <= len(t := (ex.get("text") or "").strip()) <= 220]
        tags = [t.lower() for t in (s.get("tags") or []) if t.lower() in KEEP_TAGS]
        tags += [t.lower() for t in (s.get("topics") or [])[:2] if t.lower() in KEEP_TAGS and t.lower() not in tags]
        words = lambda key, n: [w for x in (s.get(key) or [])[:n] if WORD_RE.match(w := (x.get("word") or "").strip().lower())]
        if examples:
            sense["examples"] = examples
        if tags:
            sense["tags"] = tags[:3]
        if syn := words("synonyms", 4):
            sense["synonyms"] = syn
        if ant := words("antonyms", 3):
            sense["antonyms"] = ant
        dates = [a.get("date") for a in s.get("attestations") or [] if isinstance(a, dict) and a.get("date")]
        if dates:
            sense["_dates"] = dates
        out.append(sense)
    return out


def living(o: dict[str, Any]) -> int:
    return sum(1 for s in o["senses"] if not set(s.get("tags") or []) & OBSCURE)


# Spellings where the listed order and the counts both miss the everyday word: a piece of its meaning.
EVERYDAY = {"found": "an institution", "june": "sixth month", "media": "means and institutions"}


def order_origins(wid: str, origs: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """The word most people mean comes first.

    Wiktionary usually lists that one first, so the listed order stands unless a later one is used
    far more, or the first has only dead meanings. An origin made from another one of the same
    spelling ("from the noun") never leads.
    """
    def rank(o: dict[str, Any]) -> float:
        if wid in EVERYDAY and any(EVERYDAY[wid] in s["gloss"] for s in o["senses"]):
            return float("inf")
        score = max(o["score"], 1.0)
        if not living(o):
            score *= 0.1
        if re.match(r"(?:[^.;,]{0,60}, )*from the (?:noun|verb|adjective|adverb)\b", o["text"], re.I):
            score *= 0.4
        return score / (1.0 if o["order"] == 0 else 2.2)

    return sorted(origs, key=lambda o: (-rank(o), o["order"]))


def build_from_kaikki(dump_path: Path, out_dir: Path, max_words: int, previous: Path | None) -> None:
    curated = curated_words()
    common = {w for w in (SCRIPT_DIR / "common_words.txt").read_text(encoding="utf-8").split() if w}
    old: dict[str, dict[str, Any]] = {}
    if previous:
        for sf in sorted((previous / "shards").glob("*.json")):
            old.update(json.loads(sf.read_text(encoding="utf-8")))
        print(f"[ETL] {len(old):,} words in the current data; all of them stay", flush=True)

    entries: dict[str, dict[str, Any]] = {}
    forms: dict[str, dict[tuple[str, str], int]] = defaultdict(lambda: defaultdict(int))
    told: dict[str, str] = {}  # spelling -> the word its own meaning names, as in "British spelling of gray"
    lines_seen = 0
    full: list[str] = []
    print(f"[ETL] Reading {dump_path} ...", flush=True)
    with gzip.open(dump_path, "rt", encoding="utf-8", errors="ignore") as f:
        for line in f:
            lines_seen += 1
            if lines_seen % 250000 == 0:
                print(f"[ETL] {lines_seen:,} entries -> {len(entries):,} words", flush=True)
            if '"lang_code": "en"' not in line and '"lang_code":"en"' not in line:
                continue
            try:
                raw = json.loads(line)
            except json.JSONDecodeError:
                continue
            word = (raw.get("word") or "").strip()
            if not word or not WORD_RE.match(word):
                continue
            wid = word.lower()
            pos_raw = raw.get("pos") or ""
            capital = word != wid
            if capital:
                if word in CAPITALISED and pos_raw in ("name", "noun", "adj"):
                    pos_label = "noun" if pos_raw == "name" else POS_LABELS[pos_raw]
                elif wid in curated and pos_raw in KEEP_POS:
                    pos_label = POS_LABELS[pos_raw]
                else:
                    continue
            elif pos_raw not in KEEP_POS:
                continue
            else:
                pos_label = POS_LABELS[pos_raw]

            if not capital:
                for s in raw.get("senses") or []:
                    kind = form_kind(s, pos_raw)
                    if kind:
                        for t in (s.get("form_of") or s.get("alt_of") or [])[:1]:
                            target = (t.get("word") or "").strip()
                            if target and target.lower() != wid and WORD_RE.match(target):
                                forms[wid][(target.lower(), kind)] += 1
                    elif t := spelling_target(s):
                        if t.lower() != wid:
                            forms[wid][(t.lower(), "spelling")] += 1
                            told.setdefault(wid, t.lower())

            if wid in old and any(s.get("attestations") for s in raw.get("senses") or []):
                full.append(json.dumps([word, pos_raw, raw.get("etymology_number"), raw.get("etymology_text"), [
                    [(s.get("raw_glosses") or s.get("glosses") or [""])[-1][:160], [a.get("date") for a in s.get("attestations") or [] if isinstance(a, dict)], [t for t in s.get("tags") or [] if t in ("obsolete", "archaic", "historical", "dated", "rare", "dialectal")]]
                    for s in raw.get("senses") or [] if s.get("attestations")]], ensure_ascii=False))
            senses = read_senses(raw, pos_label, wid in old)
            if not senses:
                continue
            ipa, audio = extract_ipa_and_audio(raw.get("sounds") or [])
            note = clip_note(strip_tree(clean_etymology_prose(raw.get("etymology_text") or "")))
            num = raw.get("etymology_number")
            sig = f"{word}:{num}" if num is not None else f"{word}:{note[:120]}"
            names = lambda key, n: [w for x in (raw.get(key) or [])[:n] if WORD_RE.match(w := (x.get("word") or "").strip().lower())]
            modern = [s for s in senses if not (set(s.get("tags") or []) & OBSCURE)]
            faded = [s for s in senses if set(s.get("tags") or []) & OBSCURE]

            e = entries.setdefault(wid, {"origs": {}})
            o = e["origs"].setdefault(sig, {
                "word": word, "text": "", "senses": [], "pos": [], "ipa": {}, "audio": {}, "derived": [], "related": [],
                "order": len(e["origs"]), "score": -40.0 if capital else 0.0, "count": 0, "dates": [], "by_pos": {},
            })
            if len(note) > len(o["text"]):
                o["text"] = note
            if pos_label not in o["pos"]:
                o["pos"].append(pos_label)
            o["senses"] += modern + faded
            o["count"] += len(senses)
            for s in senses:
                o["dates"] += s.pop("_dates", [])
            for slot, got in (("ipa", ipa), ("audio", audio)):
                for k, v in got.items():
                    o[slot].setdefault(k, v)
            for key, n in (("derived", 16), ("related", 12)):
                o[key] += [w for w in names(key, n) if w not in o[key]]
            # How much a part of speech is used: its living meanings, and its translations, since
            # editors translate the common sense first.
            weight = (
                12.0 * len(modern) + 2.0 * len(faded) + 4.0 * sum(1 for s in senses if s.get("examples"))
                + (4.0 if pos_raw in ("noun", "verb", "adj") else 1.0) + min(len(raw.get("translations") or []), 60) * 0.6
            )
            o["score"] += weight
            o["by_pos"][pos_label] = o["by_pos"].get(pos_label, 0.0) + weight
    import base64, lzma
    blob = base64.b85encode(lzma.compress("\n".join(full).encode("utf-8"))).decode()
    for i in range(0, len(blob), 4000):
        print("@@" + blob[i:i + 4000], flush=True)
    print(f"[ETL] {len(entries):,} words read", flush=True)

    words: dict[str, dict[str, Any]] = {}
    scores: dict[str, float] = {}
    for wid, e in entries.items():
        origs = order_origins(wid, list(e["origs"].values()))
        for o in origs:
            # The most used part of speech first; a word already in the app keeps the one it had.
            had = old.get(wid, {}).get("primaryPos")
            best = max(o["by_pos"].values())
            o["pos"].sort(key=lambda p: (p != had or o["by_pos"][p] < best / 2, -o["by_pos"][p]))
            o["senses"].sort(key=lambda s: (bool(set(s.get("tags") or []) & OBSCURE), o["pos"].index(s["pos"])))
        top = origs[0]
        senses = [dict(s) for s in top["senses"]]
        senses = senses[:6]
        others = []
        for o in origs[1:5]:
            others.append({"etymologyText": o["text"], "pos": o["pos"]})
            living = sorted(o["senses"], key=lambda s: bool(set(s.get("tags") or []) & OBSCURE))
            senses += [{**s, "o": len(others)} for s in living[:2]]
        ipa = dict(top["ipa"])
        audio = dict(top["audio"])
        if not ipa or not audio:
            for o in origs[1:]:
                if o["pos"] == top["pos"] or not ipa:
                    ipa = ipa or dict(o["ipa"])
                    audio = audio or dict(o["audio"])
        total = sum(o["count"] for o in origs)
        d: dict[str, Any] = {
            "id": wid, "word": top["word"], "pos": top["pos"], "primaryPos": top["pos"][0], "tier": 3,
            "ipa": ipa, "senses": senses, "etymologyText": top["text"],
        }
        if audio:
            d["audio"] = audio
        if len(origs) > 1:
            d["origins"] = len(origs)
            d["others"] = others
        if top["dates"]:
            d["attested"] = list(dict.fromkeys(top["dates"]))[:12]
        d["_rel"] = (top["derived"][:18], top["related"][:14])
        d["_n"] = total
        words[wid] = d

        score = 26.0 * bool(ipa) + 24.0 * bool(audio) + 10.0 * bool(top["text"])
        score += 22.0 + 4.0 * min(top["text"].count(" from "), 4) if re.search(r"\bfrom\b", top["text"], re.I) else 0.0
        score += min(total, 8) * 3.5 + (12.0 if any(s.get("examples") for s in senses) else 0.0)
        score += min(len(top["derived"]) + len(top["related"]), 12) * 1.6
        score += (8.0 if 3 <= len(wid) <= 14 else 0.0) - (10.0 if len(wid) > 18 else 0.0) - (18.0 if "-" in wid or "'" in wid else 0.0)
        if all(set(s.get("tags") or []) & (OBSCURE | {"dated"}) for s in senses):
            score -= 14.0
        scores[wid] = score

    always = {w for w in curated | set(old) | common | {c.lower() for c in CAPITALISED} if w in words}

    def as_form(wid: str) -> tuple[str, str] | None:
        """The word this spelling is mostly a form of: "feet" is the plural of foot before it is anything else."""
        ranked = sorted(((n, scores.get(t, 0), t, k) for (t, k), n in forms.get(wid, {}).items() if t in words), reverse=True)
        return (ranked[0][2], ranked[0][3]) if ranked else None

    # A new word that is mostly a form or a spelling of another gets no page of its own; it leads there.
    keep = set(old) | {c.lower() for c in CAPITALISED}
    only_forms = set()
    for wid in words:
        if wid in keep or not (f := as_form(wid)) or f[0] not in always:
            continue
        if f[1] in ("past", "plural", "comparison", "misspelling") or scores[f[0]] > scores[wid]:
            only_forms.add(wid)
    always -= only_forms
    print(f"[ETL] {len(only_forms):,} spellings lead to another word instead of having a page", flush=True)
    ranked = sorted((w for w in words if w not in always and w not in only_forms), key=lambda w: (-scores[w], w))
    selected = always | set(ranked[: max(0, max_words - len(always))])
    gone = sorted(set(old) - set(words))
    print(f"[ETL] {len(selected):,} words chosen: {len(always):,} fixed, the rest by richness. {len(gone)} kept from the old data", flush=True)

    shards: dict[str, dict[str, Any]] = {f"{i:02x}": {} for i in range(NUM_SHARDS)}
    index = []
    for wid in sorted(selected | set(gone)):
        if wid in words:
            d = words[wid]
            derived, related = d.pop("_rel")
            n = d.pop("_n")
            if (f := as_form(wid)) and f[0] in selected and f[1] in ("past", "plural", "comparison"):
                d["formOf"] = list(f)
            elif told.get(wid) in selected and spelling_target({"glosses": [d["senses"][0]["gloss"]]}):
                d["formOf"] = [told[wid], "spelling"]
            d["tier"] = 1 if n >= 5 and len(wid) <= 9 else 2 if n >= 2 or (d.get("audio") or {}).get("us") or wid in curated else 3
            if ws := [w for w in related if w in selected and w != wid][:10]:
                d["related"] = ws
            if ws := [w for w in derived if w in selected and w != wid][:12]:
                d["derived"] = ws
        else:
            d = old[wid]
            if (f := as_form(wid)) and f[0] in selected:
                d["formOf"] = list(f)
            d["origins"] = max(2, d.get("origins", 2))  # not in this dump, so how many origins it has is unknown
        sh = shard_for(wid)
        shards[sh][wid] = d
        index.append([wid, d["word"], d["primaryPos"], "", "Other", d["tier"], [], "", sh])

    # Other spellings and irregular forms. Regular endings are left out: the app works those out itself.
    out_forms: dict[str, list[str]] = {}
    for form, targets in sorted(forms.items()):
        if form in selected or ("'" in form and form not in common):
            continue
        ranked_t = sorted(((n, scores.get(t, 0), t, k) for (t, k), n in targets.items() if t in selected), reverse=True)
        if not ranked_t:
            continue
        _, _, target, kind = ranked_t[0]
        guess = next((w for w in regular_base(form) if w in selected), None)
        if guess == target and kind not in ("spelling", "misspelling"):
            continue
        out_forms[form] = [target, kind]

    (out_dir / "shards").mkdir(parents=True, exist_ok=True)

    def write_json(path: Path, data: Any) -> int:
        payload = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        path.write_bytes(payload)
        return len(payload)

    total = write_json(out_dir / "index.json", index)
    for sk, shard in shards.items():
        total += write_json(out_dir / "shards" / f"{sk}.json", shard)
    write_json(out_dir / "forms.json", out_forms)
    write_json(out_dir / "manifest.json", {
        "version": "2.0.0",
        "mode": "full",
        "builtAt": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "source": "English Wiktionary via Kaikki.org (Wiktextract)",
        "license": "CC BY-SA 4.0",
        "originsSeparated": True,
        "wordCount": len(index),
        "rootCount": 0,
        "puzzleCount": 0,
        "shardCount": NUM_SHARDS,
        "shards": sorted(shards),
        "totalBytes": total,
    })
    print(f"[ETL] Wrote {len(index):,} words and {len(out_forms):,} other forms ({total / 1e6:.1f} MB). Next: build_enrichments.py")


def main() -> None:
    parser = argparse.ArgumentParser(description="Build Etymon's word data from the Kaikki.org Wiktionary dump")
    parser.add_argument("--mode", choices=["full", "seed"], default="full")
    parser.add_argument("--out", type=Path, default=Path("public/data"))
    parser.add_argument("--max-words", type=int, default=28000)
    parser.add_argument("--cache", type=Path, default=SCRIPT_DIR / ".cache" / "kaikki-en.jsonl.gz")
    parser.add_argument("--input", type=Path, default=None, help="Optional pre-downloaded jsonl.gz path")
    parser.add_argument("--previous", type=Path, default=None, help="Data folder of the current release; its words are kept")
    args = parser.parse_args()
    dump = args.input or download_kaikki(args.cache)
    build_from_kaikki(dump, args.out, min(args.max_words, 5000) if args.mode == "seed" else args.max_words, args.previous)


if __name__ == "__main__":
    main()
