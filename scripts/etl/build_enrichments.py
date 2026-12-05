#!/usr/bin/env python3
"""
Builds compact Tier B enrichment datasets directly from local Wiktionary shards:
  1. public/data/attestations.json  — First-attested years / historical entry eras
  2. public/data/cognates.json      — Cross-language living cognates (byRoot + byWord)

Runs in ~1.5s offline with zero external network calls, and executes automatically
in GitHub Actions right after unpacking the lexicon bundle.
"""

from __future__ import annotations

import glob
import json
import os
import re
import sys
from typing import Any

# Curated verified first-attestation labels for flagship showcase & curated vocabulary
CURATED_ATTESTATIONS: dict[str, str] = {
    "perspicacious": "c. 1640",
    "circumspect": "15th c.",
    "conspicuous": "1540s",
    "auspicious": "1590s",
    "retrospect": "1590s",
    "introspection": "1670s",
    "specious": "14th c.",
    "ephemeral": "1570s",
    "metaphor": "15th c.",
    "euphoria": "1680s",
    "periphery": "1570s",
    "eloquent": "14th c.",
    "loquacious": "1660s",
    "soliloquy": "1610s",
    "colloquial": "1750s",
    "equivocate": "1590s",
    "pellucid": "1610s",
    "benediction": "15th c.",
    "malediction": "15th c.",
    "contradict": "1570s",
    "predict": "1620s",
    "verdict": "13th c.",
    "dictionary": "1520s",
    "disaster": "1590s",
    "consider": "14th c.",
    "anachronism": "1640s",
    "synchronicity": "1880s",
    "empathy": "1909",
    "apathy": "1600s",
    "nostalgia": "1770",
    "companion": "13th c.",
    "evanescent": "1710s",
    "mellifluous": "15th c.",
    "verisimilitude": "1603",
    "ineffable": "15th c.",
    "differentiate": "1816",
    "difference": "14th c.",
    "diagnosis": "1680s",
    "paradigm": "15th c.",
    "catalyst": "1902",
    "luminous": "15th c.",
    "liminal": "1884",
    "transient": "1590s",
    "resplendent": "15th c.",
    "trivial": "15th c.",
    "fragile": "1510s",
    "incisive": "1650s",
    "prolix": "15th c.",
    "erudite": "15th c.",
    "obloquy": "15th c.",
    "abdicate": "1540s",
    "interdict": "13th c.",
    "panacea": "1540s",
    "entropy": "1868",
    "crepuscular": "1660s",
    "cavalier": "c. 1562",
    "chevalier": "14th c.",
    "cogent": "1650s",
    "laconic": "1580s",
    "homosexual": "1892",
    "homophobia": "1969",
    "doubt": "13th c.",
    "satisfy": "15th c.",
    "satisfying": "16th c.",
    "facial": "Early 17th c.",
    "facially": "17th c.",
    "clarify": "14th c.",
    "benefactor": "15th c.",
    "belligerent": "1570s",
    "magnificent": "1510s",
    "amplify": "15th c.",
    "pacify": "15th c.",
    "justify": "13th c.",
    "serendipity": "1754",
    "ubiquitous": "1830",
    "quixotic": "1791",
    "tantalize": "1590s",
    "nemesis": "1570s",
    "echo": "14th c.",
    "siren": "14th c.",
    "mentor": "1750",
    "odyssey": "1889",
    "narcissism": "1898",
    "labyrinth": "15th c.",
    "halcyon": "14th c.",
    "herculean": "1560s",
    "spartan": "1560s",
    "stoic": "14th c.",
    "cynic": "1540s",
    "stygian": "1560s",
    "titanic": "1660s",
    "atlas": "1595",
    "panic": "1603",
    "museum": "1615",
    "music": "13th c.",
    "heart": "Old English",
    "salary": "14th c.",
    "candidate": "1600s",
    "clue": "16th c.",
    "quarantine": "1660s",
    "sabotage": "1910",
    "boycott": "1880",
    "robot": "1923",
    "algorithm": "1690s",
    "algebra": "1540s",
    "zero": "1604",
    "alchemy": "14th c.",
    "zenith": "14th c.",
    "nadir": "14th c.",
    "admiral": "13th c.",
    "magazine": "1580s",
    "safari": "1859",
    "tsunami": "1897",
    "tycoon": "1857",
    "avatar": "1784",
    "juggernaut": "1854",
    "guru": "1613",
    "shampoo": "1762",
    "pajamas": "1800",
    "coffee": "1598",
    "chocolate": "1604",
}

# Curated verified living cognates for top high-leverage PIE / Latin / Greek roots
# Format: rootId -> [[code, langName, form, optionalNote], ...]
CURATED_ROOT_COGNATES: dict[str, list[list[str]]] = {
    "ine-pro:*dʰeh₁-": [
        ["FR", "French", "faire", "to do, make"],
        ["ES", "Spanish", "hacer", "to do, make"],
        ["IT", "Italian", "fare", "to do, make"],
        ["DE", "German", "tun", "to do"],
        ["EL", "Greek", "θέμα (théma)", "theme, placed"],
    ],
    "ine-pro:*dwoh₁": [
        ["FR", "French", "deux", "two"],
        ["ES", "Spanish", "dos", "two"],
        ["IT", "Italian", "due", "two"],
        ["DE", "German", "zwei", "two"],
        ["EL", "Greek", "δύο (dýo)", "two"],
    ],
    "ine-pro:*per-": [
        ["FR", "French", "par", "through, by"],
        ["ES", "Spanish", "por", "through, for"],
        ["IT", "Italian", "per", "through, for"],
        ["DE", "German", "fahren", "to travel, drive"],
        ["EL", "Greek", "πέρα (péra)", "beyond, across"],
    ],
    "ine-pro:*gʰeh₁bʰ-": [
        ["FR", "French", "avoir", "to have"],
        ["ES", "Spanish", "haber", "to have"],
        ["IT", "Italian", "avere", "to have"],
        ["DE", "German", "geben", "to give"],
        ["NL", "Dutch", "geven", "to give"],
    ],
    "ine-pro:*seh₂-": [
        ["FR", "French", "assez", "enough"],
        ["ES", "Spanish", "saciar", "to satiate"],
        ["IT", "Italian", "sazio", "full, sated"],
        ["DE", "German", "satt", "full, satisfied"],
        ["NL", "Dutch", "zat", "full, enough"],
    ],
    "ine-pro:*spek-": [
        ["FR", "French", "épier", "to spy, watch"],
        ["ES", "Spanish", "espejo", "mirror"],
        ["IT", "Italian", "specchio", "mirror"],
        ["DE", "German", "spähen", "to peer, scout"],
        ["EL", "Greek", "σκοπός (skopós)", "aim, watcher"],
    ],
    "ine-pro:*speḱ-": [
        ["FR", "French", "épier", "to spy, watch"],
        ["ES", "Spanish", "espejo", "mirror"],
        ["IT", "Italian", "specchio", "mirror"],
        ["DE", "German", "spähen", "to peer, scout"],
        ["EL", "Greek", "σκοπός (skopós)", "aim, watcher"],
    ],
    "ine-pro:*bʰer-": [
        ["FR", "French", "préférer", "to prefer"],
        ["ES", "Spanish", "conferir", "to confer"],
        ["DE", "German", "gebären", "to bear, give birth"],
        ["EL", "Greek", "φέρω (féro)", "to carry, bring"],
        ["RU", "Russian", "брать (brat')", "to take"],
    ],
    "ine-pro:*kap-": [
        ["FR", "French", "chasser", "to hunt, chase"],
        ["ES", "Spanish", "caber", "to fit, hold"],
        ["IT", "Italian", "capire", "to grasp, understand"],
        ["DE", "German", "haben", "to have"],
        ["NL", "Dutch", "hebben", "to have"],
    ],
    "ine-pro:*leyg-": [
        ["FR", "French", "lier", "to bind, tie"],
        ["ES", "Spanish", "ligar", "to bind, link"],
        ["IT", "Italian", "legare", "to tie, bind"],
        ["PT", "Portuguese", "ligar", "to connect"],
    ],
    "ine-pro:*bʰeh₂-": [
        ["FR", "French", "fable", "story, fable"],
        ["ES", "Spanish", "hablar", "to speak"],
        ["IT", "Italian", "favola", "fable, tale"],
        ["EL", "Greek", "φως (fos)", "light"],
    ],
    "ine-pro:*genh₁-": [
        ["FR", "French", "genre", "kind, gender"],
        ["ES", "Spanish", "gente", "people"],
        ["IT", "Italian", "gente", "people"],
        ["DE", "German", "Kind", "child"],
        ["EL", "Greek", "γένος (génos)", "race, kin"],
    ],
    "ine-pro:*weyd-": [
        ["FR", "French", "voir", "to see"],
        ["ES", "Spanish", "ver", "to see"],
        ["IT", "Italian", "vedere", "to see"],
        ["DE", "German", "wissen", "to know"],
        ["EL", "Greek", "ιδέα (idéa)", "idea, form"],
    ],
    "ine-pro:*leg-": [
        ["FR", "French", "lire", "to read"],
        ["ES", "Spanish", "leer", "to read"],
        ["IT", "Italian", "leggere", "to read"],
        ["EL", "Greek", "λόγος (lógos)", "word, reason"],
    ],
    "ine-pro:*steh₂-": [
        ["FR", "French", "état", "state"],
        ["ES", "Spanish", "estar", "to be, stand"],
        ["IT", "Italian", "stare", "to stand, stay"],
        ["DE", "German", "stehen", "to stand"],
        ["EL", "Greek", "στάση (stási)", "stance, stop"],
    ],
    "ine-pro:*h₃reg-": [
        ["FR", "French", "roi", "king"],
        ["ES", "Spanish", "rey", "king"],
        ["IT", "Italian", "re", "king"],
        ["DE", "German", "recht", "right, straight"],
        ["NL", "Dutch", "recht", "right, law"],
    ],
    "ine-pro:*gʷeyh₃-": [
        ["FR", "French", "vie", "life"],
        ["ES", "Spanish", "vida", "life"],
        ["IT", "Italian", "vita", "life"],
        ["DE", "German", "keck", "lively, bold"],
        ["EL", "Greek", "βίος (víos)", "life"],
    ],
    "ine-pro:*h₂eg-": [
        ["FR", "French", "agir", "to act"],
        ["ES", "Spanish", "acto", "act"],
        ["IT", "Italian", "agire", "to act"],
        ["EL", "Greek", "άγω (ágo)", "to lead, drive"],
    ],
    "ine-pro:*men-": [
        ["FR", "French", "mémoire", "memory"],
        ["ES", "Spanish", "mente", "mind"],
        ["IT", "Italian", "mente", "mind"],
        ["DE", "German", "meinen", "to think, mean"],
        ["EL", "Greek", "μνήμη (mními)", "memory"],
    ],
    "ine-pro:*gneh₃-": [
        ["FR", "French", "connaître", "to know"],
        ["ES", "Spanish", "conocer", "to know"],
        ["IT", "Italian", "conoscere", "to know"],
        ["DE", "German", "kennen", "to know"],
        ["EL", "Greek", "γνώση (gnósi)", "knowledge"],
    ],
    "ine-pro:*dewk-": [
        ["FR", "French", "conduire", "to lead, drive"],
        ["ES", "Spanish", "conducir", "to drive, lead"],
        ["IT", "Italian", "condurre", "to lead"],
        ["DE", "German", "ziehen", "to pull, draw"],
    ],
    "ine-pro:*deyk-": [
        ["FR", "French", "dire", "to say"],
        ["ES", "Spanish", "decir", "to say"],
        ["IT", "Italian", "dire", "to say"],
        ["DE", "German", "zeigen", "to show, point"],
        ["EL", "Greek", "δείχνω (deíchno)", "to show"],
    ],
    "ine-pro:*lewk-": [
        ["FR", "French", "lumière", "light"],
        ["ES", "Spanish", "luz", "light"],
        ["IT", "Italian", "luce", "light"],
        ["DE", "German", "Licht", "light"],
        ["EL", "Greek", "λευκός (lefkós)", "white, bright"],
    ],
    "ine-pro:*kerd-": [
        ["FR", "French", "cœur", "heart"],
        ["ES", "Spanish", "corazón", "heart"],
        ["IT", "Italian", "cuore", "heart"],
        ["DE", "German", "Herz", "heart"],
        ["EL", "Greek", "καρδιά (kardiá)", "heart"],
    ],
    "ine-pro:*ḱḗr": [
        ["FR", "French", "cœur", "heart"],
        ["ES", "Spanish", "corazón", "heart"],
        ["IT", "Italian", "cuore", "heart"],
        ["DE", "German", "Herz", "heart"],
        ["EL", "Greek", "καρδιά (kardiá)", "heart"],
    ],
    "ine-pro:*sekʷ-": [
        ["FR", "French", "suivre", "to follow"],
        ["ES", "Spanish", "seguir", "to follow"],
        ["IT", "Italian", "seguire", "to follow"],
        ["DE", "German", "sehen", "to see"],
    ],
    "ine-pro:*sem-": [
        ["FR", "French", "ensemble", "together"],
        ["ES", "Spanish", "simple", "simple, single"],
        ["DE", "German", "zusammen", "together"],
        ["EL", "Greek", "ομός (omós)", "same"],
    ],
    "ine-pro:*h₂el-": [
        ["FR", "French", "aliment", "food, nourishment"],
        ["ES", "Spanish", "alto", "tall, grown high"],
        ["IT", "Italian", "alto", "tall, high"],
        ["DE", "German", "alt", "old, grown"],
    ],
    "ine-pro:*ten-": [
        ["FR", "French", "tendre", "to stretch"],
        ["ES", "Spanish", "tender", "to stretch"],
        ["IT", "Italian", "tendere", "to stretch"],
        ["DE", "German", "dehnen", "to stretch"],
        ["EL", "Greek", "τόνος (tónos)", "tension, tone"],
    ],
    "ine-pro:*sed-": [
        ["FR", "French", "asseoir", "to sit"],
        ["ES", "Spanish", "sentar", "to sit"],
        ["IT", "Italian", "sedere", "to sit"],
        ["DE", "German", "sitzen", "to sit"],
        ["EL", "Greek", "έδρα (édra)", "seat, chair"],
    ],
    "ine-pro:*wer-": [
        ["FR", "French", "garder", "to guard, keep"],
        ["ES", "Spanish", "guardar", "to guard"],
        ["DE", "German", "wahren", "to preserve, watch"],
        ["NL", "Dutch", "bewaren", "to keep, guard"],
    ],
    "la-lat:caballarius": [
        ["FR", "French", "chevalier", "knight"],
        ["ES", "Spanish", "caballero", "gentleman, rider"],
        ["IT", "Italian", "cavaliere", "knight, horseman"],
        ["PT", "Portuguese", "cavaleiro", "rider, knight"],
    ],
    "la:caballus": [
        ["FR", "French", "cheval", "horse"],
        ["ES", "Spanish", "caballo", "horse"],
        ["IT", "Italian", "cavallo", "horse"],
        ["PT", "Portuguese", "cavalo", "horse"],
    ],
    "gem-pro:*lika": [
        ["DE", "German", "gleich", "alike, same"],
        ["NL", "Dutch", "gelijk", "equal, alike"],
        ["SV", "Swedish", "lik", "similar, alike"],
        ["DA", "Danish", "lig", "equal, like"],
    ],
    "ine-pro:*ne": [
        ["FR", "French", "ne / non", "not, no"],
        ["ES", "Spanish", "no", "not, no"],
        ["IT", "Italian", "non", "not"],
        ["DE", "German", "nein", "no"],
        ["RU", "Russian", "не (ne)", "not"],
    ],
}

# Living languages to extract cleanly from Wiktionary "Cognate with ..." lines
LIVING_LANGS: list[tuple[str, str, str]] = [
    ("French", "FR", "French"),
    ("Spanish", "ES", "Spanish"),
    ("Italian", "IT", "Italian"),
    ("Portuguese", "PT", "Portuguese"),
    ("German", "DE", "German"),
    ("Dutch", "NL", "Dutch"),
    ("Swedish", "SV", "Swedish"),
    ("Norwegian Bokmål", "NO", "Norwegian"),
    ("Norwegian Nynorsk", "NO", "Norwegian"),
    ("Norwegian", "NO", "Norwegian"),
    ("Danish", "DA", "Danish"),
    ("Icelandic", "IS", "Icelandic"),
    ("Greek", "EL", "Greek"),
    ("Irish", "GA", "Irish"),
    ("Welsh", "CY", "Welsh"),
    ("Russian", "RU", "Russian"),
    ("Polish", "PL", "Polish"),
    ("Hindi", "HI", "Hindi"),
]

# Build regex matching e.g. `German Bett (“bed”)` or `French chou-fleur`
LANG_ALT = "|".join(re.escape(name) for name, _, _ in LIVING_LANGS)
LANG_MAP = {name.lower(): (code, display) for name, code, display in LIVING_LANGS}

COGNATE_PAIR_RX = re.compile(
    rf"(?<!Old )(?<!Middle )(?<!Ancient )(?<!Low )(?<!High )(?<!Proto-)\b({LANG_ALT})\s+"
    rf"([^\s,;().\[\]“”\"']+)(?:\s*\((?:[^()“”\"']{{0,24}},\s*)?[“\"']([^”\"'()]{{1,36}})[”\"']\))?"
)

# Exact English attestation patterns in Wiktionary etymologyText
EXACT_DATE_PATTERNS = [
    re.compile(r"\b(?:First\s+(?:appears|attested|recorded|used)|Attested|Recorded|Coined)\s+(?:in\s+|since\s+|around\s+|from\s+)?(c\.\s*1[0-9]{3}|1[0-9]{3}s?|1[0-9]{3})\b", re.I),
    re.compile(r"\b((?:Early|Mid|Late)\s+1[0-9](?:st|nd|rd|th)\s+century)\b", re.I),
    re.compile(r"\b(1[0-9](?:st|nd|rd|th)\s+century)\b", re.I),
    re.compile(r"\b(c\.\s*1[0-9]{3})\b", re.I),
    re.compile(r"\b(?:since|from|in)\s+(1[2-9][0-9]{2}s?)\b", re.I),
]


def normalize_century_label(raw: str) -> str:
    s = re.sub(r"\s+", " ", raw.strip())
    s = re.sub(r"\bcentury\b", "c.", s, flags=re.I)
    # Capitalize Early/Mid/Late cleanly
    s = re.sub(r"^(early|mid|late)\b", lambda m: m.group(1).capitalize(), s, flags=re.I)
    return s


def extract_attestation(word_id: str, dossier: dict[str, Any]) -> str | None:
    if word_id in CURATED_ATTESTATIONS:
        return CURATED_ATTESTATIONS[word_id]

    etym = dossier.get("etymologyText") or ""
    # Skip non-English edition years like "(2nd ed. 1887)"
    cleaned_etym = re.sub(r"\([^)]*\bed\.\s*\d{4}[^)]*\)", "", etym)

    for rx in EXACT_DATE_PATTERNS:
        m = rx.search(cleaned_etym)
        if m:
            label = normalize_century_label(m.group(1))
            return label

    # Fall back to verifiable historical language stage in lineage / etymologyText
    lineage_langs = [st.get("lang", "") for st in (dossier.get("lineage") or [])]
    if "ang" in lineage_langs or re.search(r"\bfrom Old English\b|\bInherited from Old English\b", etym):
        return "Old English"
    if "enm" in lineage_langs or re.search(r"\bfrom Middle English\b|\bInherited from Middle English\b", etym):
        return "12th–15th c."
    if "xno" in lineage_langs or re.search(r"\bAnglo-Norman\b", etym):
        return "12th–14th c."
    if "frm" in lineage_langs or re.search(r"\bMiddle French\b", etym):
        return "14th–16th c."
    if "fro" in lineage_langs or re.search(r"\bOld French\b", etym):
        return "12th–14th c."
    if "la-new" in lineage_langs or re.search(r"\bNew Latin\b", etym):
        return "17th–19th c."

    return None


def extract_living_cognates(etym_text: str) -> list[list[str]]:
    if not etym_text:
        return []
    m = re.search(r"(?:Cognate with|Compare)\s+([^.]+)", etym_text, re.I)
    if not m:
        return []
    segment = m.group(1)
    seen_langs: set[str] = set()
    results: list[list[str]] = []

    for pm in COGNATE_PAIR_RX.finditer(segment):
        lang_raw, form, gloss = pm.group(1), pm.group(2), pm.group(3)
        form = form.strip(".,;:!?*‘’'\"()")
        if len(form) < 2 or form.lower() in ("and", "or", "the", "from", "with", "meaning"):
            continue
        code, display = LANG_MAP[lang_raw.lower()]
        if code in seen_langs:
            continue
        seen_langs.add(code)
        item = [code, display, form]
        if gloss:
            clean_g = gloss.split(";")[0].strip()
            if 2 <= len(clean_g) <= 32:
                item.append(clean_g)
        results.append(item)
        if len(results) >= 5:
            break

    return results


def main() -> int:
    data_dir = sys.argv[1] if len(sys.argv) > 1 else "public/data"
    shards_dir = os.path.join(data_dir, "shards")
    shard_files = sorted(glob.glob(os.path.join(shards_dir, "*.json")))
    if not shard_files:
        print(f"No shards found in {shards_dir}", file=sys.stderr)
        return 1

    attestations: dict[str, str] = {}
    cognates_by_word: dict[str, list[list[str]]] = {}
    root_agg: dict[str, dict[str, list[str]]] = {}

    # Seed root_agg with curated verified living cognates first
    for rid, items in CURATED_ROOT_COGNATES.items():
        root_agg[rid] = {item[0]: item for item in items}

    for sf in shard_files:
        with open(sf, "r", encoding="utf-8") as fh:
            shard = json.load(fh)
        for wid, dossier in shard.items():
            att = extract_attestation(wid, dossier)
            if att:
                attestations[wid] = att

            cogs = extract_living_cognates(dossier.get("etymologyText") or "")
            if cogs:
                cognates_by_word[wid] = cogs
                # Also aggregate clean living cognates onto uncurated root families
                for rid in dossier.get("rootIds") or []:
                    if rid in CURATED_ROOT_COGNATES:
                        continue
                    bucket = root_agg.setdefault(rid, {})
                    for item in cogs:
                        if item[0] not in bucket and len(bucket) < 5:
                            bucket[item[0]] = item

    # Sort cognates cleanly by language display priority
    lang_priority = {"FR": 1, "ES": 2, "IT": 3, "PT": 4, "DE": 5, "NL": 6, "EL": 7, "SV": 8, "NO": 9, "DA": 10}
    by_root: dict[str, list[list[str]]] = {}
    for rid, bucket in root_agg.items():
        if len(bucket) >= 2:
            items = sorted(bucket.values(), key=lambda x: lang_priority.get(x[0], 50))
            by_root[rid] = items[:5]

    att_path = os.path.join(data_dir, "attestations.json")
    cog_path = os.path.join(data_dir, "cognates.json")

    with open(att_path, "w", encoding="utf-8") as fh:
        json.dump(attestations, fh, separators=(",", ":"), ensure_ascii=False)
    with open(cog_path, "w", encoding="utf-8") as fh:
        json.dump({"byRoot": by_root, "byWord": cognates_by_word}, fh, separators=(",", ":"), ensure_ascii=False)

    print(
        f"Built enrichments: {len(attestations)} attestations ({os.path.getsize(att_path):,} B), "
        f"{len(by_root)} root cognate sets + {len(cognates_by_word)} word cognate sets ({os.path.getsize(cog_path):,} B)"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
