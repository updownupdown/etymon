#!/usr/bin/env python3
"""
Turns the word data into the files the app loads. Runs in both build paths, always last:

  - the monthly refresh, right after build_lexicon.py
  - every deploy, on the stored data bundle

Everything about a word's origin (line, parts, dates, relatives, families) is worked out again
here from the word's own note, by derive.py. Nothing in this step uses the network.
check_data.py then has to pass before anything is published.
"""

from __future__ import annotations

import base64
import glob
import json
import os
import re
import sys
import unicodedata
from collections import Counter
from typing import Any

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from curated_data import CURATED_TRACKS
from derive import build_roots, derive_words, doublets_in_note, note_cognates, shared_step, sure_line, word_parts

ETL_DIR = os.path.dirname(os.path.abspath(__file__))
DEMOTE_HOMOGRAPH_TAGS = {"obsolete", "dialectal"}

# Greek precomposed vrachy/macron -> plain Greek vowels so Newsreader renders crisp polytonic accents
GREEK_LENGTH_MAP = str.maketrans({
    "\u1fb0": "α", "\u1fb1": "α", "\u1fb8": "Α", "\u1fb9": "Α",
    "\u1fd0": "ι", "\u1fd1": "ι", "\u1fd8": "Ι", "\u1fd9": "Ι",
    "\u1fe0": "υ", "\u1fe1": "υ", "\u1fe8": "Υ", "\u1fe9": "Υ",
})

ARCHAIC_VV_RX = re.compile(r"\bvv(?=[aeiouhy])|(?<=[aeiou])vv\b|(?<=[a-z])vv(?=[a-z])", re.I)

def clean_greek_diacritics(text: str) -> str:
    if not text:
        return text
    # Remove detached combining breve (U+0306) and precomposed Latin/Greek breve vowels (ŭ, ĭ, ᾰ, etc.),
    # then NFC-recompose so polytonic accents sit crisply on Greek & transliterated letters.
    out = text.translate(GREEK_LENGTH_MAP)
    out = unicodedata.normalize("NFD", out)
    out = out.replace("\u0306", "")
    # Strip combining macron on Greek letters only (keep Latin macrons like ā, ē, ī, ō, ū intact)
    out = re.sub(r"([\u0370-\u03ff\u1f00-\u1fff])\u0304", r"\1", out)
    return unicodedata.normalize("NFC", out)


def normalize_archaic_quote(text: str) -> str:
    if not text:
        return text
    # Replace archaic long-s (ſ -> s) and Early Modern double-v (vv -> w, e.g. vvhereof -> whereof, novv -> now)
    out = text.replace("ſ", "s")
    if "vv" in out or "VV" in out or "Vv" in out:
        def _rep_vv(m: re.Match[str]) -> str:
            s = m.group(0)
            return "W" if s[0].isupper() else "w"
        out = ARCHAIC_VV_RX.sub(_rep_vv, out)
    return out


def is_archaic_quote(text: str) -> bool:
    return ("ſ" in text) or bool(ARCHAIC_VV_RX.search(text))


IPA_FIX_OVERRIDES = {
    "distrain": "/dɪˈstɹeɪn/",
    "disyllable": "/daɪˈsɪləbəl/",
}

IPA_UNCONDITIONAL_OVERRIDES = {
    ("facade", "/fəˈseɪd/"): "/fəˈsɑːd/",
    ("coin", "/ˈkwaɪn/"): "/kɔɪn/",
    ("angle", "/ˈeɪŋ.ɡəl/"): "/ˈæŋ.ɡəl/",
}

# Regional Indian (ɖ, ʈ, ɳ, ɽ, ɭ) / Aus-NZ-Scot (ʉ, ɐ, æɪ, ʌʊ, æʊ) / narrow SSB (ɵ) markers
REGIONAL_IPA_RX = re.compile(r"[ɖʈɳɽɭɵʉɐɘɯɤɨ]|æɪ|ʌʊ|æʊ|ɐʉ|əʉ")

IPA_TOFU_STRIP_RX = re.compile(r"[\u0361\u035c\u032f\u031a\u031d-\u0320\u0325\u032a\u032c\u02d4]")
IPA_NORM_MAP = str.maketrans({
    "\u1d7b": "ɪ",  # ᵻ -> ɪ
    "\u1d7f": "ʊ",  # ᵿ -> ʊ
    "\u0275": "ʊ",  # ɵ -> ʊ (narrow SSB FOOT vowel -> standard RP /ʊ/)
    "\u026b": "l",  # ɫ -> l
    "\u00e4": "ɑ",  # ä -> ɑ
})


def is_clean_standard_phonemic(ipa_str: str) -> bool:
    s = (ipa_str or "").strip()
    if not (s.startswith("/") and "/" in s[1:]):
        return False
    if s.startswith("/-") or s.endswith("-/"):
        return False
    return not bool(REGIONAL_IPA_RX.search(s))


def sanitize_ipa(ipa_str: str, wid: str = "") -> str:
    if not ipa_str:
        return ipa_str
    if (wid, ipa_str) in IPA_UNCONDITIONAL_OVERRIDES:
        return IPA_UNCONDITIONAL_OVERRIDES[(wid, ipa_str)]
    if wid in IPA_FIX_OVERRIDES and re.search(r"[āēīōū]", ipa_str):
        return IPA_FIX_OVERRIDES[wid]
    out = IPA_TOFU_STRIP_RX.sub("", ipa_str)
    out = out.translate(IPA_NORM_MAP)
    return out


WIKI_LINK_RX = re.compile(r"\[\[(?:[^|\]]+\|)?([^\]]+)\]\]")
LEADING_CAPTION_TAIL_RX = re.compile(r"^[^\[\]]*\]\]\s*")
WIKI_TEMPLATE_RX = re.compile(r"\{\{([^{}|]+)(?:\|[^{}]*)?\}\}")


def clean_wiki_markup(text: str) -> str:
    if not text:
        return text
    out = text
    if "]]" in out and "[[" not in out.split("]]")[0]:
        out = LEADING_CAPTION_TAIL_RX.sub("", out)
    if "[[" in out or "]]" in out:
        out = WIKI_LINK_RX.sub(r"\1", out)
        out = out.replace("[[", "").replace("]]", "")
    if "{{" in out:
        out = WIKI_TEMPLATE_RX.sub(r"\1", out)
        out = re.sub(r"\{\{[^{}]*\}\}", "", out)
    return out.strip()


def read_json(path: str) -> Any:
    with open(path, "r", encoding="utf-8") as fh:
        return json.load(fh)


def write_json(path: str, data: Any) -> int:
    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    with open(path, "wb") as fh:
        fh.write(payload)
    return len(payload)


NOT_AN_EXAMPLE = re.compile(r"(?:Near-?|Partial )?(?:synonym|antonym|hypernym|hyponym|holonym|meronym|comeronym|troponym|coordinate term|alternative form)s?\b[^:]{0,20}:", re.I)


def clean_senses(dossier: dict[str, Any]) -> None:
    """Drop repeated senses, prefer modern examples, and put living senses before dead ones."""
    raw_senses = dossier.get("senses") or []
    deduped_senses: list[dict[str, Any]] = []
    sense_key_idx: dict[tuple[str, str], int] = {}
    senses_changed = False
    for sense in raw_senses:
        gloss = clean_wiki_markup(sense.get("gloss") or "")
        if gloss != (sense.get("gloss") or ""):
            sense["gloss"] = gloss
            senses_changed = True
        exs = sense.get("examples")
        if exs:
            filtered_exs = [
                clean_wiki_markup(normalize_archaic_quote(e))
                for e in exs
                if e and not e.lstrip().startswith("{{quote-")
            ]
            filtered_exs = [e.strip("\"“” ") if e.count('"') + e.count("“") + e.count("”") == 1 else e for e in filtered_exs]
            filtered_exs = [e for e in filtered_exs if len(e) >= 4 and not NOT_AN_EXAMPLE.match(e)]
            if len(filtered_exs) > 1:
                modern = [e for e in filtered_exs if not is_archaic_quote(e)]
                archaic = [e for e in filtered_exs if is_archaic_quote(e)]
                filtered_exs = modern + archaic
            if filtered_exs != sense.get("examples"):
                if filtered_exs:
                    sense["examples"] = filtered_exs
                else:
                    sense.pop("examples")
                senses_changed = True

        skey = (f"{sense.get('o', 0)}:" + (sense.get("pos") or "").strip().lower(), re.sub(r"\s+", " ", gloss.strip().lower()))
        if skey[1] and skey in sense_key_idx:
            existing = deduped_senses[sense_key_idx[skey]]
            if sense.get("examples"):
                ex_list = existing.setdefault("examples", [])
                for ex in sense["examples"]:
                    if ex not in ex_list:
                        ex_list.append(ex)
            if sense.get("synonyms"):
                syn_list = existing.setdefault("synonyms", [])
                for syn in sense["synonyms"]:
                    if syn not in syn_list:
                        syn_list.append(syn)
            senses_changed = True
            continue
        if skey[1]:
            sense_key_idx[skey] = len(deduped_senses)
        deduped_senses.append(sense)

    if len(deduped_senses) >= 2 and not any(s.get("o") for s in deduped_senses) and (set(deduped_senses[0].get("tags") or []) & DEMOTE_HOMOGRAPH_TAGS):
        live_senses = [s for s in deduped_senses if not (set(s.get("tags") or []) & DEMOTE_HOMOGRAPH_TAGS)]
        dead_senses = [s for s in deduped_senses if (set(s.get("tags") or []) & DEMOTE_HOMOGRAPH_TAGS)]
        if live_senses:
            deduped_senses = live_senses + dead_senses
            senses_changed = True

    if senses_changed:
        dossier["senses"] = deduped_senses


def clean_sound(wid: str, dossier: dict[str, Any]) -> None:
    """Standard IPA symbols, and recordings filed under the right accent."""
    ipa_obj = dossier.get("ipa")
    if isinstance(ipa_obj, dict):
        other_list = [x for x in (ipa_obj.get("other") or []) if isinstance(x, str)]
        for slot in ("us", "uk"):
            val = ipa_obj.get(slot)
            if isinstance(val, str) and val:
                if slot == "us" and REGIONAL_IPA_RX.search(val):
                    promoted = next((c for c in other_list if is_clean_standard_phonemic(c)), None)
                    if promoted:
                        val = promoted
                        ipa_obj[slot] = val
                clean_val = sanitize_ipa(val, wid)
                if clean_val != ipa_obj.get(slot):
                    ipa_obj[slot] = clean_val
        if other_list:
            clean_other = [sanitize_ipa(x, wid) for x in other_list]
            if clean_other != ipa_obj.get("other"):
                ipa_obj["other"] = clean_other

    # 5. Re-bucket mislabeled UK (Vealhurl) & AU Wikimedia recordings cleanly and strip En-uk phrase clips ("a bottle", "to draw")
    audio = dossier.get("audio")
    if isinstance(audio, dict) and audio:
        us_url = audio.get("us")
        uk_url = audio.get("uk")
        if us_url:
            fn = us_url.split("/")[-1]
            is_uk_speaker = (
                fn.startswith("En-uk-")
                or fn.startswith("En-gb-")
                or "Vealhurl" in fn
                or "Tesco250" in fn
                or "I_learned_some_phrases" in fn
                or "Back_ache" in fn
                or "Pvanp7" in fn
            )
            is_au_speaker = bool(re.match(r"^en-au[-_]", fn, re.I))
            if is_uk_speaker:
                if not uk_url:
                    audio["uk"] = us_url
                    uk_url = us_url
                del audio["us"]
            elif is_au_speaker:
                audio["au"] = us_url
                del audio["us"]
        if uk_url:
            fn_uk = uk_url.split("/")[-1]
            if re.match(r"^En-uk-(?:a|to|the)_", fn_uk, re.I):
                del audio["uk"]


# --------------------------------------------------------------------------- doublets

dbl_bad_word_rx = re.compile(
    r"^(?:fuck|fucker|fucking|fucked|motherfucker|shit|shitty|bullshit|cunt|cock|dick|pussy|twat|"
    r"whore|slut|bitch|asshole|arsehole|bastard|piss|wank|dildo|semen|penis|vagina|anus|rape|rapist|"
    r"nigger|nigga|negro|faggot|fag|kike|spic|wetback|chink|gook|coon|tranny|retard|retarded)$",
    re.I,
)
dbl_bad_gloss_rx = re.compile(
    r"\b(?:vulgar|profanity|slur|derogatory|pejorative|offensive|obsolete|archaic|dialectal|"
    r"eye dialect|misspelling|alternative form|alternative spelling|plural of|surname|given name|"
    r"acronym|initialism)\b",
    re.I,
)
us_uk_subs = [
    (re.compile(r"our$"), "or"),
    (re.compile(r"re$"), "er"),
    (re.compile(r"ise$"), "ize"),
    (re.compile(r"isation$"), "ization"),
    (re.compile(r"ogue$"), "og"),
    (re.compile(r"ae"), "e"),
    (re.compile(r"oe"), "e"),
    (re.compile(r"ll"), "l"),
    (re.compile(r"y$"), "ie"),
]

def _is_trivial_doublet(a: str, b: str) -> bool:
    if a.startswith(b) or b.startswith(a) or a.endswith(b) or b.endswith(a):
        return True
    if a[:5] == b[:5]:
        return True
    if abs(len(a) - len(b)) <= 1 and a[:4] == b[:4]:
        return True
    for rx_s, rep_s in us_uk_subs:
        if rx_s.sub(rep_s, a) == b or rx_s.sub(rep_s, b) == a:
            return True
    return False

def _short_dbl_gloss(g: str) -> str:
    s = re.sub(r"^\([^()]{1,28}\)\s*", "", (g or "").strip())
    s = s.split(";")[0].split(". ")[0].strip().rstrip(".,;:")
    if len(s) > 48:
        s = s[:45].rsplit(" ", 1)[0].rstrip(",;:") + "…"
    if s and not (len(s) > 1 and s[0].isupper() and s[1].isupper()):
        s = s[0].lower() + s[1:]
    return s


def build_doublets(words: dict[str, dict[str, Any]]) -> tuple[list[dict[str, str]], dict[str, set[str]]]:
    """Pairs for the game and the word page. A pair needs a note that says "doublet", or a settled shared ancestor."""
    links: dict[str, set[str]] = {}
    for wid, d in words.items():
        for t in doublets_in_note(d.get("etymologyText") or ""):
            if t in words and t != wid:
                links.setdefault(wid, set()).add(t)
                # The other word may have several origins; only a one-origin word can take the link back.
                if words[t].get("origins", 1) == 1:
                    links.setdefault(t, set()).add(wid)

    def linked(a: str, b: str) -> bool:
        return b in links.get(a, ()) or a in links.get(b, ())

    out: list[dict[str, str]] = []
    seen: set[str] = set()
    dropped = 0
    for item in read_json(os.path.join(ETL_DIR, "curated_doublets.json")):
        a, b = item["left"].lower(), item["right"].lower()
        if a not in words or b not in words or a == b or "|".join(sorted((a, b))) in seen:
            continue
        st = shared_step(words[a], words[b], words)
        if not linked(a, b) and not st:
            dropped += 1
            continue
        seen.add("|".join(sorted((a, b))))
        out.append(item)
        links.setdefault(a, set()).add(b)
        links.setdefault(b, set()).add(a)

    counts: Counter[str] = Counter(x for i in out for x in (i["left"].lower(), i["right"].lower()))
    found: list[tuple[int, dict[str, str]]] = []
    for a in sorted(links):
        for b in sorted(links[a]):
            key = "|".join(sorted((a, b)))
            if key in seen or not re.match(r"^[a-z]{3,14}$", a) or not re.match(r"^[a-z]{3,14}$", b):
                continue
            da, db = words[a], words[b]
            ga, gb = da["senses"][0]["gloss"], db["senses"][0]["gloss"]
            if any(dbl_bad_word_rx.match(w) for w in (a, b)) or any(dbl_bad_gloss_rx.search(g) for g in (ga, gb)):
                continue
            if da["tier"] + db["tier"] > 4 or _is_trivial_doublet(a, b):
                continue
            st = shared_step(da, db, words)
            if not st or not st.get("meaning"):
                continue
            left, right = sorted((a, b))
            lg, rg = _short_dbl_gloss(words[left]["senses"][0]["gloss"]), _short_dbl_gloss(words[right]["senses"][0]["gloss"])
            if len(lg) < 3 or len(rg) < 3 or lg.lower() == rg.lower():
                continue
            seen.add(key)
            score = (36 - 10 * (da["tier"] + db["tier"])) + (10 if a[0] != b[0] else 0) + (4 if da.get("audio") else 0) + (4 if db.get("audio") else 0)
            found.append((score, {
                "left": left, "right": right, "source": st["form"], "sourceLang": st["langName"],
                "note": f"Both go back to {st['langName']} {st['form']} (“{st['meaning']}”): “{left}” ({lg}) and “{right}” ({rg}).",
            }))
    found.sort(key=lambda x: (-x[0], x[1]["left"], x[1]["right"]))
    for _, item in found:
        if counts[item["left"]] >= 4 or counts[item["right"]] >= 4 or len(out) >= 1050:
            continue
        counts[item["left"]] += 1
        counts[item["right"]] += 1
        out.append(item)
    print(f"[doublets] {len(out)} pairs; left out {dropped} hand-listed pairs the notes don't support")
    return out, links


# --------------------------------------------------------------------------- word of the day

# Exclude overly plain/everyday concrete nouns unless they have a famous etymology in curated tracks
plain_everyday = {
    "bottle", "table", "chair", "water", "apple", "bread", "horse", "house",
    "paper", "plate", "spoon", "knife", "shirt", "shoes", "socks", "pants",
    "floor", "grass", "stone", "stick", "clock", "brush", "broom", "bucket",
    "truck", "train", "plane", "wheel", "door", "fence", "river", "cloud",
    "storm", "rainy", "sunny", "green", "black", "white", "brown", "seven",
    "eight", "three", "first", "second", "third", "month", "today", "night",
    "light", "heavy", "small", "large", "short", "thick", "clean", "dirty",
    "happy", "angry", "sleep", "drink", "laugh", "smile", "think", "write",
    "speak", "stand", "bring", "carry", "build", "start", "close", "begin",
    "animal", "person", "people", "family", "mother", "father", "sister",
    "brother", "friend", "school", "garden", "kitchen", "bedroom", "morning",
    "evening", "summer", "winter", "spring", "autumn", "monday", "friday",
    "sunday", "number", "letter", "pencil", "pillow", "blanket", "chicken",
    "butter", "cheese", "pepper", "carrot", "potato", "tomato", "banana",
    "orange", "yellow", "purple", "silver", "golden", "wooden", "plastic",
    "cotton", "jacket", "pocket", "button", "collar", "sleeve", "finger",
    "shoulder", "stomach", "tongue", "throat", "eyebrow", "forehead",
    "general", "special", "regular", "natural", "central", "several",
    "certain", "similar", "popular", "various", "serious", "obvious",
    "curious", "nervous", "famous", "simple", "single", "double", "triple",
    "middle", "bottom", "corner", "center", "circle", "square", "around",
    "behind", "beside", "inside", "outside", "without", "between", "through",
    "because", "however", "instead", "already", "nothing", "someone",
    "another", "neither", "whether", "nothing", "anything", "everything",
}

wotd_bad_gloss = re.compile(
    r"\b(testicle|penis|vagina|vulgar|fuck|shit|cunt|whore|asshole|genital|anus|"
    r"scrotum|semen|dildo|erection|masturbat|clitoris|fellatio|orgasm|slut|bitch|"
    r"pussy|dick|buttock|flatulat|urina|defecat|excrement|obsolete|archaic|"
    r"dialectal|slang|derogatory|offensive|pejorative|informal|colloquial|dated|"
    r"rare|historical|alternative spelling|alternative form|plural of|past tense of|"
    r"present participle of|simple past|third-person singular|superlative of|"
    r"comparative of|diminutive of|female equivalent of|initialism|acronym|"
    r"abbreviation of|contraction of|clipping of|eye dialect|misspelling|"
    r"letter of the|chemical element|a surname|a male given name|a female given name)\b",
    re.I,
)
wotd_bad_etym = re.compile(
    r"(\{\{|\[\[|unknown origin|uncertain origin|of obscure origin|\($)",
    re.I,
)


def daily_pool(words: dict[str, dict[str, Any]], track_words: set[str]) -> list[str]:
    """About three years of words of the day. Each needs a settled origin and nothing in doubt."""
    curated_track_words = track_words
    wotd_candidates: list[tuple[int, str, str, str]] = []
    for wid, d in words.items():
        if not re.match(r"^[a-z]{5,15}$", wid) or (wid in plain_everyday and wid not in track_words):
            continue
        aud = d.get("audio") or {}
        ipa = (d.get("ipa") or {}).get("us") or (d.get("ipa") or {}).get("uk") or ""
        gloss = d["senses"][0]["gloss"]
        etym = d.get("etymologyText") or ""
        if not (aud.get("us") or aud.get("uk")) or not ipa or ipa.startswith("["):
            continue
        if len(etym) < 60 or wotd_bad_etym.search(etym) or len(gloss) < 20 or wotd_bad_gloss.search(gloss):
            continue
        line = sure_line(d, words)
        if d.get("doubt") or d.get("mixed") or d.get("end") or len(d.get("lineage") or []) != len(line) or len(line) < 2:
            continue
        if not any(s.get("meaning") for s in line):
            continue
        score = 40 + min(len(line), 5) * 4 + (24 if d.get("literal") else 0) + (12 if word_parts(d) else 0)
        score += 36 if wid in track_words else 0
        score += min(len(d["rootIds"]), 2) * 6 + (6 if d.get("since") else 0) + (5 if len(d["senses"]) >= 2 else 0)
        score += {1: 9, 2: 4}.get(d["tier"], 0) + (6 if 7 <= len(wid) <= 13 else 0)
        score += 7 if d["origin"] in ("Greek", "Arabic", "Sanskrit", "Norse") else 0
        if re.search(r"(ness|ings?|ments?|ers?|ors?|ed|ly|able|ible|less|ful|ish)$", wid) and wid not in track_words:
            score -= 18
        if len(wid) <= 5 and wid not in track_words:
            score -= 10
        wotd_candidates.append((score, wid, d["origin"], d["rootIds"][0] if d["rootIds"] else f"word:{wid}"))

    wotd_candidates.sort(key=lambda x: (-x[0], x[1]))

    # Select top 1,096 (3 full years + leap day) with stem deduplication & per-root diversity cap
    target_days = 1096
    selected_pool: list[tuple[int, str, str, str]] = []
    used_stems: set[str] = set()
    root_counts: dict[str, int] = {}

    for cand in wotd_candidates:
        score, wid, origin, proot = cand
        stem = wid[:5]
        if stem in used_stems and wid not in curated_track_words:
            continue
        if not proot.startswith("word:") and root_counts.get(proot, 0) >= 4:
            continue
        selected_pool.append(cand)
        used_stems.add(stem)
        root_counts[proot] = root_counts.get(proot, 0) + 1
        if len(selected_pool) >= target_days:
            break

    # Interleave deterministically so consecutive days rotate across origins & never repeat roots closely
    remaining = list(selected_pool)
    ordered_daily: list[str] = []
    recent_origins: list[str] = []
    recent_roots: list[str] = []

    buckets: list[list[tuple[int, str, str, str]]] = [[], [], [], [], [], []]
    for i, item in enumerate(remaining):
        buckets[i % len(buckets)].append(item)
    strided: list[tuple[int, str, str, str]] = []
    for b in buckets:
        strided.extend(b)

    pool_work = strided
    while pool_work:
        window = min(len(pool_work), 48)
        best_i = 0
        best_pen = 10**9
        for i in range(window):
            _, wid, origin, proot = pool_work[i]
            pen = 0
            if recent_origins and origin == recent_origins[-1]:
                pen += 50
            elif origin in recent_origins[-2:]:
                pen += 15
            if not proot.startswith("word:") and proot in recent_roots[-25:]:
                pen += 80
            pen += i * 0.1
            if pen < best_pen:
                best_pen = pen
                best_i = i
                if pen == 0:
                    break
        _, wid, origin, proot = pool_work.pop(best_i)
        ordered_daily.append(wid)
        recent_origins.append(origin)
        recent_roots.append(proot)
    return ordered_daily


# --------------------------------------------------------------------------- other spellings and forms


def build_forms(words: dict[str, dict[str, Any]], data_dir: str) -> dict[str, list[str]]:
    """form -> [word, kind]. From the dump when we have it, plus the common irregular forms."""
    path = os.path.join(data_dir, "forms.json")
    forms: dict[str, list[str]] = {}
    if os.path.exists(path):
        forms.update(read_json(path))
    for kind, table in read_json(os.path.join(ETL_DIR, "irregular_forms.json")).items():
        for lemma, fs in table.items():
            for f in fs.split():
                forms.setdefault(f, [lemma, kind])
    out = {f: v for f, v in forms.items() if v[0] in words and f not in words and f != v[0]}
    return dict(sorted(out.items()))


# --------------------------------------------------------------------------- main


def main() -> int:
    data_dir = sys.argv[1] if len(sys.argv) > 1 else "public/data"
    at = lambda name: os.path.join(data_dir, name)
    shard_files = sorted(glob.glob(os.path.join(data_dir, "shards", "*.json")))
    if not shard_files:
        print(f"No word data found in {data_dir}", file=sys.stderr)
        return 1

    shards = {sf: read_json(sf) for sf in shard_files}
    words: dict[str, dict[str, Any]] = {}
    for shard in shards.values():
        words.update(shard)
    manifest = read_json(at("manifest.json"))
    separated = bool(manifest.get("originsSeparated"))

    for wid, d in words.items():
        clean_senses(d)
        clean_sound(wid, d)
        clean_sound(wid, d)  # a second pass settles entries whose first pass changed the fallback
        for o in [d, *(d.get("others") or [])]:
            o["etymologyText"] = clean_wiki_markup(o.get("etymologyText") or "")

    derive_words(words, separated)
    rank = {wid: 10 * (4 - d["tier"]) + min(len(d["senses"]), 6) + (3 if d.get("audio") else 0) for wid, d in words.items()}
    roots = build_roots(words, rank)

    doublets, links = build_doublets(words)
    for wid, d in words.items():
        d.pop("doublets", None)
        if links.get(wid):
            d["doublets"] = sorted(links[wid], key=lambda w: (-rank[w], w))[:8]
        d["rootIds"] = d["rootIds"][:2]

    # Relatives in living languages, exactly as the note lists them.
    by_word = {wid: c for wid, d in words.items() if (c := note_cognates(d.get("etymologyText") or ""))}
    by_root: dict[str, list[list[str]]] = {}
    for wid in sorted(by_word, key=lambda w: (-len(by_word[w]), w)):
        for rid in words[wid]["rootIds"]:
            # Only an Indo-European root is sure to be the ancestor of every relative a note lists.
            if rid.startswith("ine-pro:") and len(by_word[wid]) >= 2:
                by_root.setdefault(rid, by_word[wid])

    since: dict[str, str] = {}
    literal: dict[str, list[str]] = {}
    for wid, d in words.items():
        if d.get("since"):
            since[wid] = d["since"]
        if d.get("literal"):
            g = _short_dbl_gloss(d["senses"][0]["gloss"])
            literal[wid] = [d["literal"][0], g, d["literal"][1]]

    write_json(at("attestations.json"), since)
    write_json(at("cognates.json"), {"byRoot": by_root, "byWord": by_word})
    write_json(at("formulas.json"), literal)
    write_json(at("doublets.json"), doublets)
    write_json(at("roots.json"), roots)
    forms = build_forms(words, data_dir)
    write_json(at("forms.json"), forms)

    nuances = []
    for grp in read_json(os.path.join(ETL_DIR, "curated_nuances.json")):
        ws = [w for w in (grp.get("words") or []) if w.get("word") in words]
        if len(ws) >= 2:
            nuances.append({"id": grp["id"], "words": ws})
    write_json(at("nuances.json"), nuances)
    quotes = {w: q for w, q in read_json(os.path.join(ETL_DIR, "curated_quotes.json")).items() if w in words}
    write_json(at("quotes.json"), quotes)

    def has_cloze(wid: str, d: dict[str, Any]) -> bool:
        esc = re.escape(d["word"])
        stem = re.sub(r"[ey]$", "", esc) if len(esc) >= 5 else esc
        rx = re.compile(rf"\b(?:{esc}|{stem}(?:e?s|e?d|ing|ly|er|est|y|ies|ied))\b", re.I)
        texts = [quotes[wid]["text"]] if wid in quotes else []
        texts += [e for s in d["senses"] for e in s.get("examples") or [] if isinstance(e, str)]
        return any(len(t.strip()) >= 16 and rx.search(t) for t in texts)

    cloze = {wid for wid, d in words.items() if has_cloze(wid, d)}
    ipa_uk = {}
    for wid, d in words.items():
        uk, us = (d.get("ipa") or {}).get("uk"), (d.get("ipa") or {}).get("us")
        if uk and uk != us:
            ipa_uk[wid] = uk
    write_json(at("ipa_uk.json"), ipa_uk)

    total = 0
    for sf, shard in shards.items():
        total += write_json(sf, shard)
    old_rows = {row[0]: row for row in read_json(at("index.json"))}
    index = []
    for wid in sorted(words):
        d = words[wid]
        g = d["senses"][0]["gloss"]
        ipa = (d.get("ipa") or {}).get("us") or (d.get("ipa") or {}).get("uk") or ""
        index.append([wid, d["word"], d["primaryPos"], ipa, d["origin"], d["tier"], d["rootIds"], g if len(g) <= 120 else g[:117].rsplit(" ", 1)[0] + "…", old_rows[wid][8]])
    total += write_json(at("index.json"), index)

    tracks = [{**t, "wordIds": ws} for t in CURATED_TRACKS if (ws := [w for w in t["wordIds"] if w in words])]
    track_words = {w for t in tracks for w in t["wordIds"]}
    pool = daily_pool(words, track_words)
    collections = {
        "tracks": tracks,
        "dailyPool": pool,
        "kinshipPuzzles": [],  # Root Kinship builds its own, from src/data/games/root-families.json
        "noClozeIds": sorted(w for w in set(pool) | track_words if w not in cloze),
    }
    write_json(at("collections.json"), collections)

    bits = bytearray((len(index) + 7) // 8)
    for i, row in enumerate(index):
        if row[0] in cloze:
            bits[i >> 3] |= 1 << (i & 7)
    manifest.update({"wordCount": len(index), "rootCount": len(roots), "puzzleCount": 0, "formCount": len(forms), "totalBytes": total})
    boot_manifest = {k: v for k, v in manifest.items() if k != "clozeBits"}
    manifest["clozeBits"] = base64.b64encode(bytes(bits)).decode("ascii")
    write_json(at("manifest.json"), manifest)

    first = set(pool) | track_words
    boot, extra = [], 0
    for row in index:
        if row[0] in first:
            boot.append(row)
        elif row[5] == 1 and extra < 150:
            boot.append(row)
            extra += 1
    write_json(at("boot.json"), {"manifest": boot_manifest, "collections": collections, "index": boot})

    lines = Counter(min(len(d["lineage"]), 5) for d in words.values())
    print(
        f"[origins] {len(words):,} words: {sum(n for k, n in lines.items() if k):,} with a line, "
        f"{sum(1 for d in words.values() if not d['lineage'] and d.get('parts')):,} built from parts, "
        f"{sum(1 for d in words.values() if d.get('base')):,} through their base word, "
        f"{sum(1 for d in words.values() if d.get('doubt')):,} marked as in doubt"
    )
    print(
        f"[origins] {len(roots):,} families, {len(since):,} sourced dates, {len(literal):,} literal meanings, "
        f"{len(by_word):,} words with living relatives, {len(forms):,} other forms, {len(pool):,} words of the day"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
