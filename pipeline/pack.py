"""Write the app's word data as a small index plus one file per root (bundle v3).

    public/data/index.json        roots + a summary of every word (tier,
                                  first definition, parts, IPA): what lists,
                                  the root table and the Sounds chart need
    public/data/words/<root>.json full entries, loaded when a word is opened
                                  (and precached in the background for offline)

Size savings over one bundle.json:
- each word records its source once (`src`); a field only carries `from`
  when it differs (rule-split parts). The app restores `from` on load.
- extra and hidden words keep one definition and no examples; core words
  keep everything. The full entry is always one tap away on Wiktionary.
- summaries cut the first definition to ~110 characters and carry no
  revision details (the app links them to the word's Wiktionary page; the
  full entry, with revision, loads when the word is opened).
- `"from": "rule"` stands for parts split by Etymon's rules.
"""
import json
import re
import shutil
from pathlib import Path

GLOSS_MAX = 110


def _strip(item, src):
    if not item:
        return None
    f = item.get("from")
    if f == src:
        return {"value": item["value"]}
    if f and f.get("source") == "etymon" and str(f.get("retrieved", "")).startswith("rule split"):
        return {"value": item["value"], "from": "rule"}  # the app expands this
    return item


def _short(text):
    if len(text) <= GLOSS_MAX:
        return text
    cut = text[:GLOSS_MAX].rsplit(" ", 1)[0].rstrip(",;:")
    return cut + "…"


def compact(w, summary, chunk):
    src = w["senses"][0]["definition"]["from"] if w["senses"] else None
    out = {"id": w["id"], "tier": w["tier"]}
    for k in ("tierReason", "zipf", "literal"):
        if w.get(k) is not None:
            out[k] = w[k]
    if not summary:  # summaries get a plain Wiktionary link from the id in the app
        out["src"] = src
    senses = w["senses"]
    if summary:
        s0 = senses[0]
        out["senses"] = [{"partOfSpeech": s0["partOfSpeech"],
                          "definition": {"value": _short(s0["definition"]["value"])}}]
        out["chunk"] = chunk
        out["partial"] = True
    else:
        if w["tier"] != "core":
            senses = senses[:1]
        out["senses"] = []
        for s in senses:
            item = {"partOfSpeech": s["partOfSpeech"], "definition": _strip(s["definition"], src)}
            if s.get("examples") and w["tier"] == "core":
                item["examples"] = [_strip(e, src) for e in s["examples"]]
            out["senses"].append(item)
        if w.get("etymology"):
            out["etymology"] = _strip(w["etymology"], src)
        if w.get("related"):
            out["related"] = w["related"]
    for k in ("ipa", "parts"):
        if w.get(k):
            out[k] = _strip(w[k], src)
    return out


def safe(name):
    return re.sub(r"[^a-z0-9-]", "_", name.lower()) or "_"


def write(bundle, out_dir):
    """Write index.json and words/*.json under out_dir; returns sizes in MB."""
    out_dir = Path(out_dir)
    words_dir = out_dir / "words"
    if words_dir.exists():
        shutil.rmtree(words_dir)
    words_dir.mkdir(parents=True)
    old = out_dir / "bundle.json"
    if old.exists():
        old.unlink()

    chunk_of = {}
    for r in bundle["roots"]:
        for wid in r["family"]:
            chunk_of.setdefault(wid, safe(r["id"]))
    chunks = {}
    for w in bundle["words"]:
        c = chunk_of.get(w["id"], "other")
        chunks.setdefault(c, []).append(w)

    dump = lambda obj: json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
    index = {
        "version": 3,
        "generated": bundle["generated"],
        "roots": bundle["roots"],
        "words": [compact(w, True, chunk_of.get(w["id"], "other")) for w in bundle["words"]],
    }
    (out_dir / "index.json").write_text(dump(index))
    total = 0
    for c, ws in chunks.items():
        p = words_dir / f"{c}.json"
        p.write_text(dump({"version": 3, "words": [compact(w, False, c) for w in ws]}))
        total += p.stat().st_size
    return {
        "index_mb": round((out_dir / "index.json").stat().st_size / 1e6, 2),
        "word_files": len(chunks),
        "word_files_mb": round(total / 1e6, 2),
        "largest_word_file_kb": round(max(p.stat().st_size for p in words_dir.iterdir()) / 1e3),
    }
