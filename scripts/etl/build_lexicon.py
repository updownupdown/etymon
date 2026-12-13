#!/usr/bin/env python3
"""
Etymon Wiktionary ETL Pipeline
=============================
Streams pre-extracted English Wiktionary JSONL.gz from Kaikki.org (Wiktextract)
and compiles a lean, structured, sharded static lexicon for GitHub Pages + PWA.

Usage:
  python3 scripts/etl/build_lexicon.py --mode full --out public/data --max-words 30000
"""

from __future__ import annotations

import argparse
import datetime
import gzip
import hashlib
import json
import os
import re
import sys
import unicodedata
import urllib.request
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

SCRIPT_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPT_DIR))

from curated_data import (
    CURATED_DOUBLETS,
    CURATED_KINSHIP_PUZZLES,
    CURATED_TRACKS,
    FAMOUS_ROOT_GLOSSES,
    LANG_NAMES,
    ORIGIN_BUCKET_BY_LANG,
)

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

ETYM_RELATION_TPLS = {
    "inh": "inherited",
    "inh+": "inherited",
    "inherited": "inherited",
    "der": "derived",
    "der+": "derived",
    "derived": "derived",
    "bor": "borrowed",
    "bor+": "borrowed",
    "borrowed": "borrowed",
    "lbor": "learned borrowing",
    "slbor": "semi-learned borrowing",
    "ubor": "unadapted borrowing",
    "calque": "calque",
    "cal": "calque",
    "root": "root",
}

# Language code priority for picking primary root family
ROOT_LANG_PRIORITY = {
    "ine-pro": 100,
    "gem-pro": 88,
    "grc": 85,
    "la": 84,
    "sa": 80,
    "ar": 78,
    "non": 75,
    "ang": 74,
    "fro": 68,
    "la-med": 65,
    "la-lat": 65,
    "la-new": 64,
    "la-vul": 64,
    "fr": 60,
    "it": 58,
    "de": 58,
    "es": 58,
    "nl": 56,
    "xno": 55,
    "enm": 45,
}

# Reverse lookup from human language name to code (for parsing Etymology tree lines)
NAME_TO_LANG = {v: k for k, v in LANG_NAMES.items()}
NAME_TO_LANG.update({
    "Proto-Indo-European": "ine-pro",
    "Proto-Italic": "itc-pro",
    "Proto-Germanic": "gem-pro",
    "Proto-West Germanic": "gmw-pro",
    "Proto-Hellenic": "grk-pro",
    "Ancient Greek": "grc",
    "Old French": "fro",
    "Middle French": "frm",
    "Anglo-Norman": "xno",
    "Old English": "ang",
    "Middle English": "enm",
    "Old Norse": "non",
    "Medieval Latin": "la-med",
    "Late Latin": "la-lat",
    "Vulgar Latin": "la-vul",
    "New Latin": "la-new",
    "Latin": "la",
    "French": "fr",
    "Italian": "it",
    "Spanish": "es",
    "German": "de",
    "Dutch": "nl",
    "Arabic": "ar",
    "Sanskrit": "sa",
})


def shard_for(word_id: str) -> str:
    h = hashlib.md5(word_id.encode("utf-8")).digest()[0] % NUM_SHARDS
    return f"{h:02x}"


def normalize_root_form(form: str) -> str:
    """Normalize macrons/diacritics for grouping while preserving PIE asterisk."""
    form = form.strip()
    star = "*" if form.startswith("*") else ""
    body = form.lstrip("*").strip()
    # Strip trailing superscripts or tags like <id:...>
    body = re.sub(r"<[^>]+>", "", body).strip()
    body = re.sub(r"[?.,;:]+$", "", body).strip()
    # Decompose accents for ASCII/Greek-friendly canonical key
    nfd = unicodedata.normalize("NFD", body)
    stripped = "".join(ch for ch in nfd if unicodedata.category(ch) != "Mn")
    stripped = stripped.lower().strip()
    return f"{star}{stripped}"


TREE_REL_SUFFIX_RE = re.compile(
    r"(?:(?<=[\s\-\)])(?:back-form|slbor|ubor|lbor|influ|calq|bor|inh|der|nom|aff|cmp|vr)\.?$|(?:back-form|influ|calq|slbor|ubor|bor|inh|der|nom|aff|cmp|vr)\.$)"
)


def clean_display_form(form: str) -> str:
    # Strip Wiktionary template modifiers like <t:...> or <id:...> (even if unclosed)
    form = re.sub(r"<[^>]*>?", "", form).strip()
    form = re.sub(r"\s+", " ", form)
    # Only strip Wiktionary tree relation markers safely (never chop real word letters like 'homosexual' -> 'homosexua')
    form = TREE_REL_SUFFIX_RE.sub("", form).strip()
    # Also strip glued 'der' directly after a closing paren or hyphen (e.g. "*per-der", "καρώ (karṓ)der")
    form = re.sub(r"(?<=[\-\)])(?:der|bor|inh|aff|cmp|lbor|slbor|ubor)$", "", form).strip()
    form = re.sub(r"[?,.;:]+$", "", form).strip()
    return form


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


ERA_ORDER = {
    "ine-pro": 10,
    "sem-pro": 12,
    "iir-pro": 15,
    "itc-pro": 20,
    "gem-pro": 20,
    "grk-pro": 20,
    "cel-pro": 20,
    "sla-pro": 20,
    "gmw-pro": 28,
    "sa": 32,
    "grc": 35,
    "la": 38,
    "ar": 42,
    "got": 44,
    "ang": 46,
    "non": 48,
    "goh": 48,
    "la-vul": 50,
    "la-lat": 52,
    "la-med": 56,
    "la-ecc": 56,
    "fro": 60,
    "xno": 62,
    "pro": 62,
    "enm": 68,
    "frm": 70,
    "gmh": 70,
    "dum": 70,
    "la-new": 74,
    "fr": 78,
    "it": 78,
    "es": 78,
    "pt": 78,
    "de": 78,
    "nl": 78,
}

MENTION_ALLOWED_LANGS = {
    "ine-pro", "gem-pro", "grk-pro", "itc-pro",
    "la", "la-lat", "la-med", "grc", "ang", "non", "fro", "ar", "sa",
}


def is_affix_form(form: str) -> bool:
    """Return True for suffixes (-tion, *-eh₂) or non-PIE prefixes (per-, ex-)."""
    f = form.strip()
    if not f:
        return True
    if f.startswith("-") or f.startswith("*-"):
        return True
    # PIE roots conventionally end with '-' (e.g. *spek-, *bher-); non-PIE forms ending with '-' are prefixes (per-, com-)
    if f.endswith("-") and not f.startswith("*"):
        return True
    return False


def parse_tree_lines(text: str) -> list[dict[str, str]]:
    """Extract ancestor steps from Wiktionary's 'Etymology tree' block (fallback only when templates are absent)."""
    if not text or not text.lstrip().startswith("Etymology tree"):
        return []
    steps: list[dict[str, str]] = []
    seen = set()
    for raw_line in text.splitlines()[1:]:
        line = raw_line.strip()
        if not line or line in ("▲", "▼", "→"):
            continue
        if len(line) > 75 or line.startswith(("From ", "Borrowed ", "Inherited ", "Learned ", "Coined ", "Derived ")):
            break
        matched_lang = None
        rest = ""
        for lang_name in sorted(NAME_TO_LANG.keys(), key=len, reverse=True):
            if line.startswith(lang_name + " "):
                matched_lang = NAME_TO_LANG[lang_name]
                rest = line[len(lang_name) + 1:].strip()
                break
        if not matched_lang or matched_lang == "en":
            continue
        rest = clean_display_form(rest)
        if not rest or is_affix_form(rest) or len(rest) > 40:
            continue
        key = (matched_lang, normalize_root_form(rest))
        if key not in seen:
            seen.add(key)
            steps.append({
                "lang": matched_lang,
                "langName": LANG_NAMES.get(matched_lang, matched_lang),
                "form": rest,
                "relation": "root" if matched_lang.endswith("-pro") else "derived",
            })
    return steps


def is_form_of_sense(sense: dict[str, Any]) -> bool:
    if sense.get("form_of") or sense.get("alt_of"):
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


def extract_etymology_info(entry: dict[str, Any]) -> dict[str, Any]:
    etym_text_raw = entry.get("etymology_text") or ""
    clean_prose = clean_etymology_prose(etym_text_raw)
    tree_steps = parse_tree_lines(etym_text_raw)

    tpl_steps: list[dict[str, str]] = []
    doublets: list[str] = []
    morphemes: list[str] = []
    seen_steps = set()

    for tpl in entry.get("etymology_templates") or []:
        name = (tpl.get("name") or "").lower()
        args = tpl.get("args") or {}

        if name in ETYM_RELATION_TPLS:
            lang = (args.get("2") or "").strip()
            form = (args.get("3") or args.get("4") or "").strip()
            if form == "-" or not form:
                form = (args.get("alt") or args.get("4") or "").strip()
            form = clean_display_form(form)
            meaning = (args.get("t") or args.get("gloss") or ("" if name == "root" else (args.get("5") or ""))).strip()
            if meaning.startswith("*"):
                meaning = ""
            if lang and lang != "en" and form and not is_affix_form(form) and len(form) <= 42:
                key = (lang, normalize_root_form(form))
                if key not in seen_steps:
                    seen_steps.add(key)
                    step: dict[str, str] = {
                        "lang": lang,
                        "langName": LANG_NAMES.get(lang, lang),
                        "form": form,
                        "relation": ETYM_RELATION_TPLS[name],
                    }
                    if meaning and len(meaning) <= 80:
                        step["meaning"] = meaning
                    tpl_steps.append(step)

        elif name in ("m", "mention", "l", "link"):
            lang = (args.get("1") or "").strip()
            form = (args.get("2") or args.get("3") or "").strip()
            form = clean_display_form(form)
            meaning = (args.get("t") or args.get("gloss") or args.get("4") or "").strip()
            if meaning.startswith("*"):
                meaning = ""
            if lang in MENTION_ALLOWED_LANGS and form and not is_affix_form(form) and len(form) <= 36:
                key = (lang, normalize_root_form(form))
                if key not in seen_steps:
                    seen_steps.add(key)
                    step = {
                        "lang": lang,
                        "langName": LANG_NAMES.get(lang, lang),
                        "form": form,
                        "relation": "derived",
                    }
                    if meaning and len(meaning) <= 80:
                        step["meaning"] = meaning
                    tpl_steps.append(step)

        elif name in ("doublet", "piecewise doublet"):
            for k, v in sorted(args.items()):
                if k.isdigit() and int(k) >= 2 and isinstance(v, str):
                    w = clean_display_form(v).lower()
                    if WORD_RE.match(w) and w not in doublets:
                        doublets.append(w)

        elif name in ("affix", "af", "prefix", "suffix", "confix", "compound", "com"):
            parts = []
            for k in sorted((k for k in args.keys() if k.isdigit()), key=int):
                if int(k) < 2:
                    continue
                raw_val = re.sub(r"<.*", "", str(args[k])).strip()
                val = clean_display_form(raw_val)
                if val and len(val) <= 24 and re.match(r"^[a-zA-Z'-]+$", val):
                    if name == "prefix" and int(k) == 2 and not val.endswith("-"):
                        val = val + "-"
                    elif name == "suffix" and int(k) == 3 and not val.startswith("-"):
                        val = "-" + val
                    parts.append(val)
            if len(parts) >= 2 and not morphemes:
                morphemes = parts[:4]

    # Prefer structured Wiktionary etymology templates (direct lineage) over flat 2D Etymology tree text
    # Only fall back to tree_steps when structured templates yielded nothing (or to enrich missing PIE root)
    combined: list[dict[str, str]] = []
    seen_combined = set()

    source_steps = list(reversed(tpl_steps)) if tpl_steps else tree_steps
    for st in source_steps:
        if is_affix_form(st["form"]):
            continue
        key = (st["lang"], normalize_root_form(st["form"]))
        if key not in seen_combined:
            seen_combined.add(key)
            combined.append(st)
        elif st.get("meaning"):
            for existing in combined:
                if (existing["lang"], normalize_root_form(existing["form"])) == key and not existing.get("meaning"):
                    existing["meaning"] = st["meaning"]

    # If structured templates had no PIE root but tree_steps has a single unambiguous PIE root, add it
    if tpl_steps and not any(s["lang"] == "ine-pro" for s in combined):
        tree_pies = [s for s in tree_steps if s["lang"] == "ine-pro" and not is_affix_form(s["form"])]
        if len(tree_pies) == 1:
            st = tree_pies[0]
            key = (st["lang"], normalize_root_form(st["form"]))
            if key not in seen_combined:
                seen_combined.add(key)
                combined.insert(0, st)

    # Enrich meanings from FAMOUS_ROOT_GLOSSES and inline prose glosses ("form (translit, 'gloss')")
    inline_prose_glosses: dict[str, str] = {}
    if clean_prose:
        for gm in re.finditer(
            r"([*\w\u00C0-\u024F\u0370-\u03FF\u1F00-\u1FFF\u1E00-\u1EFF\u0600-\u06FFʰʷʸʲ₁₂₃-]+)"
            r"(?:\s*\([^()“”\"']{1,36}\))?(?:,\s*[^(“\"'\n]{1,28})?\s*\((?:[^()“”\"']{0,32},\s*)?[“\"']([^”\"'()]{2,75})[”\"']\)",
            clean_prose,
        ):
            g_cand = gm.group(2).strip()
            if g_cand and not g_cand.startswith("-") and not g_cand.lower().endswith(" root"):
                inline_prose_glosses.setdefault(normalize_root_form(gm.group(1)).lower(), g_cand)

    for st in combined:
        if not st.get("meaning"):
            norm = normalize_root_form(st["form"])
            gloss = (
                FAMOUS_ROOT_GLOSSES.get((st["lang"], st["form"]))
                or FAMOUS_ROOT_GLOSSES.get((st["lang"], norm))
                or inline_prose_glosses.get(norm.lower())
            )
            if gloss:
                st["meaning"] = gloss

    # Stable chronological sort: oldest era (PIE) -> classical -> medieval -> modern
    combined.sort(key=lambda st: ERA_ORDER.get(st["lang"], 65))

    # Cap lineage length sensibly while preserving earliest root and most recent stages
    if len(combined) > 7:
        combined = combined[:3] + combined[-4:]

    # Snap long prose cleanly to a sentence boundary so it never slices mid-word or mid-bracket
    prose_out = clean_prose
    if len(prose_out) > 900:
        clipped = prose_out[:900].rstrip()
        last_sent = max(clipped.rfind(". "), clipped.rfind("! "), clipped.rfind("? "))
        if last_sent >= 320:
            prose_out = clipped[: last_sent + 1]
        else:
            last_clause = max(clipped.rfind("; "), clipped.rfind(", "))
            prose_out = (clipped[:last_clause] if last_clause >= 320 else clipped.rsplit(" ", 1)[0]) + "…"

    return {
        "etymologyText": prose_out,
        "lineage": combined,
        "doublets": doublets[:6],
        "morphemes": morphemes,
    }


def determine_origin(lineage: list[dict[str, str]], etym_text: str) -> str:
    """Assign a broad, meaningful historical origin bucket."""
    # Check most specific classical/source languages in lineage
    langs = [st["lang"] for st in lineage]
    # Look for Greek, Latin, French, Norse, Arabic, Sanskrit, Germanic
    for code in ("grc", "grk-pro"):
        if code in langs:
            return "Greek"
    for code in ("ar", "sem-pro"):
        if code in langs:
            return "Arabic"
    for code in ("sa", "iir-pro"):
        if code in langs:
            return "Sanskrit"
    for code in ("non", "da", "sv", "no", "is"):
        if code in langs:
            return "Norse"
    # Distinguish direct Latin vs Old French/Norman vs Native Old English
    has_latin = any(c.startswith("la") or c == "itc-pro" for c in langs)
    has_french = any(c in ("fro", "frm", "fr", "xno") for c in langs)
    has_oe = any(c in ("ang", "gem-pro", "gmw-pro") for c in langs)
    if has_latin and not has_french:
        return "Latin"
    if has_french and not has_latin:
        return "French"
    if has_french and has_latin:
        # If Latin is the root and it came through Old French, classify Latin if formal or French if closer
        return "Latin" if any(c == "la" for c in langs) else "French"
    if has_oe:
        return "Germanic"
    for c in langs:
        if c in ORIGIN_BUCKET_BY_LANG:
            return ORIGIN_BUCKET_BY_LANG[c]

    low = etym_text.lower()
    if "greek" in low:
        return "Greek"
    if "latin" in low:
        return "Latin"
    if "french" in low or "norman" in low:
        return "French"
    if "old english" in low or "germanic" in low or "dutch" in low or "german" in low:
        return "Germanic"
    if "norse" in low:
        return "Norse"
    if "arabic" in low:
        return "Arabic"
    if "sanskrit" in low:
        return "Sanskrit"
    return "Other"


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


def build_from_kaikki(dump_path: Path, out_dir: Path, max_words: int) -> None:
    # Build guaranteed-inclusion word set from curated tracks, doublets, puzzles, nuances, quotes & formulas
    guaranteed: set[str] = set()
    for t in CURATED_TRACKS:
        guaranteed.update(w.lower() for w in t["wordIds"])
    for group in CURATED_DOUBLETS:
        guaranteed.update(w.lower() for w in group)
    for p in CURATED_KINSHIP_PUZZLES:
        guaranteed.update(w.lower() for w in p["kinWords"])
        guaranteed.update(w.lower() for w in p["decoys"])
    etl_dir = Path(__file__).resolve().parent
    for fname, mode in (
        ("curated_doublets.json", "doublets"),
        ("curated_nuances.json", "nuances"),
        ("curated_quotes.json", "dict_keys"),
        ("curated_formulas.json", "dict_keys"),
    ):
        fpath = etl_dir / fname
        if fpath.exists():
            data = json.loads(fpath.read_text(encoding="utf-8"))
            if mode == "doublets":
                for pair in data:
                    guaranteed.add(pair["left"].lower())
                    guaranteed.add(pair["right"].lower())
            elif mode == "nuances":
                for grp in data:
                    for item in grp.get("words", []):
                        guaranteed.add(item["word"].lower())
            elif mode == "dict_keys":
                guaranteed.update(k.lower() for k in data.keys())

    # Build curated doublet map
    curated_doublet_map: dict[str, set[str]] = defaultdict(set)
    for group in CURATED_DOUBLETS:
        low_group = [w.lower() for w in group]
        for w in low_group:
            for other in low_group:
                if other != w:
                    curated_doublet_map[w].add(other)

    # First pass: stream & aggregate entries by lowercase lemma
    print(f"[ETL] Streaming and parsing {dump_path} ...", flush=True)
    entries: dict[str, dict[str, Any]] = {}
    lines_seen = 0

    with gzip.open(dump_path, "rt", encoding="utf-8", errors="ignore") as f:
        for line in f:
            lines_seen += 1
            if lines_seen % 250000 == 0:
                print(f"[ETL] Parsed {lines_seen:,} entries -> {len(entries):,} candidate lemmas", flush=True)

            # Fast pre-filter before json.loads for speed
            if '"lang_code": "en"' not in line and '"lang_code":"en"' not in line:
                continue

            try:
                raw = json.loads(line)
            except json.JSONDecodeError:
                continue

            word = (raw.get("word") or "").strip()
            if not word or not WORD_RE.match(word):
                continue

            # Prefer lowercase lemmas (avoid proper nouns unless guaranteed)
            wid = word.lower()
            if word != wid and wid not in guaranteed:
                continue

            pos_raw = raw.get("pos") or ""
            if pos_raw not in KEEP_POS:
                continue
            pos_label = POS_LABELS[pos_raw]

            raw_senses = raw.get("senses") or []
            good_senses = []
            for s in raw_senses:
                if is_form_of_sense(s):
                    continue
                glosses = s.get("glosses") or []
                if not glosses:
                    continue
                gloss = glosses[0].strip()
                if len(gloss) < 4:
                    continue
                examples = []
                for ex in (s.get("examples") or [])[:2]:
                    txt = (ex.get("text") or "").strip()
                    if txt and 12 <= len(txt) <= 220:
                        examples.append(txt)
                tags = [t.lower() for t in (s.get("tags") or []) if t.lower() in KEEP_TAGS]
                for topic in (s.get("topics") or [])[:2]:
                    tl = topic.lower()
                    if tl in KEEP_TAGS and tl not in tags:
                        tags.append(tl)
                syns = [
                    x.get("word", "").strip().lower()
                    for x in (s.get("synonyms") or [])[:4]
                    if x.get("word") and WORD_RE.match(x.get("word", "").strip())
                ]
                ants = [
                    x.get("word", "").strip().lower()
                    for x in (s.get("antonyms") or [])[:3]
                    if x.get("word") and WORD_RE.match(x.get("word", "").strip())
                ]
                sense_obj: dict[str, Any] = {"pos": pos_label, "gloss": gloss[:280]}
                if examples:
                    sense_obj["examples"] = examples
                if tags:
                    sense_obj["tags"] = tags[:3]
                if syns:
                    sense_obj["synonyms"] = syns
                if ants:
                    sense_obj["antonyms"] = ants
                good_senses.append(sense_obj)

            if not good_senses:
                continue

            ipa_obj, audio_obj = extract_ipa_and_audio(raw.get("sounds") or [])
            etym = extract_etymology_info(raw)

            derived = [
                x.get("word", "").strip().lower()
                for x in (raw.get("derived") or [])[:16]
                if x.get("word") and WORD_RE.match(x.get("word", "").strip())
            ]
            related = [
                x.get("word", "").strip().lower()
                for x in (raw.get("related") or [])[:12]
                if x.get("word") and WORD_RE.match(x.get("word", "").strip())
            ]

            obscure_sense_tags = {"obsolete", "dialectal", "archaic", "rare"}
            modern_senses = [s for s in good_senses if not (set(s.get("tags") or []) & obscure_sense_tags)]
            obscure_senses = [s for s in good_senses if (set(s.get("tags") or []) & obscure_sense_tags)]
            ordered_senses = modern_senses + obscure_senses

            etym_num = raw.get("etymology_number")
            etym_sig = (
                f"num:{etym_num}"
                if etym_num is not None
                else (etym["etymologyText"][:120] if etym["etymologyText"] else "default")
            )
            delta_weight = (
                len(modern_senses) * 12.0
                + len(obscure_senses) * 2.0
                + sum(4.0 for s in good_senses if s.get("examples"))
                + (4.0 if pos_raw in ("noun", "verb", "adj") else 1.0)
            )
            intrinsic_etym = (
                (6.0 if etym["etymologyText"] else 0.0)
                + min(len(etym["lineage"]), 4) * 2.5
                + (5.0 if (ipa_obj.get("us") or ipa_obj.get("uk") or audio_obj.get("us") or audio_obj.get("uk")) else 0.0)
                - (5.0 if isinstance(etym_num, int) and etym_num >= 2 else 0.0)
            )

            agg = entries.get(wid)
            if agg is None:
                init_score = intrinsic_etym + delta_weight
                agg = {
                    "id": wid,
                    "word": wid,
                    "pos": [pos_label],
                    "ipa": ipa_obj,
                    "audio": audio_obj,
                    "senses": ordered_senses[:4],
                    "etymologyText": etym["etymologyText"],
                    "lineage": etym["lineage"],
                    "doublets": list(etym["doublets"]),
                    "morphemes": list(etym["morphemes"]),
                    "derived": derived,
                    "related": related,
                    "rawSenseCount": len(good_senses),
                    "etymScores": {etym_sig: init_score},
                    "bestEtymSig": etym_sig,
                    "bestEtymScore": init_score,
                }
                entries[wid] = agg
            else:
                if pos_label not in agg["pos"]:
                    agg["pos"].append(pos_label)
                prev_score = agg["etymScores"].get(etym_sig)
                new_score = (prev_score if prev_score is not None else intrinsic_etym) + delta_weight
                agg["etymScores"][etym_sig] = new_score

                # If an initially loaded homograph only had obscure senses and a modern homograph arrives, promote modern senses
                first_is_obscure = bool(agg["senses"]) and bool(set(agg["senses"][0].get("tags") or []) & {"obsolete", "dialectal", "rare"})
                if first_is_obscure and modern_senses:
                    combined_senses = modern_senses[:4] + agg["senses"]
                    agg["senses"] = combined_senses[:7]
                elif len(agg["senses"]) < 7:
                    agg["senses"].extend(ordered_senses[: max(1, 7 - len(agg["senses"]))])

                agg["rawSenseCount"] += len(good_senses)
                if not agg["ipa"].get("us") and ipa_obj.get("us"):
                    agg["ipa"]["us"] = ipa_obj["us"]
                if not agg["ipa"].get("uk") and ipa_obj.get("uk"):
                    agg["ipa"]["uk"] = ipa_obj["uk"]
                if not agg["audio"].get("us") and audio_obj.get("us"):
                    agg["audio"]["us"] = audio_obj["us"]
                if not agg["audio"].get("uk") and audio_obj.get("uk"):
                    agg["audio"]["uk"] = audio_obj["uk"]

                # Switch etymology bundle atomically only when this etymology clearly dominates (or fills missing fields on same sig)
                if etym_sig == agg["bestEtymSig"]:
                    agg["bestEtymScore"] = new_score
                    if len(etym["lineage"]) > len(agg["lineage"]):
                        agg["lineage"] = etym["lineage"]
                    if len(etym["etymologyText"]) > len(agg["etymologyText"]):
                        agg["etymologyText"] = etym["etymologyText"]
                    if not agg["morphemes"] and etym["morphemes"]:
                        agg["morphemes"] = list(etym["morphemes"])
                elif new_score > agg["bestEtymScore"] and (etym["etymologyText"] or etym["lineage"]):
                    agg["bestEtymSig"] = etym_sig
                    agg["bestEtymScore"] = new_score
                    if etym["etymologyText"]:
                        agg["etymologyText"] = etym["etymologyText"]
                    if etym["lineage"]:
                        agg["lineage"] = etym["lineage"]
                    if etym["morphemes"]:
                        agg["morphemes"] = list(etym["morphemes"])
                elif not agg["etymologyText"] and not agg["lineage"] and (etym["etymologyText"] or etym["lineage"]):
                    agg["etymologyText"] = etym["etymologyText"]
                    agg["lineage"] = etym["lineage"]
                    if etym["morphemes"]:
                        agg["morphemes"] = list(etym["morphemes"])

                for d in etym["doublets"]:
                    if d not in agg["doublets"]:
                        agg["doublets"].append(d)
                for d in derived:
                    if d not in agg["derived"] and len(agg["derived"]) < 18:
                        agg["derived"].append(d)
                for r in related:
                    if r not in agg["related"] and len(agg["related"]) < 14:
                        agg["related"].append(r)

    print(f"[ETL] Total unique English lemmas aggregated: {len(entries):,}", flush=True)

    # Merge curated doublets
    for wid, dset in curated_doublet_map.items():
        if wid in entries:
            for d in dset:
                if d not in entries[wid]["doublets"]:
                    entries[wid]["doublets"].append(d)

    # Score every lemma to select the richest ~max_words vocabulary
    scored: list[tuple[float, str]] = []
    for wid, e in entries.items():
        if wid in guaranteed:
            scored.append((10000.0, wid))
            continue

        score = 0.0
        if e["ipa"].get("us") or e["ipa"].get("uk"):
            score += 26.0
        if e["audio"].get("us") or e["audio"].get("uk"):
            score += 24.0
        if e["lineage"]:
            score += 22.0 + min(len(e["lineage"]), 4) * 4.0
        if e["etymologyText"]:
            score += 10.0
        score += min(e["rawSenseCount"], 8) * 3.5
        has_examples = any(s.get("examples") for s in e["senses"])
        if has_examples:
            score += 12.0
        score += min(len(e["derived"]) + len(e["related"]), 12) * 1.6
        if e["doublets"]:
            score += 8.0
        if "-" in wid or "'" in wid:
            score -= 18.0
        if 3 <= len(wid) <= 14:
            score += 8.0
        elif len(wid) > 18:
            score -= 10.0
        # Penalize purely archaic/obsolete entries slightly so modern vocabulary ranks first
        all_tags = [t for s in e["senses"] for t in (s.get("tags") or [])]
        if all_tags and all(t in ("archaic", "rare", "dated") for t in all_tags):
            score -= 14.0
        if any(t in ("formal", "literary", "philosophy", "rhetoric") for t in all_tags):
            score += 6.0

        scored.append((score, wid))

    scored.sort(key=lambda x: (-x[0], x[1]))
    selected_ids = {wid for _, wid in scored[:max_words]}
    print(f"[ETL] Selected top {len(selected_ids):,} lemmas (guaranteed curated included: {len(guaranteed & selected_ids)}/{len(guaranteed)})", flush=True)

    # Build Root Graph from selected words
    # Map root_id -> metadata & word list
    root_buckets: dict[str, dict[str, Any]] = {}
    word_to_roots: dict[str, list[str]] = defaultdict(list)

    for wid in selected_ids:
        e = entries[wid]
        lineage = e["lineage"]
        if not lineage:
            continue

        # Candidate roots from this word's lineage
        candidates = []
        for idx, st in enumerate(lineage):
            lang = st["lang"]
            form = st["form"]
            norm = normalize_root_form(form)
            if len(norm.lstrip("*")) < 2:
                continue
            prio = ROOT_LANG_PRIORITY.get(lang, 20)
            # Prefer deeper/ancient steps (earlier index in oldest->newest lineage)
            if idx == 0:
                prio += 15
            rid = f"{lang}:{norm}"
            candidates.append((prio, rid, st))

        candidates.sort(key=lambda x: -x[0])
        # Attach word to up to 2 most informative roots (e.g., PIE root + Latin/Greek root)
        picked_langs = set()
        for _, rid, st in candidates:
            if st["lang"] in picked_langs:
                continue
            picked_langs.add(st["lang"])
            word_to_roots[wid].append(rid)

            rb = root_buckets.get(rid)
            if rb is None:
                norm = normalize_root_form(st["form"])
                meaning = (
                    st.get("meaning")
                    or FAMOUS_ROOT_GLOSSES.get((st["lang"], st["form"]))
                    or FAMOUS_ROOT_GLOSSES.get((st["lang"], norm))
                    or ""
                )
                rb = {
                    "id": rid,
                    "form": st["form"],
                    "lang": st["lang"],
                    "langName": st["langName"],
                    "meaning": meaning,
                    "wordIds": [],
                    "branchMap": defaultdict(list),
                    "branchMeanings": defaultdict(Counter),
                    "meaningVotes": Counter(),
                }
                root_buckets[rid] = rb
            if st.get("meaning"):
                rb["meaningVotes"][st["meaning"]] += 1
            rb["wordIds"].append(wid)

            # Determine intermediate branch (the step right after this root, or the word's origin)
            branch_label = None
            branch_lang = None
            branch_meaning = ""
            for j, st2 in enumerate(lineage):
                if f"{st2['lang']}:{normalize_root_form(st2['form'])}" == rid:
                    if j + 1 < len(lineage):
                        nxt = lineage[j + 1]
                        if nxt["lang"] == st2["lang"] and j + 2 < len(lineage):
                            nxt = lineage[j + 2]
                        branch_label = f"{nxt['langName']} {nxt['form']}"
                        branch_lang = nxt["langName"]
                        branch_meaning = (nxt.get("meaning") or "").strip()
                    break
            if not branch_label:
                branch_label = f"Direct {st['langName']} branch"
                branch_lang = st["langName"]
            rb["branchMap"][(branch_lang, branch_label)].append(wid)
            if branch_meaning:
                rb["branchMeanings"][(branch_lang, branch_label)][branch_meaning] += 1

            if len(word_to_roots[wid]) >= 2:
                break

    # Keep productive roots (>= 3 words, or guaranteed curated roots with >= 2 words)
    score_lookup = {wid: sc for sc, wid in scored}
    final_roots: list[dict[str, Any]] = []
    kept_root_ids: set[str] = set()

    for rid, rb in root_buckets.items():
        # Deduplicate & sort wordIds by richness score
        wids = sorted(set(rb["wordIds"]), key=lambda w: (-score_lookup.get(w, 0), w))
        if len(wids) < 3:
            continue
        # Resolve best meaning
        meaning = rb["meaning"]
        if not meaning and rb["meaningVotes"]:
            meaning = rb["meaningVotes"].most_common(1)[0][0]
        if not meaning:
            meaning = f"{rb['langName']} root"

        # Group branches cleanly (top 6 branches, collapse tail into "Other descendants")
        branch_items = sorted(rb["branchMap"].items(), key=lambda kv: -len(kv[1]))
        branches = []
        used_in_branches = set()
        for (b_lang, b_label), b_words in branch_items[:6]:
            bw = sorted(set(b_words), key=lambda w: (-score_lookup.get(w, 0), w))
            if not bw:
                continue
            used_in_branches.update(bw)
            bm_votes = rb["branchMeanings"].get((b_lang, b_label))
            b_meaning = bm_votes.most_common(1)[0][0][:90] if bm_votes else ""
            branch_obj: dict[str, Any] = {
                "id": f"{rid}::{len(branches)}",
                "form": b_label,
                "langName": b_lang,
                "wordIds": bw[:24],
            }
            if b_meaning:
                branch_obj["meaning"] = b_meaning
            branches.append(branch_obj)
        remaining = [w for w in wids if w not in used_in_branches]
        if remaining and len(branches) > 0:
            branches.append({
                "id": f"{rid}::other",
                "form": f"Other {rb['langName']} derivatives",
                "langName": rb["langName"],
                "wordIds": remaining[:24],
            })

        kept_root_ids.add(rid)
        final_roots.append({
            "id": rid,
            "form": rb["form"],
            "lang": rb["lang"],
            "langName": rb["langName"],
            "meaning": meaning[:90],
            "wordIds": wids[:80],
            "totalWords": len(wids),
            "branches": branches,
        })

    # Sort roots by productivity + curated richness
    final_roots.sort(key=lambda r: (-r["totalWords"], -ROOT_LANG_PRIORITY.get(r["lang"], 0), r["form"]))
    # Cap roots.json to top 3,500 productive roots to stay super snappy
    final_roots = final_roots[:3500]
    kept_root_ids = {r["id"] for r in final_roots}
    print(f"[ETL] Built {len(final_roots):,} productive root constellations", flush=True)

    # Assemble final index tuples and 64 shards
    shards: dict[str, dict[str, Any]] = {f"{i:02x}": {} for i in range(NUM_SHARDS)}
    index_rows: list[list[Any]] = []
    daily_candidates: list[tuple[float, str]] = []

    for wid in sorted(selected_ids):
        e = entries[wid]
        origin = determine_origin(e["lineage"], e["etymologyText"])
        rids = [r for r in word_to_roots.get(wid, []) if r in kept_root_ids]
        sc = score_lookup.get(wid, 0)
        # Tier classification: 1 = Core everyday, 2 = Elevated/Academic, 3 = Rare/Scholarly
        if e["rawSenseCount"] >= 5 and len(wid) <= 9:
            tier = 1
        elif e["rawSenseCount"] >= 2 or e["audio"].get("us") or wid in guaranteed:
            tier = 2
        else:
            tier = 3

        sh = shard_for(wid)
        primary_ipa = e["ipa"].get("us") or e["ipa"].get("uk") or ""
        short_gloss = e["senses"][0]["gloss"]
        if len(short_gloss) > 105:
            short_gloss = short_gloss[:102].rstrip() + "..."

        # Filter linked words to ones actually in our selected lexicon
        doublets = [w for w in e["doublets"] if w in selected_ids and w != wid][:8]
        related = [w for w in e["related"] if w in selected_ids and w != wid][:10]
        derived = [w for w in e["derived"] if w in selected_ids and w != wid][:12]

        # Clean synonyms/antonyms in senses to keep clickable ones fresh
        dossier: dict[str, Any] = {
            "id": wid,
            "word": e["word"],
            "pos": e["pos"],
            "primaryPos": e["pos"][0],
            "origin": origin,
            "tier": tier,
            "ipa": e["ipa"],
            "senses": e["senses"],
            "etymologyText": e["etymologyText"],
            "lineage": e["lineage"],
            "rootIds": rids,
        }
        if e["audio"]:
            dossier["audio"] = e["audio"]
        if e["morphemes"]:
            dossier["morphemes"] = e["morphemes"]
        if doublets:
            dossier["doublets"] = doublets
        if related:
            dossier["related"] = related
        if derived:
            dossier["derived"] = derived

        shards[sh][wid] = dossier
        index_rows.append([
            wid,
            e["word"],
            e["pos"][0],
            primary_ipa,
            origin,
            tier,
            rids,
            short_gloss,
            sh,
        ])

        # Candidate for Etymon of the Day: rich lineage, IPA, good gloss, root family, interesting tier
        if rids and primary_ipa and e["etymologyText"] and len(e["lineage"]) >= 2 and 6 <= len(wid) <= 15:
            bonus = 40 if wid in guaranteed else 0
            bonus += 15 if any(s.get("examples") for s in e["senses"]) else 0
            bonus += 12 if doublets else 0
            bonus += 10 if tier == 2 else 0
            daily_candidates.append((sc + bonus, wid))

    # Build collections.json (curated tracks filtered to present words + dailyPool + kinship puzzles)
    tracks = []
    for t in CURATED_TRACKS:
        wids = [w for w in t["wordIds"] if w in selected_ids]
        if wids:
            tracks.append({**t, "wordIds": wids})

    daily_candidates.sort(key=lambda x: (-x[0], x[1]))
    # Interleave curated words + top interesting words for 365 unique daily etymons
    daily_pool: list[str] = []
    seen_daily = set()
    for t in tracks:
        for w in t["wordIds"]:
            if w not in seen_daily and entries[w]["ipa"].get("us") and word_to_roots.get(w):
                seen_daily.add(w)
                daily_pool.append(w)
    for _, w in daily_candidates:
        if w not in seen_daily:
            seen_daily.add(w)
            daily_pool.append(w)
        if len(daily_pool) >= 365:
            break

    # Build Kinship Puzzles: curated + auto-generated from productive roots
    kinship_puzzles = []
    for p in CURATED_KINSHIP_PUZZLES:
        if all(w in selected_ids for w in p["kinWords"]) and all(w in selected_ids for w in p["decoys"]):
            kinship_puzzles.append(p)

    # Index words by 2-letter prefix for plausible decoy generation
    by_prefix: dict[str, list[str]] = defaultdict(list)
    for row in index_rows:
        wid = row[0]
        if len(wid) >= 4 and "-" not in wid:
            by_prefix[wid[:2]].append(wid)

    used_puzzle_roots = {p["rootForm"].lower() for p in kinship_puzzles}
    for r in final_roots:
        if len(kinship_puzzles) >= 96:
            break
        if r["form"].lower() in used_puzzle_roots:
            continue
        if r["meaning"].endswith(" root") or len(r["meaning"]) < 3:
            continue
        # Pick 3 diverse kin words (not sharing the exact same 5-letter stem)
        kin: list[str] = []
        stems = set()
        for w in r["wordIds"]:
            if len(w) < 4 or "-" in w:
                continue
            stem = w[:5]
            if stem in stems:
                continue
            stems.add(stem)
            kin.append(w)
            if len(kin) == 3:
                break
        if len(kin) < 3:
            continue

        # Find 2 plausible decoys sharing starting letters with kin words but NOT sharing this root
        r_set = set(r["wordIds"])
        decoys: list[str] = []
        for kw in kin:
            for cand in by_prefix.get(kw[:2], []):
                if cand in r_set or cand in decoys or cand in kin:
                    continue
                cand_roots = set(word_to_roots.get(cand, []))
                if r["id"] in cand_roots:
                    continue
                # Must have its own etymology so explanation is truthful
                if entries[cand]["lineage"]:
                    decoys.append(cand)
                    break
            if len(decoys) == 2:
                break
        if len(decoys) < 2:
            continue

        used_puzzle_roots.add(r["form"].lower())
        kinship_puzzles.append({
            "id": f"auto-{len(kinship_puzzles)}",
            "rootForm": r["form"],
            "rootLang": r["langName"],
            "rootMeaning": r["meaning"],
            "explanation": f"{', '.join(kin)} all trace back to {r['langName']} {r['form']} ('{r['meaning']}'). Meanwhile, {decoys[0]} and {decoys[1]} come from unrelated roots.",
            "kinWords": kin,
            "decoys": decoys,
        })

    # Write output files
    out_dir.mkdir(parents=True, exist_ok=True)
    shards_dir = out_dir / "shards"
    shards_dir.mkdir(parents=True, exist_ok=True)

    total_bytes = 0

    def write_json(path: Path, data: Any) -> int:
        payload = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        path.write_bytes(payload)
        return len(payload)

    total_bytes += write_json(out_dir / "index.json", index_rows)
    total_bytes += write_json(out_dir / "roots.json", final_roots)
    total_bytes += write_json(out_dir / "collections.json", {
        "tracks": tracks,
        "dailyPool": daily_pool,
        "kinshipPuzzles": kinship_puzzles,
    })

    shard_keys = sorted(shards.keys())
    for sk in shard_keys:
        total_bytes += write_json(shards_dir / f"{sk}.json", shards[sk])

    manifest = {
        "version": "1.0.0",
        "mode": "full",
        "builtAt": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "source": "English Wiktionary via Kaikki.org (Wiktextract)",
        "license": "CC BY-SA 4.0",
        "wordCount": len(index_rows),
        "rootCount": len(final_roots),
        "puzzleCount": len(kinship_puzzles),
        "shardCount": len(shard_keys),
        "shards": shard_keys,
        "totalBytes": total_bytes,
    }
    write_json(out_dir / "manifest.json", manifest)

    print(f"[ETL] Done! Wrote {len(index_rows):,} words, {len(final_roots):,} roots, {len(kinship_puzzles)} puzzles across {len(shard_keys)} shards.")
    print(f"[ETL] Total uncompressed data size: {total_bytes / 1e6:.2f} MB in {out_dir}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Build Etymon static lexicon from Kaikki.org Wiktionary dump")
    parser.add_argument("--mode", choices=["full", "seed"], default="full")
    parser.add_argument("--out", type=Path, default=Path("public/data"))
    parser.add_argument("--max-words", type=int, default=28000)
    parser.add_argument("--cache", type=Path, default=SCRIPT_DIR / ".cache" / "kaikki-en.jsonl.gz")
    parser.add_argument("--input", type=Path, default=None, help="Optional pre-downloaded jsonl.gz path")
    args = parser.parse_args()

    if args.mode == "seed":
        # If a local seed bundle exists, unpack it; otherwise run a quick small build from Kaikki
        dump_path = args.input or download_kaikki(args.cache)
        build_from_kaikki(dump_path, args.out, max_words=min(args.max_words, 5000))
    else:
        dump_path = args.input or download_kaikki(args.cache)
        build_from_kaikki(dump_path, args.out, max_words=args.max_words)


if __name__ == "__main__":
    main()
