"""Everything the app says about a word's origin, worked out from that word's own note.

Both build paths run this: the monthly refresh (fresh Wiktionary data) and every deploy (the
stored data bundle). Running it twice gives the same result, because it always starts again
from the notes and never from its own earlier output.
"""

from __future__ import annotations

import json
import os
import re
import unicodedata
from collections import Counter, defaultdict
from typing import Any, Iterable

from affixes import AFFIX_MEANINGS
from languages import CODE_TO_NAME, CODES, FAMILIES, match_language
from origins import _DATE_CLAUSE_RX, _HEDGE, _Reader, flatten, parse_note, sentences, strip_tree

WORD_RE = re.compile(r"^[a-zA-Z][a-zA-Z'-]{1,26}$")

# --------------------------------------------------------------------------- age of languages

# A parent form can't belong to a later age than the form that came from it.
_AGE = {
    0: "ine-pro",
    1: "gem-pro gmw-pro itc-pro cel-pro grk-pro sla-pro iir-pro sem-pro",
    2: "la-lat la-vul grc la sa got akk egy grc-koi cel-gau x-old-latin x-old-persian x-avestan x-sumerian x-hittite x-etruscan",
    3: "ang non goh osx ofs odt frk fro xno pro sga la-med la-ecc fro-nor gkm x-old-tupi",
    4: "enm frm gmh dum gml roa-oit gmq-osw x-middle-scots x-old-spanish x-old-portuguese",
    5: "en fr de nl it es pt da sv no is sco nds yi af la-new",
}
AGE = {code: n for n, codes in _AGE.items() for code in codes.split()}


def too_young(parent: str, child: str) -> bool:
    """True for a clear reversal only, e.g. a Middle English parent of an Old English word."""
    p, c = AGE.get(parent), AGE.get(child)
    return p is not None and c is not None and (p - c >= 2 or (c == 0 and p > 0))


# --------------------------------------------------------------------------- one origin


def _short(s: str, n: int = 80) -> str:
    s = re.sub(r"\s+", " ", s or "").strip(" ,;")
    if len(s) <= n:
        return s
    cut = s[: n - 1]
    # Prefer to end at a sense break, and never inside a bracket.
    k = max(cut.rfind(";"), cut.rfind(","))
    cut = cut[:k] if k >= 18 else cut.rsplit(" ", 1)[0]
    if cut.count("(") > cut.count(")"):
        cut = cut[: cut.rfind("(")]
    return cut.strip(" ,;(") + "…"


def _slim_part(p: dict[str, Any]) -> dict[str, Any]:
    form = p["form"]
    out: dict[str, Any] = {"form": form}
    if p.get("lang") and p["lang"] != "English":
        out["lang"] = p["lang"]
    if p.get("translit"):
        out["translit"] = p["translit"]
    if p.get("meaning"):
        out["meaning"] = _short(p["meaning"], 60)
    elif not out.get("lang") and form.lower() in AFFIX_MEANINGS:
        out["meaning"] = AFFIX_MEANINGS[form.lower()]
    return out


def read_origin(note: str, word: str) -> dict[str, Any]:
    """The origin fields for one note: line (oldest first), parts, and what is in doubt."""
    got = parse_note(note or "", word)
    steps: list[dict[str, Any]] = []
    for st in got["steps"]:
        if steps and too_young(st["lang"], steps[-1]["lang"]):
            break
        if steps and steps[-1]["lang"] == st["lang"] and steps[-1]["form"] == st["form"]:
            continue
        s = {k: st[k] for k in ("lang", "langName", "form") if k in st}
        for k in ("translit", "relation", "uncertain", "also"):
            if st.get(k):
                s[k] = st[k]
        for k in ("meaning", "literal"):
            if st.get(k):
                s[k] = _short(st[k])
        steps.append(s)
    out: dict[str, Any] = {"lineage": list(reversed(steps))}
    whole = len(steps) == len(got["steps"])
    if got.get("parts") and not (got.get("partsKind") == "formed" and steps and not whole):
        items = [_slim_part(p) for p in got["parts"]]
        parts: dict[str, Any] = {"kind": got["partsKind"], "items": items}
        if got["partsKind"] == "formed" and steps:
            parts["of"] = steps[-1]["form"]
        if got.get("partsUnsure"):
            parts["uncertain"] = True
        out["parts"] = parts
        if got.get("surface") and got["partsKind"] == "formed" and steps:
            out["today"] = [_slim_part(p) for p in got["surface"]]
    if got.get("doubt"):
        out["doubt"] = True
    if got.get("mixed"):
        out["mixed"] = True
    if got.get("end") in ("unknown", "disputed") and whole:
        out["end"] = got["end"]
    if got.get("about"):
        out["about"] = got["about"]
    return out


ORIGIN_FIELDS = ("lineage", "parts", "today", "doubt", "mixed", "end", "about", "base", "literal", "since")


def word_parts(d: dict[str, Any]) -> list[dict[str, Any]] | None:
    """The parts of the English word itself (not of one of its ancestors)."""
    p = d.get("parts")
    if p and "of" not in p:
        return p["items"]
    return d.get("today")


# --------------------------------------------------------------------------- dates

_DATE = (
    r"(?:(?:c\.|ca\.|circa)\s*)?(?:(?:early|mid|late|the\s+early|the\s+late|the\s+mid)[\s-]+)?(?:the\s+)?"
    r"(?:1[0-9]{3}s?|20[0-2][0-9]s?|(?:1[0-9]|20|21|[5-9])(?:st|nd|rd|th)[\s-]+(?:century|c\.))"
)
_ATTEST_RX = re.compile(
    rf"\b(?:[Ff]irst|[Ee]arliest)?\s*(?:[Aa]ttested|[Rr]ecorded|[Uu]se\s+appears|[Aa]ppears|[Aa]ppeared|[Uu]sed|[Kk]nown|[Ii]n use|[Dd]ates|[Dd]ating|[Cc]oined)\s+"
    rf"(?:(?:in|since|from|around|about|to|as early as|at least|as|English|by|back|the|writing|print|end|beginning|start|of|or|before|[A-Z][\w.]+)\s+)*?({_DATE})"
)
_FROM_DATE_RX = re.compile(rf"^(?:[Ff]rom|[Ss]ince)\s+(?:about\s+|around\s+)?({_DATE})\s*\.?$")
_NOT_THE_WORD = re.compile(
    r"\bsenses?\b|\bmeaning\b|\bspell(?:ing|ed|t)\b|\bphrase\b|\bpronunciation\b|\bslang\b|\bform\b|\bplural\b|\busage\b|\bas an?\b|\bThe (?:noun|verb|adjective)\b|"
    r"\b(?:noun|verb|adjective|adverb)\s+(?:is|was|use|from|since)\b|\bin (?:Old |Middle |Medieval |Late |New |Ancient )?(?:Latin|French|German|Dutch|Italian|Spanish|Portuguese|Greek|Russian|Japanese|Scots|Arabic|Swedish|Danish|Norwegian|Welsh|Irish|Scottish)\b",
)


def _date_label(raw: str) -> str:
    s = re.sub(r"\s+", " ", raw.strip())
    s = re.sub(r"\b(the)\s+", "", s, flags=re.I)
    s = re.sub(r"^(?:ca\.|circa)\s*", "c. ", s, flags=re.I)
    s = re.sub(r"^c\.\s*", "c. ", s, flags=re.I)
    s = re.sub(r"(\d(?:st|nd|rd|th))[\s-]+century", r"\1 c.", s, flags=re.I)
    s = re.sub(r"\b(early|mid|late)[\s-]+(?=\d)", lambda m: m.group(1).lower() + " ", s, flags=re.I)
    return s


def label_year(label: str) -> int | None:
    m = re.search(r"\b(\d{4})", label)
    if m:
        return int(m.group(1))
    m = re.search(r"(\d{1,2})(?:st|nd|rd|th)", label)
    return (int(m.group(1)) - 1) * 100 + 50 if m else None


def note_date(note: str, lineage: list[dict[str, Any]]) -> str | None:
    """A date the note itself gives for the English word, or nothing."""
    text = strip_tree(note or "")
    flat, _, _ = flatten(re.sub(r"“[^“”]*”", "“”", text))
    found: str | None = None
    for n, (s, e) in enumerate(sentences(flat)):
        sent = flat[s:e]
        if n == 0:
            m = _DATE_CLAUSE_RX.match(sent)
            if m and not re.match(r"(?:In|From|Since)?\s*(?:the\s+)?\d{1,3}\b(?!st|nd|rd|th)", m.group(0)):
                d = re.search(_DATE, m.group(0), re.I)
                if d and not _NOT_THE_WORD.search(m.group(0)):
                    found = d.group(0)
                    break
        m = _FROM_DATE_RX.match(sent)
        if m:
            found = m.group(1)
            break
        m = _ATTEST_RX.search(sent)
        if m and not _NOT_THE_WORD.search(sent[: m.end() + 45]) and not re.search(r"\bcoined\b", sent[: m.end()][3:]):
            if match_language(sent, 0) or re.search(r"\b(?:cognate|compare)\b", sent[: m.start()], re.I):
                continue
            found = m.group(1)
            break
    if not found:
        return None
    label = _date_label(found)
    y = label_year(label)
    if y is None:
        return None
    return label if fits_line(y, lineage) else None


def fits_line(year: int, lineage: list[dict[str, Any]]) -> bool:
    """A word that was already in Old or Middle English can't be newer than that: such a date is about one meaning."""
    sure = [st["lang"] for st in lineage if not st.get("uncertain")]
    return not (("ang" in sure and year > 1150) or ("enm" in sure and year > 1500))


def sense_date(dates: list[str], lineage: list[dict[str, Any]]) -> str | None:
    """The earliest date Wiktionary gives beside a meaning, such as "from 14th c."."""
    best: tuple[int, str] | None = None
    for raw in dates:
        raw = re.sub(r"ᵗʰ", "th", raw or "")
        raw = re.sub(r"(?<=\d)(st|nd|rd|th)\s*[Cc]\.?(?![\w])", r"\1 c.", raw)
        raw = re.sub(r"(\d(?:st|nd|rd|th))\s*[–-]\s*\d{1,2}(?:st|nd|rd|th)(?=\s+(?:c\.|century))", r"\1", raw)
        m = re.search(_DATE, raw or "", re.I)
        if m and not re.search(r"\b(?:before|until|to|till)\s*$", raw[: m.start()]):
            label = _date_label(m.group(0))
            y = label_year(label)
            if y and (best is None or y < best[0]):
                best = (y, label)
    if not best or not fits_line(best[0], lineage):
        return None
    return best[1]


# --------------------------------------------------------------------------- living cognates

LIVING = {
    "French": ("FR", "French"), "Spanish": ("ES", "Spanish"), "Italian": ("IT", "Italian"),
    "Portuguese": ("PT", "Portuguese"), "German": ("DE", "German"), "Dutch": ("NL", "Dutch"),
    "Swedish": ("SV", "Swedish"), "Norwegian Bokmål": ("NO", "Norwegian"), "Norwegian Nynorsk": ("NO", "Norwegian"),
    "Norwegian": ("NO", "Norwegian"), "Danish": ("DA", "Danish"), "Icelandic": ("IS", "Icelandic"),
    "Greek": ("EL", "Greek"), "Irish": ("GA", "Irish"), "Welsh": ("CY", "Welsh"), "Russian": ("RU", "Russian"),
    "Polish": ("PL", "Polish"), "Hindi": ("HI", "Hindi"),
}
_COG_RX = re.compile(r"\b(?:Cognates?\s+(?:Cognate\s+)?(?:with|include|includes|are)|cognate\s+(?:with|to)|Cognates?:?)\s+", re.I)


def note_cognates(note: str) -> list[list[str]]:
    """Living relatives the note lists after "cognate with". Comparisons ("compare ...") are not claims of kinship."""
    rd = _Reader(strip_tree(note or ""))
    flat = rd.flat
    m = _COG_RX.search(flat)
    if not m:
        return []
    end = next((e for s, e in sentences(flat) if s <= m.start() < e), len(flat))
    out: list[list[str]] = []
    seen: set[str] = set()
    pos = m.end()
    while pos < end and len(out) < 6:
        stop = re.compile(r"\s*(?:borrowed|from|whence|which|more distantly|and also|also compare|compare|possibly|perhaps|probably|but|not)\b", re.I).match(flat, pos)
        if stop:
            break
        L = rd.languages(pos, end)
        if L:
            f = rd.form(L[2], end, True)
            if f:
                info, e = rd.brackets(f[2], end, f[0])
                e = rd.variants(e, end, info)
                form = re.sub(r"^(?:dialectal|obsolete|archaic|regional|older|modern)\s+", "", f[0].strip())
                ok = 2 <= len(form) <= 24 and len(form.split()) <= 2 and not match_language(form + " ", 0) and form not in ("Bokmål", "Nynorsk")
                for name in L[0]:
                    if ok and name in LIVING and LIVING[name][0] not in seen:
                        code, disp = LIVING[name]
                        seen.add(code)
                        item = [code, disp, form]
                        g = _short(info.get("meaning", "").split(";")[0], 32)
                        if g:
                            item.append(g)
                        out.append(item)
                pos = e
        nxt = re.compile(r"[,;]\s*(?:and\s+|or\s+)?|\s+(?:and|or)\s+").search(flat, pos, end)
        if not nxt:
            break
        # Words we could not read are skipped only when a separator follows at once.
        if flat[pos:nxt.start()].strip() and L:
            pass
        pos = nxt.end()
    return out


# --------------------------------------------------------------------------- families


def norm_form(form: str) -> str:
    form = form.strip()
    star = "*" if form.startswith("*") else ""
    nfd = unicodedata.normalize("NFD", re.sub(r"[?.,;:]+$", "", form.lstrip("*").strip()))
    return star + "".join(ch for ch in nfd if unicodedata.category(ch) != "Mn").lower().strip()


_STOP = {"the", "and", "for", "with", "from", "that", "this", "into", "one", "who", "which", "make", "made", "being", "any", "its", "out", "something", "someone", "sth", "suffix", "forming"}


def _sense_keys(g: str) -> set[str]:
    ws = re.findall(r"[a-z]{3,}", re.sub(r"\([^)]*\)", " ", g.lower()))
    return {w[:4] for w in ws if w not in _STOP}


with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "family_links.json"), encoding="utf-8") as _fh:
    FAMILY_LINKS: dict[str, Any] = json.load(_fh)

ROOT_PRIORITY = {
    "ine-pro": 100, "gem-pro": 88, "grc": 85, "la": 84, "sa": 80, "ar": 78, "non": 75, "ang": 74, "fro": 68,
    "la-med": 65, "la-lat": 65, "la-new": 64, "la-vul": 64, "fr": 60, "it": 58, "de": 58, "es": 58, "nl": 56, "xno": 55, "enm": 45,
}


def line_owner(wid: str, words: dict[str, dict[str, Any]]) -> str:
    """The word whose own note gives this word's line: itself, or the English word it was built from."""
    d = words[wid]
    own = any(not s.get("uncertain") and s["lang"] != "en" for s in d.get("lineage") or [])
    return d["base"] if not own and d.get("base") in words else wid


def sure_line(d: dict[str, Any], words: dict[str, dict[str, Any]]) -> list[dict[str, Any]]:
    """The settled part of a word's line, through its English base word when it has one."""
    line = [s for s in d.get("lineage") or [] if not s.get("uncertain") and s["lang"] != "en"]
    b = words.get(d.get("base") or "")
    if b and not line:
        line = [s for s in b.get("lineage") or [] if not s.get("uncertain") and s["lang"] != "en"]
    return line


def _core_part(d: dict[str, Any], line: list[dict[str, Any]], words: dict[str, dict[str, Any]]) -> dict[str, Any] | None:
    """For "afflīgō, from ad- + flīgō": flīgō, the one part that is a word of its own."""
    if d.get("base") in words and not [s for s in d.get("lineage") or [] if s["lang"] != "en"]:
        d = words[d["base"]]
    p = d.get("parts")
    if not line or not p or p.get("uncertain") or p["kind"] != "formed" or p.get("of") != line[0]["form"]:
        return None
    # A reconstructed root is written with a hyphen at its end (*ǵenh₁-); a suffix has one in front.
    whole = [i for i in p["items"] if not i["form"].lstrip("*").startswith("-") and (i["form"].startswith("*") or not i["form"].endswith("-"))]
    if len(whole) != 1 or whole[0].get("lang") not in CODES:
        return None
    return {**whole[0], "langName": whole[0]["lang"], "lang": CODES[whole[0]["lang"]]}


def name_of(st: dict[str, Any]) -> str:
    return f"{st['lang']}:{norm_form(st['form'])}"


def _same_spelling(a: str, b: str) -> bool:
    """False when two notes mark the letters differently, as Latin populus "people" and pōpulus "poplar" do."""
    def marks(f: str) -> str:
        f = unicodedata.normalize("NFC", re.sub(r"[?.,;:()]+", "", f).strip().lower())
        f = f.replace("ċ", "c").replace("ġ", "g")  # modern dots on Old English letters
        if re.search(r"[\u0370-\u03ff\u1f00-\u1fff]", f):  # Greek: vowel length is optional, accents are not
            f = re.sub("[\u0304\u0306]", "", unicodedata.normalize("NFD", f))
        return unicodedata.normalize("NFC", f)

    a, b = marks(a), marks(b)
    bare = lambda f: f == "".join(c for c in unicodedata.normalize("NFD", f) if unicodedata.category(c) != "Mn")
    return a == b or (not a.startswith("*") and (bare(a) or bare(b)))


class _Ancestry:
    """Carries a word's line further back than its own note does.

    One note stops at Latin capiō; another goes on from capiō to its Indo-European root. Old forms that are
    spelled alike can be different words, though, so a step is only borrowed from another note when it is on
    the list in family_links.json, for this very word. Every link there was read by a person against both notes.
    A borrowed step feeds the word families, never the line printed for a word.
    """

    def __init__(self, lines: dict[str, list[dict[str, Any]]], reviewed: dict[str, str]):
        self.step: dict[tuple[str, str], dict[str, Any]] = {}
        self.parents: dict[str, Counter] = defaultdict(Counter)
        for line in lines.values():
            for older, newer in zip(line, line[1:]):
                pair = (name_of(newer), name_of(older))
                self.parents[pair[0]][pair[1]] += 1
                # Keep the parent as a note that names this very link describes it.
                if pair not in self.step or (older.get("meaning") and not self.step[pair].get("meaning")):
                    self.step[pair] = older
        self.links: dict[tuple[str, str], str] = {}
        for link, heads in reviewed.items():
            child, parent = link.split(" < ")
            for h in heads.split():
                self.links[(h, child)] = parent

    def extend(self, line: list[dict[str, Any]], owner: str) -> list[dict[str, Any]]:
        out = list(line)
        seen = {name_of(s) for s in out}
        while out and len(out) < 14:
            k = name_of(out[0])
            up = self.links.get((owner, k))
            if not up or up in seen or (k, up) not in self.step:
                break
            seen.add(up)
            out.insert(0, self.step[(k, up)])
        return out


def _open_end(d: dict[str, Any]) -> bool:
    """The note itself says that the trail stops or divides here, so no other note may carry it on."""
    return bool(d.get("end")) or any(s.get("uncertain") for s in d.get("lineage") or [])


def family_lines(words: dict[str, dict[str, Any]]) -> dict[str, list[dict[str, Any]]]:
    lines: dict[str, list[dict[str, Any]]] = {}
    for wid, d in words.items():
        line = sure_line(d, words)
        core = _core_part(d, line, words)
        lines[wid] = [core, *line] if core else line
    return lines


def build_roots(words: dict[str, dict[str, Any]], rank: dict[str, float]) -> list[dict[str, Any]]:
    """Group words that share a settled ancestor. A form with two unrelated meanings makes two families."""
    buckets: dict[str, list[tuple[str, dict[str, Any], dict[str, Any] | None]]] = defaultdict(list)
    lines = family_lines(words)
    ancestry = _Ancestry(lines, FAMILY_LINKS["links"])
    for wid in words:
        owner = line_owner(wid, words)
        line = lines[wid] if _open_end(words[owner]) else ancestry.extend(lines[wid], owner)
        cands = []
        for i, st in enumerate(line):
            nf = norm_form(st["form"])
            if len(nf.lstrip("*")) < 2 or st["lang"] == "en" or nf.lstrip("*").startswith("-"):
                continue
            if owner in FAMILY_LINKS["apart"].get(f"{st['lang']}:{nf}", {}):
                continue  # spelled like the family's root, but another word
            nxt = line[i + 1] if i + 1 < len(line) else None
            cands.append((ROOT_PRIORITY.get(st["lang"], 20) + (15 if i == 0 else 0), f"{st['lang']}:{nf}", st, nxt))
        cands.sort(key=lambda c: -c[0])
        langs: set[str] = set()
        for _, rid, st, nxt in cands:
            if st["lang"] in langs:
                continue
            langs.add(st["lang"])
            buckets[rid].append((wid, st, nxt))
            if len(langs) >= 2:
                break

    roots: list[dict[str, Any]] = []
    for d in words.values():
        d["rootIds"] = []
    for rid, members in buckets.items():
        if len(members) < 3:
            continue
        # Cluster by the meaning each note gives.
        clusters: list[dict[str, Any]] = []
        blank = []
        for m in members:
            keys = _sense_keys(m[1].get("meaning") or "")
            if not keys:
                blank.append(m)
                continue
            hit = [c for c in clusters if c["keys"] & keys]
            if hit:
                c = hit[0]
                for other in hit[1:]:
                    c["keys"] |= other["keys"]; c["m"] += other["m"]
                    clusters.remove(other)
                c["keys"] |= keys; c["m"].append(m)
            else:
                clusters.append({"keys": set(keys), "m": [m]})
        clusters.sort(key=lambda c: -len(c["m"]))
        # A note that gives no meaning joins the family of its spelling, unless there are two to choose from.
        clear = len(clusters) <= 1 or len(clusters[0]["m"]) >= 4 * sum(len(c["m"]) for c in clusters[1:])
        for m in blank:
            home = next((c for c in clusters if any(_same_spelling(m[1]["form"], x[1]["form"]) for x in c["m"])), None)
            if home is None:
                clusters.append({"keys": set(), "m": [m]})
            elif clear or not home["keys"]:
                home["m"].append(m)
        clusters.sort(key=lambda c: -len(c["m"]))
        for n, c in enumerate(clusters[:3]):
            ms = c["m"]
            wids = sorted({m[0] for m in ms}, key=lambda w: (-rank.get(w, 0), w))
            if len(wids) < 3:
                continue
            cid = rid if n == 0 else f"{rid}~{n + 1}"
            glosses = Counter(_short(m[1]["meaning"], 90) for m in ms if m[1].get("meaning"))
            form = Counter(m[1]["form"] for m in ms).most_common(1)[0][0]
            lname = CODE_TO_NAME.get(ms[0][1]["lang"]) or ms[0][1]["langName"]
            tr = Counter(m[1]["translit"] for m in ms if m[1].get("translit")).most_common(1)
            branches: dict[tuple[str, str], dict[str, Any]] = {}
            loose: list[str] = []
            for w, _, nxt in ms:
                if not nxt:
                    loose.append(w)
                    continue
                b = branches.setdefault((nxt["langName"], nxt["form"]), {"w": set(), "g": Counter()})
                b["w"].add(w)
                if nxt.get("meaning"):
                    b["g"][_short(nxt["meaning"], 90)] += 1
            order = sorted(branches.items(), key=lambda kv: (-len(kv[1]["w"]), kv[0]))
            blist, used = [], set()
            for (bl, bf), b in order[:6]:
                bw = sorted(b["w"], key=lambda w: (-rank.get(w, 0), w))
                used.update(bw)
                item = {"id": f"{cid}::{len(blist)}", "form": f"{bl} {bf}", "langName": bl, "wordIds": bw[:24]}
                if b["g"]:
                    item["meaning"] = b["g"].most_common(1)[0][0]
                blist.append(item)
            rest = [w for w in wids if w not in used]
            if rest:
                blist.append({"id": f"{cid}::other", "form": f"Other {lname} derivatives" if blist else f"Direct {lname} branch", "langName": lname, "wordIds": rest[:24]})
            r = {
                "id": cid, "form": form, "lang": ms[0][1]["lang"], "langName": lname,
                "meaning": glosses.most_common(1)[0][0] if glosses else f"{lname} root",
                "wordIds": wids[:80], "totalWords": len(wids), "branches": blist,
            }
            if tr:
                r["translit"] = tr[0][0]
            roots.append(r)
            for w in wids:
                words[w]["rootIds"].append(cid)
    roots.sort(key=lambda r: (-r["totalWords"], -ROOT_PRIORITY.get(r["lang"], 0), r["form"], r["id"]))
    prio = {r["id"]: ROOT_PRIORITY.get(r["lang"], 20) for r in roots}
    for d in words.values():
        d["rootIds"].sort(key=lambda r: -prio[r])
    return roots


# --------------------------------------------------------------------------- broad origin label

_BUCKETS = [
    ("Greek", {"grc", "grk-pro", "grc-koi", "gkm", "el"}),
    ("Arabic", {"ar", "sem-pro", "x-andalusian-arabic", "x-egyptian-arabic", "x-moroccan-arabic"}),
    ("Sanskrit", {"sa", "iir-pro"}),
    ("Norse", {"non", "da", "sv", "no", "is"}),
]


def origin_bucket(line: list[dict[str, Any]]) -> str:
    langs = [s["lang"] for s in line]
    for name, codes in _BUCKETS:
        if any(c in codes for c in langs):
            return name
    if any(c == "la" or c.startswith("la-") or c == "itc-pro" for c in langs):
        return "Latin"
    if any(c in ("fro", "frm", "fr", "xno", "fro-nor") for c in langs):
        return "French"
    if any(c in ("ang", "gem-pro", "gmw-pro", "frk", "de", "nl", "dum", "gml", "nds", "goh", "gmh", "osx", "ofs", "odt", "yi", "af") for c in langs):
        return "Germanic"
    return "Other"


# --------------------------------------------------------------------------- whole lexicon

_BASE_RELATIONS = re.compile(r"clip|short|back-?formation|abbreviat|ellipsis", re.I)


def find_base(d: dict[str, Any], words: dict[str, dict[str, Any]], separated: bool) -> str | None:
    """The English word this one was built from, when there is exactly one and no doubt which word is meant."""
    if not separated or d.get("doubt") or d.get("mixed"):
        return None
    if not d.get("etymologyText") and (d.get("formOf") or ["", ""])[1] == "spelling":
        return d["formOf"][0] if d["formOf"][0] in words and words[d["formOf"][0]].get("origins", 1) == 1 else None
    cand: str | None = None
    line = d.get("lineage") or []
    p = d.get("parts")
    if not line and p and "of" not in p and p["kind"] in ("formed", "surface") and not p.get("uncertain"):
        whole = [i for i in p["items"] if not i["form"].startswith("-") and not i["form"].endswith("-")]
        if len(whole) == 1 and not whole[0].get("lang") and len(p["items"]) == 2:
            cand = whole[0]["form"].lower()
    elif len(line) == 1 and line[0]["lang"] == "en" and _BASE_RELATIONS.search(line[0].get("relation") or ""):
        cand = line[0]["form"].lower()
    if not cand or cand == d["id"] or cand not in words:
        return None
    if d["id"] in FAMILY_LINKS["notBase"] or f"{cand}(" in d.get("etymologyText", "").lower():
        return None  # "from ar(omatic)", "from un- + made": the entry spelled like the base is another word
    b = words[cand]
    if b.get("origins", 1) != 1:
        return None  # one spelling, several words: the note doesn't say which
    return cand


def derive_words(words: dict[str, dict[str, Any]], separated: bool) -> None:
    for wid, d in words.items():
        for k in ORIGIN_FIELDS + ("morphemes",):
            d.pop(k, None)
        for o in [d, *(d.get("others") or [])]:
            o["etymologyText"] = strip_tree(o.get("etymologyText") or "")
        d.update(read_origin(d.get("etymologyText") or "", wid))
        for o in d.get("others") or []:
            for k in ORIGIN_FIELDS:
                o.pop(k, None)
            o.update(read_origin(o.get("etymologyText") or "", wid))
    for wid, d in words.items():
        b = find_base(d, words, separated)
        if b:
            d["base"] = b
        since = note_date(d.get("etymologyText") or "", d["lineage"]) or sense_date(d.get("attested") or [], d["lineage"])
        if since:
            d["since"] = since
        lit = literal_of(d)
        if lit:
            d["literal"] = lit
    for d in words.values():
        d["origin"] = origin_bucket(sure_line(d, words))


def literal_of(d: dict[str, Any]) -> list[str] | None:
    """[literal meaning, the form it belongs to], only where the note says "literally"."""
    for st in reversed(d.get("lineage") or []):
        if st.get("uncertain"):
            return None
        if st.get("literal"):
            return [st["literal"], f"{st['langName']} {st.get('translit') or st['form']}"]
    return None


def doublets_in_note(note: str) -> set[str]:
    out: set[str] = set()
    for m in re.finditer(r"\b(?:[Pp]iecewise\s+)?[Dd]oublets?\s+(?:of|with)\s+([^.;]+)", re.sub(r"\([^()]*\)|“[^”]*”", " ", note or "")):
        for w in re.split(r",|\band\b|\bor\b|\s{2,}", m.group(1)):
            w = w.strip().lower()
            if WORD_RE.match(w):
                out.add(w)
    return out


def shared_step(a: dict[str, Any], b: dict[str, Any], words: dict[str, dict[str, Any]]) -> dict[str, Any] | None:
    """The most recent settled ancestor two words have in common."""
    lb = {(s["lang"], norm_form(s["form"])): s for s in sure_line(b, words)}
    for s in reversed(sure_line(a, words)):
        t = lb.get((s["lang"], norm_form(s["form"])))
        if t and _same_spelling(s["form"], t["form"]):
            ka, kb = _sense_keys(s.get("meaning") or ""), _sense_keys(t.get("meaning") or "")
            if ka and kb and not ka & kb:
                continue
            return s if s.get("meaning") else t
    return None


__all__: Iterable[str] = ["derive_words", "build_roots", "note_cognates", "note_date", "read_origin", "word_parts", "FAMILIES", "_HEDGE"]
