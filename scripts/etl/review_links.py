#!/usr/bin/env python3
"""
Lists the steps that word families could borrow from another word's note but that nobody has read yet.

  python3 scripts/etl/review_links.py public/data

Each line gives a word, where its own note stops, and where another note carries on. After reading both
notes, add the ones that hold to "links" in family_links.json. Until then the families leave them out.
"""

from __future__ import annotations

import glob
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from derive import FAMILY_LINKS, _open_end, family_lines, line_owner, name_of, too_young


def main() -> int:
    data = sys.argv[1] if len(sys.argv) > 1 else "public/data"
    words: dict = {}
    for f in glob.glob(os.path.join(data, "shards", "*.json")):
        with open(f, encoding="utf-8") as fh:
            words.update(json.load(fh))
    lines = family_lines(words)
    says: dict[str, dict[str, list[str]]] = {}
    for wid, line in lines.items():
        for older, newer in zip(line, line[1:]):
            if not name_of(older).split(":", 1)[1].lstrip("*").startswith("-"):
                says.setdefault(name_of(newer), {}).setdefault(name_of(older), []).append(wid)
    step = {name_of(s): s for line in lines.values() for s in line}
    n = 0
    for wid in sorted(words):
        if line_owner(wid, words) != wid or _open_end(words[wid]) or not lines[wid]:
            continue
        top, seen = name_of(lines[wid][0]), set()
        while top not in seen:
            seen.add(top)
            ups = says.get(top, {})
            if len(ups) != 1:
                break
            up, by = next(iter(ups.items()))
            if too_young(up.split(":")[0], top.split(":")[0]):
                break
            if wid not in FAMILY_LINKS["links"].get(f"{top} < {up}", "").split():
                n += 1
                print(f"{wid}: {top} “{step[top].get('meaning', '')}” < {up} “{step[up].get('meaning', '')}” (from {', '.join(by[:3])})")
                break
            top = up
    print(f"{n} steps not read")
    return 0


if __name__ == "__main__":
    sys.exit(main())
