#!/usr/bin/env python3
"""
Checks the hand-written entries in src/data/insights.json before the app is built.

Each entry names two or more sources. On top of that, every old spelling on a Letters tab must stand
in the word's own origin note, and the letters of today's row must spell the word.

  python3 scripts/check_insights.py public/data
"""

from __future__ import annotations

import glob
import json
import os
import re
import sys
import unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))


def flat(s: str) -> str:
    """Without length marks and dots, which notes add or leave out."""
    return "".join(c for c in unicodedata.normalize("NFD", s.lower()) if unicodedata.category(c) != "Mn")


def check(entries: dict, words: dict) -> list[str]:
    bad: list[str] = []
    for w, e in entries.items():
        d = words.get(w)
        if not d:
            bad.append(f"{w}: no such page")
            continue
        if len(set(e.get("sources") or [])) < 2:
            bad.append(f"{w}: needs two sources")
        note = flat(" ".join([d.get("etymologyText") or ""] + [o.get("etymologyText") or "" for o in d.get("others") or []]))
        if let := e.get("letters"):
            rows = [(when, cells.split(" ")) for when, cells in let["rows"]]
            if len({len(c) for _, c in rows}) != 1:
                bad.append(f"{w}: rows of different lengths")
                continue
            for when, cells in rows:
                form = "".join(c for c in cells if c != "_")
                if when.endswith("today"):
                    if not when.startswith("Said") and form not in (w, d["word"]):
                        bad.append(f"{w}: today's row spells {form}")
                elif not re.search(rf"(?<!\w){re.escape(flat(form))}(?!\w)", note):
                    bad.append(f"{w}: {when} {form} is not in the word's note")
            for i in let["notes"]:
                if not 0 <= int(i) < len(rows[0][1]):
                    bad.append(f"{w}: note on a missing letter")
        if m := e.get("meanings"):
            years = [i[0] for i in m["items"]]
            if len(years) < 2 or years != sorted(years) or years[0] < 700 or years[-1] > 2026:
                bad.append(f"{w}: years out of order")
            if not any(len(i) > 2 for i in m["items"]):
                bad.append(f"{w}: no meaning in use today")
    return bad


def main() -> int:
    data = sys.argv[1] if len(sys.argv) > 1 else "public/data"
    words: dict = {}
    for f in glob.glob(os.path.join(data, "shards", "*.json")):
        with open(f, encoding="utf-8") as fh:
            words.update(json.load(fh))
    with open(os.path.join(HERE, "..", "src", "data", "insights.json"), encoding="utf-8") as fh:
        entries = json.load(fh)
    bad = check(entries, words)
    for b in bad:
        print(f"[insights] FAILED {b}")
    if not bad:
        print(f"[insights] {len(entries)} entries checked")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
