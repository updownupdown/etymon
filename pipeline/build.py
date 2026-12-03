"""Build the app bundle from the indexed Wiktionary dump (docs/PLAN-next.md step 1).

    python3 pipeline/dump_index.py      # once per dump, ~15-30 min
    python3 pipeline/build.py           # minutes; rerun after any rule change
    python3 pipeline/build.py --roots 40 --out /tmp/try.json   # quick trial

Reads pipeline/raw/wikt.sqlite. Writes public/data/bundle.json (bundle v2,
what the app loads) and data/report.json. No network.

It reuses the parser in wiktionary_spike.py, with its API calls swapped for
SQLite lookups, and adds the fixes the spike found:

- {{etymon}} links are followed page to page to build chains and match
  families (biography, vocabulary);
- confix / af items without hyphens match English affixes (photograph);
- repeated chain steps with the same spelling are merged
  (French portable > English portable);
- every IPA variant is kept with its accent (CA, US, UK, AU, other);
- empty prefix / suffix glosses are filled from the English affix pages
  (tele-, -phone); the hand tables in the spike are a fallback, and both are
  counted in the report;
- the root table is generated: the spike's 20 roots (with their recall
  lists) plus Latin verbs found automatically, scored by how many frequent
  English words show the root, top N kept;
- tiers come from quality.py (core / extra / hidden), no hand review.
"""
from __future__ import annotations

import argparse
import json
import re
import sqlite3
import sys
import time
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import dump_index  # noqa: E402
import quality  # noqa: E402
import wiktionary_spike as ws  # noqa: E402

DB = HERE / "raw" / "wikt.sqlite"
OUT = HERE.parent / "public" / "data" / "bundle.json"
REPORT = HERE.parent / "data" / "report.json"
NAMES = {"en": "English", "la": "Latin", "grc": "Ancient Greek"}
MAX_BUNDLE_MB = 3.0

con: sqlite3.Connection
DUMP_DATE = "dump"
stats = Counter()


# --------------------------------------------------------------------------
# SQLite in place of the API
# --------------------------------------------------------------------------
def page_sections(title):
    return con.execute("SELECT lang, wikitext, revid FROM pages WHERE title = ?", (title,)).fetchall()


def pages_wikitext(titles):
    out = {}
    for t in set(titles):
        rows = page_sections(t)
        if rows:
            text = "\n".join(f"=={NAMES[lang]}==\n{body}" for lang, body, _ in rows)
            out[t] = (text, rows[0][2], DUMP_DATE)
    return out


def english_lemmas(titles):
    titles = list(set(titles))
    keep = set()
    for i in range(0, len(titles), 500):
        chunk = titles[i:i + 500]
        q = f"SELECT title FROM pages WHERE lang = 'en' AND title IN ({','.join('?' * len(chunk))})"
        keep |= {r[0] for r in con.execute(q, chunk)}
    return keep


def existing(titles):
    titles = list(set(titles))
    found = set()
    for i in range(0, len(titles), 500):
        chunk = titles[i:i + 500]
        q = f"SELECT DISTINCT title FROM pages WHERE title IN ({','.join('?' * len(chunk))})"
        found |= {r[0] for r in con.execute(q, chunk)}
    return found


def backlinks(title):
    """English words whose etymology names `title` (any Latin/Greek variety, or an English affix)."""
    if re.match(r"^-?[a-z]+-?$", title) and ("-" in title):
        rows = con.execute("SELECT DISTINCT word FROM links WHERE lang = 'en' AND norm IN (?, ?)",
                           (title.lower(), title.strip("-").lower()))
    else:
        keys = {ws.norm("la", title), ws.norm("grc", title)}
        rows = con.execute(
            f"SELECT DISTINCT word FROM links WHERE lang != 'en' AND norm IN ({','.join('?' * len(keys))})",
            list(keys))
    return [{"title": r[0]} for r in rows]


def api_all(list_key, **params):
    if list_key == "backlinks":
        return backlinks(params["bltitle"])
    raise RuntimeError(f"no network in build.py ({list_key})")


ws.pages_wikitext = pages_wikitext
ws.english_lemmas = english_lemmas
ws.existing = existing
ws.api_all = api_all


def no_network(**_):
    raise RuntimeError("build.py works offline; something called the API")


ws.api = no_network


# --------------------------------------------------------------------------
# Fixes on top of the spike parser
# --------------------------------------------------------------------------
def follow_etymon(ety, depth=5):
    out = dump_index.follow_etymon(con, ety, depth)
    if out:
        stats["etymon chains followed"] += 1
    return out


def expand(ety):
    """Append the followed {{etymon}} terms as mentions so verify/chain see them."""
    extra = follow_etymon(ety)
    if not extra:
        return ety
    return ety + "\n" + " ".join(f"{{{{m|{lg}|{t}|t={g}}}}}" for lg, t, g in extra)


def dedupe_chain(steps):
    out = []
    for s in steps:
        if out and out[-1]["form"].lower() == s["form"].lower():
            prev = out[-1]
            prev["language"] = f"{prev['language']}, {s['language']}"
            if s.get("gloss") and not prev.get("gloss"):
                prev["gloss"] = s["gloss"]
            stats["chain steps merged"] += 1
        else:
            out.append(dict(s))
    return out


ACCENT_MAP = [
    (re.compile(r"^(ca|canada|canadian|cane)$", re.I), "CA"),
    (re.compile(r"^(ga|genam|us|american|general american|namerica|nae|name|north american)$", re.I), "US"),
    (re.compile(r"^(rp|uk|ssb|british|received pronunciation|southern england|england)$", re.I), "UK"),
    (re.compile(r"^(au|aus|genaus|australia|australian)$", re.I), "AU"),
]


def accent_code(label):
    for rx, code in ACCENT_MAP:
        if rx.match(label.strip()):
            return code
    return "other"


def ipa_all(eng):
    """Every English IPA in the Pronunciation section, with its accent."""
    out, seen = [], set()
    for line in eng.splitlines():
        if "{{IPA|en|" not in line:
            continue
        line_accents = []
        for name, pos, named, _ in ws.templates(line):
            if name in ("a", "accent", "lb") and pos:
                line_accents += [p for p in pos if p != "en"]
        for name, pos, named, _ in ws.templates(line):
            if name != "IPA" or not pos or pos[0] != "en":
                continue
            labels = [named[k] for k in ("a", "aa") if named.get(k)]
            labels = [x.strip() for lab in labels for x in lab.split(",")] or line_accents
            accent = None
            for lab in labels:
                code = accent_code(lab)
                if code != "other":
                    accent = code
                    break
            if accent is None and labels:
                accent = "other"
            for value in pos[1:]:
                value, _mods = ws.strip_inline(value)
                if not value or not value[0] in "/[":
                    continue
                key = (accent, value)
                if key not in seen:
                    seen.add(key)
                    item = {"value": value}
                    if accent:
                        item["accent"] = accent
                    out.append(item)
                    stats[f"ipa accent {accent or 'none'}"] += 1
    return out


AFFIX_GLOSS = {}


def affix_gloss(text, kind):
    """Short gloss from the English affix page (tele- -> 'distant'), or ''."""
    title = f"{text}-" if kind == "prefix" else f"-{text}"
    if title in AFFIX_GLOSS:
        return AFFIX_GLOSS[title]
    gloss = ""
    for lang, body, _ in page_sections(title):
        if lang != "en":
            continue
        for _l, head, sec in ws.subsections(body):
            if head not in ws.POS_HEADERS:
                continue
            m = re.search(r"^# (.+)$", sec, re.M)
            if not m:
                continue
            d, dirty = ws.clean(m.group(1))
            d = re.sub(r"^(\([^)]*\)\s*)+", "", d)
            d = re.split(r"[;:.]", d)[0].strip()
            if not dirty and 2 <= len(d) <= 32 and not d.lower().startswith(("used ", "forms ", "form ")):
                gloss = d[0].lower() + d[1:]
                break
        if gloss:
            break
    AFFIX_GLOSS[title] = gloss
    return gloss


def fill_part_glosses(entry):
    for p in (entry.get("parts") or {}).get("value", []):
        if p["kind"] in ("prefix", "suffix") and not p.get("gloss"):
            g = affix_gloss(p["text"], p["kind"])
            if g:
                p["gloss"] = g
                stats["part glosses from affix pages"] += 1
            else:
                stats["part glosses missing"] += 1
        elif p.get("gloss"):
            stats["part glosses from rules or templates"] += 1


# --------------------------------------------------------------------------
# Roots: the spike's 20 plus Latin verbs found by rule
# --------------------------------------------------------------------------
def strip_marks(s):
    d = unicodedata.normalize("NFD", s)
    return "".join(c for c in d if not unicodedata.combining(c)).lower()


LATIN_ENDS = ("ere", "are", "ire", "ari", "eri", "iri", "um", "us", "i", "o", "or")


def latin_verb_roots(limit):
    """Latin verbs with the most English descendants, as root dicts."""
    spike_lemmas = {strip_marks(t) for r in ws.ROOTS for _, t in r["lemmas"]}
    spike_forms = {f for r in ws.ROOTS for f in r["forms"]}
    counts = Counter()
    for norm, n in con.execute("SELECT norm, COUNT(DISTINCT word) FROM links WHERE lang LIKE 'la%' GROUP BY norm"):
        counts[norm] = n
    out = []
    rows = con.execute("SELECT title, wikitext FROM pages WHERE lang = 'la' AND wikitext LIKE '%{{la-verb|%'")
    for title, body in rows:
        lemma = strip_marks(title)
        if lemma in spike_lemmas or not re.fullmatch(r"[a-z]+", lemma):
            continue
        stems = set()
        for name, pos, named, _ in ws.templates(body):
            if name != "la-verb" or len(pos) < 3:
                continue
            # {{la-verb|conj|lemma|present|perfect|supine}}: present and supine
            # stems (or the infinitive and supine) give the English spellings.
            for item in [pos[2]] + pos[4:5]:
                for v in re.split(r"[/,]", item):
                    v = strip_marks(ws.strip_inline(v)[0])
                    if not re.fullmatch(r"[a-z]+", v) or v in ("", "-"):
                        continue
                    for e in LATIN_ENDS:
                        if v.endswith(e) and len(v) - len(e) >= 3:
                            v = v[: -len(e)]
                            break
                    if len(v) >= 3:
                        stems.add(v)
            break
        stems = {s for s in stems if s not in spike_forms}
        if not stems:
            continue
        # cheap pre-score: English words naming the lemma or a term built on a stem
        pre = counts.get(lemma, 0) + sum(n for k, n in counts.items() if any(k.startswith(s) for s in stems)) \
            if len(stems) <= 4 else counts.get(lemma, 0)
        if pre < 4:
            continue
        meaning = ""
        m = re.search(r"^# (.+)$", body, re.M)
        if m:
            meaning, _ = ws.clean(m.group(1))
            meaning = re.sub(r"^(\([^)]*\)\s*)+", "", meaning)
            meaning = re.split(r"[;,(]", meaning)[0].strip()
            meaning = re.sub(r"^to\s+", "", meaning, flags=re.I)
        if not meaning:
            continue
        forms = sorted(stems, key=len)
        out.append({"id": forms[0], "forms": forms, "meaning": meaning, "origin": "latin",
                    "lemmas": [("la", title)], "check": "", "pre": pre})
    out.sort(key=lambda r: -r["pre"])
    stats["latin verb candidates"] = len(out)
    return out[:limit]


# --------------------------------------------------------------------------
def build_root(root, words, report):
    t0 = time.time()
    affixes = list(root.get("en_affixes", ()))
    affixes += [a.strip("-") for a in affixes]  # confix/af items come without hyphens
    terms, english = ws.family_terms(root)
    cands = {c for c in ws.candidates(terms, english, affixes) if re.fullmatch(r"[a-z]+", c)}
    pages = pages_wikitext(cands)
    fam, rejected = [], []
    for title in sorted(cands):
        page = pages.get(title)
        if not page:
            continue
        eng = ws.lang_section(page[0], "English")
        eng_x = re.sub(r"(?s)(===\s*Etymology[^=]*===\n)(.*?)(?=\n===)",
                       lambda m: m.group(1) + expand(m.group(2)), eng)
        v = ws.verify(eng_x, terms, affixes)
        if not v:
            rejected.append(title)
            continue
        ety, body, matched = v
        entry, _meta = ws.build_word(title, page, root, ety, body, eng_x)
        if not entry["senses"]:
            rejected.append(title + " (no definition)")
            continue
        entry.pop("review", None)
        prons = ipa_all(eng)
        if prons:
            entry["ipa"] = {"value": prons, "from": entry["senses"][0]["definition"]["from"]}
        else:
            entry.pop("ipa", None)
        if entry.get("etymology"):
            entry["etymology"]["value"] = dedupe_chain(entry["etymology"]["value"])
        fill_part_glosses(entry)
        fam.append(entry)
        words.setdefault(title, entry)
    ids = [e["id"] for e in fam]
    check = root["check"].split()
    report.append({
        "root": root["id"], "lemmas": [t for _, t in root["lemmas"]], "kept": len(fam),
        "rejected": len(rejected), "check_found": [w for w in check if w in ids],
        "check_missed": [w for w in check if w not in ids], "seconds": round(time.time() - t0, 1),
    })
    note_from = {"source": "wiktionary",
                 "url": "https://en.wiktionary.org/wiki/" + root["lemmas"][0][1].replace(" ", "_")}
    return {
        "id": root["id"], "forms": root["forms"], "meaning": root["meaning"], "origin": root["origin"],
        "kind": "root", "family": ids, "completeAt": 1,
        "note": {"value": "from " + ", ".join(t for _, t in root["lemmas"]), "from": note_from},
    }


def validate(bundle):
    errs, ids = [], set()
    rids = {r["id"] for r in bundle["roots"]}
    ok = {"wiktionary", "wordnet", "etymon", "user"}
    chk = lambda where, item: item is None or item.get("from", {}).get("source") in ok or errs.append(where)
    for w in bundle["words"]:
        if w["id"] in ids:
            errs.append(f"dup {w['id']}")
        ids.add(w["id"])
        for k in ("ipa", "parts", "etymology"):
            chk(f"{w['id']} {k}", w.get(k))
        if w.get("tier") not in ("core", "extra", "hidden"):
            errs.append(f"{w['id']} tier")
        if not w["senses"]:
            errs.append(f"{w['id']} no senses")
        for s in w["senses"]:
            chk(f"{w['id']} sense", s["definition"])
        for p in (w.get("parts") or {}).get("value", []):
            if p.get("rootId") and p["rootId"] not in rids:
                p.pop("rootId")  # root not kept in the table: plain part
    for r in bundle["roots"]:
        for i in r["family"]:
            if i not in ids:
                errs.append(f"root {r['id']} missing {i}")
    return errs


def main():
    global con, DUMP_DATE
    ap = argparse.ArgumentParser()
    ap.add_argument("--db", type=Path, default=DB)
    ap.add_argument("--out", type=Path, default=OUT)
    ap.add_argument("--report", type=Path, default=REPORT)
    ap.add_argument("--roots", type=int, default=250, help="size of the root table")
    ap.add_argument("--candidates", type=int, default=400, help="Latin verbs to try before cutting")
    args = ap.parse_args()
    if not args.db.exists():
        sys.exit(f"{args.db} not found: run pipeline/dump_index.py first")
    con = sqlite3.connect(args.db)
    DUMP_DATE = dict(con.execute("SELECT key, value FROM meta").fetchall()).get("dump_mtime", "dump")
    ws.TODAY = DUMP_DATE
    t0 = time.time()

    roots_in = list(ws.ROOTS) + latin_verb_roots(max(0, args.candidates))
    words, roots, report = {}, [], []
    used_ids = set()
    for i, r in enumerate(roots_in, 1):
        if r["id"] in used_ids:
            r = {**r, "id": f"{r['id']}-{strip_marks(r['lemmas'][0][1])}"}
        used_ids.add(r["id"])
        root = build_root(r, words, report)
        if root["family"]:
            roots.append(root)
        if i % 25 == 0:
            print(f"{i}/{len(roots_in)} roots, {len(words)} words, {time.time() - t0:,.0f}s", flush=True)

    if ws.zipf_frequency is None:
        print("note: `pip install wordfreq` for frequency ordering; without it nothing reaches core")
    bundle = {"version": 2, "generated": DUMP_DATE, "roots": roots,
              "words": sorted(words.values(), key=lambda w: w["id"])}
    tiers = quality.assign(bundle)
    # Cut to the top N roots by score; drop words no kept root uses.
    bundle["roots"] = bundle["roots"][: args.roots]
    keep = {i for r in bundle["roots"] for i in r["family"]}
    bundle["words"] = [w for w in bundle["words"] if w["id"] in keep]
    errors = validate(bundle)

    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(bundle, ensure_ascii=False, separators=(",", ":")))
    size = args.out.stat().st_size / 1e6
    spike = [r for r in report if r["root"] in {x["id"] for x in ws.ROOTS}]
    found = sum(len(r["check_found"]) for r in spike)
    total = found + sum(len(r["check_missed"]) for r in spike)
    summary = {
        "dump": DUMP_DATE, "seconds": round(time.time() - t0), "roots": len(bundle["roots"]),
        "words": len(bundle["words"]), "bundle_mb": round(size, 2),
        "recall_vs_spike_lists": f"{found}/{total} ({found / max(1, total):.0%})",
        "tiers": dict(tiers), "stats": dict(stats), "validation_errors": errors[:50],
    }
    args.report.parent.mkdir(parents=True, exist_ok=True)
    args.report.write_text(json.dumps({"summary": summary, "roots": report}, ensure_ascii=False, indent=1))
    print(json.dumps(summary, ensure_ascii=False, indent=1))
    if size > MAX_BUNDLE_MB:
        print(f"WARNING: bundle is {size:.1f} MB (> {MAX_BUNDLE_MB} MB). Try --roots 150, "
              "or split per root before shipping.")


if __name__ == "__main__":
    main()
