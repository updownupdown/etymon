#!/usr/bin/env python3
"""One-off: for every page in the word data, what else its spelling is in the dump."""
import gzip, json, sys, glob
from collections import defaultdict
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_lexicon import download_kaikki, form_kind, spelling_target, SCRIPT_DIR, WORD_RE

pages = {}
for f in glob.glob(sys.argv[1] + "/shards/*.json"):
    pages.update(json.load(open(f, encoding="utf-8")))
dump = download_kaikki(SCRIPT_DIR / ".cache" / "kaikki-en.jsonl.gz")
out = defaultdict(list)
with gzip.open(dump, "rt", encoding="utf-8", errors="ignore") as fh:
    for line in fh:
        if '"lang_code": "en"' not in line and '"lang_code":"en"' not in line:
            continue
        raw = json.loads(line)
        w = (raw.get("word") or "").strip()
        if w not in pages:
            continue
        senses = []
        for s in raw.get("senses") or []:
            to = [t.get("word") for t in (s.get("form_of") or s.get("alt_of") or [])]
            if not to and (t := spelling_target(s)):
                to = [t]
            senses.append([((s.get("glosses") or [""])[-1])[:90], s.get("tags") or [], to, form_kind(s, raw.get("pos") or "")])
        out[w].append({"pos": raw.get("pos"), "n": raw.get("etymology_number"), "tr": len(raw.get("translations") or []),
                       "note": (raw.get("etymology_text") or "")[:160], "senses": senses})
keep = {w: v for w, v in out.items() if any(s[2] for e in v for s in e["senses"]) or any(e["pos"] not in ("noun", "verb", "adj", "adv") for e in v)}
json.dump(keep, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(len(pages), "pages,", len(keep), "listed")
