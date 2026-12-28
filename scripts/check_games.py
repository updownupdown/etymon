#!/usr/bin/env python3
"""
Checks the hand-written answers behind the games in src/data/games/ before the app is built.

  python3 scripts/check_games.py public/data

A game's answer has to fit the word data, and no other answer on the screen may be just as right:
  false-friends.json    one false friend among three translations, and never one known to be a true match
  register-ladder.json  the middle word's note names French; the last word's note names Latin and not French
  word-forge.json       the parts spell the word, and no wrong tile is the right part under another name
  root-families.json    every word goes back to its family's root, and to no other family on the board. Root Kinship
                        puts words of one family beside another as wrong answers, so each such pair is checked too
"""

from __future__ import annotations

import glob
import json
import os
import re
import sys
import unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
GAMES = os.path.join(HERE, "..", "src", "data", "games")

# Notes that mention French without having come that way: a cousin, a later influence, a second opinion.
FRENCH_ONLY_MENTIONED = {"initiate", "demonstrate", "aqueous", "minute"}
# Word data moves a little with each refresh. The game skips a word whose page is gone.
DRIFT = 0.03

SMALL_WORDS = {"to", "of", "the", "a", "an", "in", "on", "for", "and", "or", "not", "be"}


def flat(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", s.lower()) if unicodedata.category(c) != "Mn")


def note(d: dict) -> str:
    return " ".join([d.get("etymologyText") or ""] + [o.get("etymologyText") or "" for o in d.get("others") or []])


def senses(s: str) -> set[str]:
    return set(re.findall(r"[^\W\d_]+", re.sub(r"\([^)]*\)", "", s.lower()))) - SMALL_WORDS


def false_friends(data: dict, words: dict) -> list[str]:
    bad = []
    never = {(n["lang"], n["word"].lower()): n for n in data["never"]}
    seen = set()
    for r in data["rounds"]:
        w, opts = r["word"], r["options"]
        if w not in words:
            bad.append(f"{w}: no such page")
        if w in seen:
            bad.append(f"{w}: two rounds")
        seen.add(w)
        wrong = [o for o in opts if o.get("false")]
        if len(opts) != 4 or len(wrong) != 1:
            bad.append(f"{w}: needs four options and one false friend")
        if len({o["lang"] for o in opts}) != 4:
            bad.append(f"{w}: two options in one language")
        for o in wrong:
            if (o["lang"], o["word"].lower()) in never:
                bad.append(f"{w}: {o['lang']} {o['word']} {never[(o['lang'], o['word'].lower())]['because']}")
            if re.search(rf"\b{re.escape(w)}\b", o["means"].lower()):
                bad.append(f"{w}: the false friend {o['word']} is given the English meaning")
    return bad


def ladder(data: dict, words: dict) -> list[str]:
    bad = []
    seen: set[str] = set()
    for s in data["sets"]:
        g, f, l = s["germanic"], s["french"], s["latin"]
        for w in (g, f, l):
            if w not in words:
                bad.append(f"{w}: no such page")
            if w in seen:
                bad.append(f"{w}: in two sets")
            seen.add(w)
        if not all(w in words for w in (g, f, l)):
            continue
        if not re.search(r"Germanic|Old English|Old Norse|Middle English|\+ -en\b", note(words[g])):
            bad.append(f"{g}: its note doesn't call it Germanic")
        if not re.search(r"French|Anglo-Norman", note(words[f])):
            bad.append(f"{f}: its note doesn't name French")
        if "Latin" not in note(words[l]):
            bad.append(f"{l}: its note doesn't name Latin")
        if re.search(r"French|Anglo-Norman", note(words[l])) and l not in FRENCH_ONLY_MENTIONED:
            bad.append(f"{l}: its note names French")
    return bad


def forge(data: dict, words: dict) -> list[str]:
    bad = []
    seen = set()
    for c in data["words"]:
        w, parts = c["word"], c["parts"]
        if w not in words:
            bad.append(f"{w}: no such page")
        if w in seen:
            bad.append(f"{w}: listed twice")
        seen.add(w)
        if "".join(p["text"] for p in parts) != w:
            bad.append(f"{w}: the parts don't spell it")
        right = {p["kind"]: p for p in parts}
        if len(right) != len(parts):
            bad.append(f"{w}: two parts of one kind")
        for d in c["decoys"]:
            r = right.get(d["kind"])
            if not r:
                bad.append(f"{w}: wrong tile {d['text']} has no column")
            elif d["text"].startswith(r["text"]) or r["text"].startswith(d["text"]):
                bad.append(f"{w}: wrong tile {d['text']} is {r['text']} in another spelling")
            elif senses(d["means"]) & senses(r["means"]):
                bad.append(f"{w}: wrong tile {d['text']} means the same as {r['text']}")
            else:
                other = "".join(d["text"] if p is r else p["text"] for p in parts)
                if other in words and d["kind"] == "suffix":
                    bad.append(f"{w}: the wrong ending {d['text']} makes {other}, from the same root")
    return bad


def families(data: dict, words: dict) -> tuple[list[str], list[str], int]:
    bad, drift, total = [], [], 0
    home: dict[str, str] = {}
    never = {(n["root"], n["word"]): n["because"] for n in data["not"]}
    if len({f["kin"] for f in data["families"]}) < 4:
        bad.append("fewer than four separate roots")
    for f in data["families"]:
        root = f["root"]
        if len({w[:3] for w in f["words"]}) < 4:
            bad.append(f"{root}: can't fill a row with four different openings")
        keys = [root] + f.get("also", [])
        forms = [flat(k.split(":", 1)[1].split("~")[0]).strip("*-") for k in keys]
        for w in f["words"]:
            total += 1
            if w in home:
                bad.append(f"{w}: in {home[w]} and in {root}")
            home[w] = root
            if (root, w) in never:
                bad.append(f"{w}: not under {root}, it is {never[(root, w)]}")
            d = words.get(w)
            if not d:
                drift.append(f"{w}: no such page")
            elif not set(keys) & set(d.get("rootIds") or []) and not any(x in flat(note(d)) for x in forms):
                drift.append(f"{w}: its page no longer leads to {root}")
    return bad, drift, total


NOT_IN_A_GAME = re.compile(r"\b(?:slur|vulgar|sexual (?:act|intercourse|organ)|genital|penis|vagina|prostitut|excrement)", re.I)
# Where a note stops saying what the word comes from.
ASIDE = re.compile(r"\b(?:cognates?|compare|cf|akin|related|unrelated|displaced|doublet|whence|influenced|see also)\b", re.I)


def ancestry(w: str, words: dict) -> tuple[str, set[str]]:
    """What a word's note, and the notes of the words it is built from, say it comes from; and its families."""
    told, roots, seen = [], set(), set()
    while w in words and w not in seen:
        seen.add(w)
        d = words[w]
        text = d.get("etymologyText") or ""
        cut = ASIDE.search(text)
        told.append(text[: cut.start()] if cut else text)
        roots |= set(d.get("rootIds") or [])
        w = d.get("base") or ""
    return " ".join(told), roots


def wrong_answers(data: dict, words: dict) -> tuple[list[str], int]:
    """Every word Root Kinship can show as a wrong answer, against every root it can be shown for."""
    bad, pairs = [], 0
    fams, mixed = data["families"], data["mixed"]
    kins = {f["kin"] for f in fams}
    all_words = {w for f in fams for w in f["words"]}
    for w, ks in mixed.items():
        if w not in all_words or not set(ks) <= kins:
            bad.append(f"{w}: listed as mixed, but the word or its kin is gone")
    for i, a in enumerate(fams):
        for b in fams[i + 1 :]:
            if a["kin"] != b["kin"] and set(a["deep"]) & set(b["deep"]):
                bad.append(f"{a['root']} and {b['root']}: one older root, {' '.join(set(a['deep']) & set(b['deep']))}, but two kins")
    named = {}
    for f in fams:
        forms = {k.split(":", 1)[1].split("~")[0] for k in [f["root"], *f.get("also", [])]} | {f["form"], *f["deep"]}
        named[f["root"]] = re.compile("|".join(rf"(?<![\w*]){re.escape(flat(x))}(?!\w)" for x in forms if len(x.strip("*-")) > 2))
    for f in fams:
        for w in f["words"]:
            if w not in words:
                continue
            if NOT_IN_A_GAME.search(words[w]["senses"][0]["gloss"]):
                bad.append(f"{w}: not a word for a game")
            text, roots = ancestry(w, words)
            text = flat(text)
            for g in fams:
                if g["kin"] == f["kin"] or g["kin"] in mixed.get(w, []):
                    continue
                pairs += 1
                if roots & {g["root"], *g.get("also", [])} or named[g["root"]].search(text):
                    bad.append(f"{w}: a wrong answer for {g['root']}, though its own note leads there")
    return bad, pairs


def main() -> int:
    where = sys.argv[1] if len(sys.argv) > 1 else "public/data"
    words: dict = {}
    for f in glob.glob(os.path.join(where, "shards", "*.json")):
        with open(f, encoding="utf-8") as fh:
            words.update(json.load(fh))

    def load(name: str) -> dict:
        with open(os.path.join(GAMES, name), encoding="utf-8") as fh:
            return json.load(fh)

    ff, reg, fo, fam = (load(n + ".json") for n in ("false-friends", "register-ladder", "word-forge", "root-families"))
    bad = false_friends(ff, words) + ladder(reg, words) + forge(fo, words)
    more, drift, total = families(fam, words)
    bad += more
    more, pairs = wrong_answers(fam, words)
    bad += more
    if len(drift) > total * DRIFT:
        bad += drift
    else:
        for d in drift:
            print(f"[games] note: {d}")
    for b in bad:
        print(f"[games] FAILED {b}")
    if not bad:
        print(
            f"[games] checked {len(ff['rounds'])} false friends, {len(reg['sets'])} ladder sets, "
            f"{len(fo['words'])} forge words, {len(fam['families'])} root families ({total} words, {pairs:,} wrong answers)"
        )
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
