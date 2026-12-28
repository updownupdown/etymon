#!/usr/bin/env python3
"""
Checks src/data/everyday-forms.json: spellings such as "made" that lead to the word people mean (make), though a
rarer word is spelled the same.

  python3 scripts/check_everyday_forms.py public/data [--unread]

The word each one leads to has to have a page and may not lead on, and what the file says about the page of its own
has to stand in that page's meanings. --unread lists pages that are also a form of another word and that nobody has
read yet. Until someone does, they keep their page, with a line that names the other word. Add a spelling to the file
when its everyday use is nowhere on its page; otherwise add it to scripts/etl/forms_read.txt.
"""

from __future__ import annotations

import glob
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
KINDS = {"past", "plural", "comparison", "form", "contraction"}
SMALL_WORDS = set("a an the or of in on to and with for who what it by its one something someone kind certain that at".split())


def check(forms: dict, words: dict) -> list[str]:
    bad = []
    for w, (to, kind, *also) in forms.items():
        if to not in words:
            bad.append(f"{w}: no page for {to}")
        if to in forms:
            bad.append(f"{w}: leads to {to}, which leads on")
        if kind not in KINDS:
            bad.append(f"{w}: unknown kind {kind}")
        d = words.get(w)
        if not d:
            bad.append(f"{w}: has no page of its own, so it needs no entry")
            continue
        told = d.get("formOf")
        if told and told[0] != to:
            bad.append(f"{w}: leads to {to}, but the word data calls it a form of {told[0]}")
        meant = " ".join(s["gloss"].lower() for s in d["senses"])
        for x in re.findall(r"[a-z]+", " ".join(also).lower()):
            if x not in SMALL_WORDS and x[:5] not in meant:
                bad.append(f"{w}: “{x}” is not in the meanings on its page")
    return bad


def main() -> int:
    where = next((a for a in sys.argv[1:] if not a.startswith("-")), "public/data")
    words: dict = {}
    for f in glob.glob(os.path.join(where, "shards", "*.json")):
        with open(f, encoding="utf-8") as fh:
            words.update(json.load(fh))
    with open(os.path.join(HERE, "..", "src", "data", "everyday-forms.json"), encoding="utf-8") as fh:
        forms = json.load(fh)["forms"]
    with open(os.path.join(HERE, "etl", "forms_read.txt"), encoding="utf-8") as fh:
        read = set(fh.read().split())
    bad = check(forms, words)
    for b in bad:
        print(f"[forms] FAILED {b}")
    unread = sorted(w for w, d in words.items() if (d.get("formOf") or ["", "spelling"])[1] != "spelling" and w not in forms and w not in read)
    if "--unread" in sys.argv:
        for w in unread:
            print(f"{w} ({' '.join(words[w]['formOf'])}): {words[w]['senses'][0]['gloss']}")
    if not bad:
        print(f"[forms] {len(forms)} spellings lead to the word people mean; {len(unread)} new ones nobody has read yet")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
