"""Data spike (brief milestone 1): build 20 root families from live Wiktionary.

    python3 pipeline/wiktionary_spike.py            # fetch (cached), build, report

How a family is found, for each root:

1. Read the Latin / Ancient Greek lemma page (e.g. `loquor`) and collect the
   lemma plus the Latin terms it lists as derived or related (ēloquor,
   colloquium, locūtiō ...) and any English descendants.
2. List the pages that link to each of those terms, keep the ones in
   Category:English lemmas.
3. Keep a candidate only if its English *etymology* section names one of
   those terms in a Latin/Greek template. This drops pages that link the
   lemma only from translations, other languages or "related terms".

Each kept word is converted to the app's `WordEntry` (src/core/model.ts):
definitions, usage examples, IPA and etymology chain from Wiktionary; word
parts from Wiktionary's English affix templates when present, otherwise
split by rule (root spellings + prefix/suffix tables in this file).

Network: one request at a time, at least 1 s apart, `maxlag=5`, a
descriptive User-Agent, and every response cached in `pipeline/raw/` so
reruns cost nothing. Wiktionary text is CC BY-SA 4.0; every value records
its source page and revision.
"""
from __future__ import annotations

import hashlib
import json
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter
from datetime import date
from pathlib import Path

try:
    from wordfreq import zipf_frequency
except ImportError:  # optional: frequency ordering only
    zipf_frequency = None

HERE = Path(__file__).resolve().parent
CACHE = HERE / "raw" / "wiktionary-cache"
OUT = HERE.parent / "data" / "wiktionary-spike"
API = "https://en.wiktionary.org/w/api.php"
UA = "EtymonDataSpike/0.1 (https://github.com/updownupdown/etymon; one-off research script)"
TODAY = date.today().isoformat()

# --------------------------------------------------------------------------
# The 20 test roots. `check` is a hand list of well-known family members,
# used only to measure recall; it is never written to the bundle.
# --------------------------------------------------------------------------
ROOTS = [
    dict(id="loqu", forms=["loqu", "locut", "locu"], meaning="speak", origin="latin", lemmas=[("la", "loquor")],
         check="eloquent loquacious colloquial soliloquy interlocutor circumlocution elocution ventriloquist obloquy locution grandiloquent colloquium"),
    dict(id="dict", forms=["dict", "dic"], meaning="say", origin="latin", lemmas=[("la", "dico")],
         check="dictate diction dictionary predict contradict verdict edict benediction malediction indict addict jurisdiction valediction"),
    dict(id="duc", forms=["duct", "duc"], meaning="lead", origin="latin", lemmas=[("la", "duco")],
         check="conduct deduce induce produce reduce introduce educate abduct aqueduct seduce duct ductile"),
    dict(id="port", forms=["port"], meaning="carry", origin="latin", lemmas=[("la", "porto")],
         check="import export transport portable report support deport porter rapport comport"),
    dict(id="scrib", forms=["scrib", "script", "scrip"], meaning="write", origin="latin", lemmas=[("la", "scribo")],
         check="describe prescribe subscribe inscribe scribe script manuscript scripture transcribe postscript ascribe circumscribe"),
    dict(id="spec", forms=["spect", "spec", "spic"], meaning="look", origin="latin", lemmas=[("la", "specio"), ("la", "specto")],
         check="inspect spectator spectacle respect suspect prospect aspect perspective specimen spectrum conspicuous introspection"),
    dict(id="mitt", forms=["mitt", "miss", "mit", "mis"], meaning="send", origin="latin", lemmas=[("la", "mitto")],
         check="transmit submit emit admit permit commit omit mission missile dismiss remit intermittent missive promise"),
    dict(id="ject", forms=["ject"], meaning="throw", origin="latin", lemmas=[("la", "iacio")],
         check="reject project inject object subject eject interject trajectory conjecture abject dejected adjective"),
    dict(id="vert", forms=["vert", "vers"], meaning="turn", origin="latin", lemmas=[("la", "verto")],
         check="convert divert revert invert vertigo versatile version adverse reverse controversy introvert inadvertent anniversary universe"),
    dict(id="cred", forms=["cred"], meaning="believe", origin="latin", lemmas=[("la", "credo")],
         check="credible credit incredulous credentials credulous credence incredible creed"),
    dict(id="voc", forms=["voc", "vok", "vox"], meaning="call, voice", origin="latin", lemmas=[("la", "voco"), ("la", "vox")],
         check="vocal vocation advocate evoke invoke provoke revoke equivocal vocabulary vociferous convoke"),
    dict(id="rupt", forms=["rupt"], meaning="break", origin="latin", lemmas=[("la", "rumpo")],
         check="rupture abrupt disrupt erupt interrupt corrupt bankrupt irruption"),
    dict(id="struct", forms=["struct", "stru"], meaning="build", origin="latin", lemmas=[("la", "struo")],
         check="structure construct instruct destroy obstruct instrument construe infrastructure destruction"),
    dict(id="tract", forms=["tract", "trac"], meaning="pull, draw", origin="latin", lemmas=[("la", "traho")],
         check="tractor attract contract distract extract subtract abstract retract protract traction tractable"),
    dict(id="ven", forms=["vent", "ven"], meaning="come", origin="latin", lemmas=[("la", "venio")],
         check="convene convention event prevent intervene invent venue advent adventure revenue avenue circumvent souvenir covenant"),
    dict(id="graph", forms=["graph", "gram"], meaning="write", origin="greek", lemmas=[("grc", "γράφω")], en_affixes=["-graph", "-graphy", "grapho-", "-gram", "-grapher", "-graphic"],
         check="graph photograph biography autograph paragraph geography calligraphy graphic telegraph choreography"),
    dict(id="phon", forms=["phon"], meaning="sound, voice", origin="greek", lemmas=[("grc", "φωνή")], en_affixes=["-phone", "-phony", "phono-", "-phonic", "-phonous"],
         check="telephone symphony phonetic microphone cacophony euphony homophone saxophone phoneme"),
    dict(id="path", forms=["path"], meaning="feeling, suffering", origin="greek", lemmas=[("grc", "πάθος")], en_affixes=["-pathy", "-path", "patho-", "-pathic"],
         check="sympathy empathy apathy pathetic pathology telepathy antipathy psychopath homeopathy"),
    dict(id="chron", forms=["chron"], meaning="time", origin="greek", lemmas=[("grc", "χρόνος")], en_affixes=["chrono-", "-chronous", "-chronic", "-chrony", "-chronism"],
         check="chronic chronicle chronology synchronize anachronism chronometer synchronous"),
    dict(id="psych", forms=["psych"], meaning="mind, soul", origin="greek", lemmas=[("grc", "ψυχή")], en_affixes=["psycho-", "psych-"],
         check="psychology psychic psyche psychiatry psychopath psychedelic psychosis"),
]

LANG = {
    "la": "Latin", "la-lat": "Late Latin", "la-med": "Medieval Latin", "la-new": "New Latin",
    "la-ecc": "Ecclesiastical Latin", "LL.": "Late Latin", "ML.": "Medieval Latin", "NL.": "New Latin",
    "la-vul": "Vulgar Latin", "VL.": "Vulgar Latin", "la-cla": "Classical Latin",
    "grc": "Ancient Greek", "grc-koi": "Koine Greek", "el": "Greek",
    "fro": "Old French", "frm": "Middle French", "fr": "French", "xno": "Anglo-Norman", "frc": "French",
    "enm": "Middle English", "ang": "Old English", "it": "Italian", "es": "Spanish",
    "de": "German", "nl": "Dutch", "itc-pro": "Proto-Italic", "ine-pro": "Proto-Indo-European",
    "gem-pro": "Proto-Germanic", "grk-pro": "Proto-Hellenic", "ro": "Romanian", "pt": "Portuguese",
    "en": "English",
}
SOURCE_LANGS = {"la", "la-lat", "la-med", "la-new", "la-ecc", "LL.", "ML.", "NL.", "la-vul", "VL.",
                "la-cla", "grc", "grc-koi"}

# Rule tables for splitting words into parts when Wiktionary has no English
# affix template. Glosses here are written for the app (source "etymon").
PREFIXES = {
    "ab": "away", "abs": "away", "a": "to, away", "ad": "to", "ac": "to", "af": "to", "ag": "to", "al": "to",
    "an": "not, without", "ap": "to", "ar": "to", "as": "to", "at": "to", "ante": "before", "anti": "against",
    "ana": "back, again", "auto": "self", "bene": "well", "bi": "two", "circum": "around", "com": "together",
    "con": "together", "col": "together", "cor": "together", "co": "together", "contra": "against",
    "contro": "against", "de": "down, away", "dis": "apart", "di": "apart", "dif": "apart", "e": "out",
    "ex": "out", "ef": "out", "em": "in", "en": "in", "eu": "good, well", "in": "in, into; not", "im": "in; not",
    "il": "in; not", "ir": "in; not", "inter": "between", "intro": "inward", "intra": "within",
    "male": "badly", "mal": "badly", "ob": "against", "oc": "against", "of": "against", "op": "against",
    "para": "beside", "per": "through", "post": "after", "pre": "before", "pro": "forward", "re": "back, again",
    "se": "apart", "sub": "under", "suc": "under", "suf": "under", "sup": "under", "sus": "under",
    "super": "above", "sur": "over", "syn": "together", "sym": "together", "syl": "together",
    "tele": "far", "trans": "across", "tra": "across", "uni": "one", "ana": "back", "a": "without",
    "un": "not", "dia": "through", "epi": "upon", "hyper": "over", "hypo": "under", "micro": "small",
    "macro": "large", "mono": "one", "poly": "many", "homo": "same", "caco": "bad", "sym": "together",
}
COMBINING = {  # Greek/Latin combining forms that act as a second root
    "photo": "light", "bio": "life", "geo": "earth", "calli": "beautiful", "choreo": "dance",
    "auto": "self", "tele": "far", "psycho": "mind", "homeo": "similar", "phono": "sound",
    "ventri": "belly", "soli": "alone", "grandi": "grand", "magni": "great", "juris": "law",
    "vale": "farewell", "aque": "water", "aqua": "water", "ana": "back", "saxo": "Sax (inventor)",
    "veri": "truth", "uni": "one", "anni": "year", "porta": "carry", "manu": "hand", "infra": "below",
    "syn": "together", "sym": "together",
}
SUFFIXES = {
    "ion": "act of", "ation": "act of", "ition": "act of", "ive": "tending to", "or": "one who",
    "er": "one who", "ent": "-ing", "ant": "-ing", "ence": "state of", "ance": "state of",
    "ency": "state of", "ible": "able to be", "able": "able to be", "ure": "act or result of",
    "ate": "make; having", "ous": "full of", "acious": "inclined to", "al": "relating to",
    "ial": "relating to", "ic": "relating to", "ical": "relating to", "y": "state, act of",
    "ist": "one who", "ism": "practice of", "ity": "quality of", "ment": "result of",
    "ory": "relating to; place for", "ary": "relating to; place for", "ile": "able to",
    "ize": "to make", "ise": "to make", "ology": "study of", "logy": "study of", "ly": "in a manner",
    "ness": "state of", "ulous": "inclined to", "um": "thing", "us": "", "a": "", "ee": "one who receives",
    "ice": "act of", "ism": "practice of", "ia": "condition", "ics": "study of", "ous": "full of",
    "id": "having", "o": "", "ual": "relating to", "ivity": "quality of", "ential": "relating to",
    "iatry": "healing", "osis": "condition", "edelic": "showing", "ometer": "measure",
    "ology": "study of", "ograph": "", "ate": "make; having", "ery": "", "enary": "", "ence": "state of",
}


# --------------------------------------------------------------------------
# HTTP with cache and politeness
# --------------------------------------------------------------------------
_last = [0.0]
stats = Counter()


def api(**params):
    params = {"format": "json", "formatversion": "2", "maxlag": "5", **params}
    key = hashlib.sha1(json.dumps(params, sort_keys=True, ensure_ascii=False).encode()).hexdigest()
    path = CACHE / f"{key}.json"
    if path.exists():
        stats["cache hits"] += 1
        return json.loads(path.read_text())
    url = API + "?" + urllib.parse.urlencode(params)
    for attempt in range(6):
        wait = 1.0 - (time.time() - _last[0])
        if wait > 0:
            time.sleep(wait)
        _last[0] = time.time()
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Encoding": "identity"})
            with urllib.request.urlopen(req, timeout=60) as res:
                data = json.load(res)
        except urllib.error.HTTPError as e:
            if e.code in (429, 503):
                time.sleep(int(e.headers.get("Retry-After") or 5 * (attempt + 1)))
                continue
            raise
        except urllib.error.URLError:
            time.sleep(5 * (attempt + 1))
            continue
        if data.get("error", {}).get("code") == "maxlag":
            time.sleep(5 * (attempt + 1))
            continue
        stats["requests"] += 1
        CACHE.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(data, ensure_ascii=False))
        return data
    raise RuntimeError(f"gave up on {url}")


def api_all(list_key, **params):
    """Follow `continue` for a list query."""
    out, cont = [], {}
    while True:
        data = api(**params, **cont)
        out.extend(data.get("query", {}).get(list_key, []))
        if "continue" not in data or len(out) > 5000:
            return out
        cont = {k: v for k, v in data["continue"].items()}


def pages_wikitext(titles):
    """title -> (wikitext, revid, timestamp), 50 titles a request."""
    out = {}
    titles = sorted(set(titles))
    for i in range(0, len(titles), 50):
        data = api(action="query", prop="revisions", rvprop="content|ids|timestamp", rvslots="main",
                   titles="|".join(titles[i:i + 50]))
        for p in data["query"]["pages"]:
            if "revisions" in p:
                r = p["revisions"][0]
                out[p["title"]] = (r["slots"]["main"]["content"], r["revid"], r["timestamp"][:10])
    return out


def english_lemmas(titles):
    keep = set()
    titles = sorted(set(titles))
    for i in range(0, len(titles), 50):
        data = api(action="query", prop="categories", clcategories="Category:English lemmas", cllimit="max",
                   titles="|".join(titles[i:i + 50]))
        for p in data["query"]["pages"]:
            if p.get("categories"):
                keep.add(p["title"])
    return keep


# --------------------------------------------------------------------------
# Wikitext helpers
# --------------------------------------------------------------------------
def entry_name(lang, term):
    """Page title Wiktionary uses for a term: Latin drops macrons/breves."""
    term = term.strip()
    if lang.startswith("la") or lang in ("LL.", "ML.", "NL.", "VL."):
        d = unicodedata.normalize("NFD", term)
        term = unicodedata.normalize("NFC", d.replace("̄", "").replace("̆", ""))
    return term


def norm(lang, term):
    t = entry_name(lang, term)
    if lang.startswith("grc"):
        t = "".join(c for c in unicodedata.normalize("NFD", t) if not unicodedata.combining(c))
    return t.lower().strip("*-")


def lang_section(text, name):
    m = re.search(rf"^=={re.escape(name)}==\s*$", text, re.M)
    if not m:
        return ""
    rest = text[m.end():]
    n = re.search(r"^==[^=].*==\s*$", rest, re.M)
    return rest[: n.start()] if n else rest


def subsections(text):
    """[(level, title, body)] for === and deeper headers."""
    parts = re.split(r"^(={3,6})\s*([^=]+?)\s*\1\s*$", text, flags=re.M)
    out = []
    for i in range(1, len(parts) - 2, 3):
        out.append((len(parts[i]), parts[i + 1], parts[i + 2]))
    return out


def templates(text):
    """Top-level {{...}} templates in order, as (name, positional, named, start)."""
    out, i, n = [], 0, len(text)
    while i < n - 1:
        if text.startswith("{{", i):
            depth, j = 0, i
            while j < n - 1:
                if text.startswith("{{", j):
                    depth += 1
                    j += 2
                elif text.startswith("}}", j):
                    depth -= 1
                    j += 2
                    if depth == 0:
                        break
                else:
                    j += 1
            body = text[i + 2: j - 2]
            out.append((*split_template(body), i))
            i = j
        else:
            i += 1
    return out


def split_template(body):
    parts, depth, cur, k = [], 0, "", 0
    while k < len(body):
        two = body[k:k + 2]
        if two in ("{{", "[["):
            depth += 1
            cur += two
            k += 2
            continue
        if two in ("}}", "]]"):
            depth -= 1
            cur += two
            k += 2
            continue
        if body[k] == "|" and depth == 0:
            parts.append(cur)
            cur = ""
        else:
            cur += body[k]
        k += 1
    parts.append(cur)
    name = parts[0].strip()
    pos, named = [], {}
    for p in parts[1:]:
        m = re.match(r"^\s*([a-z0-9_-]+)\s*=(.*)$", p, re.S)
        if m:
            named[m.group(1)] = m.group(2).strip()
        else:
            pos.append(p.strip())
    return name, pos, named


INLINE_MOD = re.compile(r"<(\w+):([^<>]*)>")


def strip_inline(term):
    """'e<t:out>' -> ('e', {'t': 'out'})"""
    mods = dict(INLINE_MOD.findall(term))
    return INLINE_MOD.sub("", term).strip(), mods


SIMPLE_KEEP = {"l", "m", "l-self", "w", "vern", "taxlink", "ngd", "non-gloss definition", "n-g",
               "non-gloss", "nowrap", "1", "smallcaps", "lang", "mention", "link", "ll"}


def clean(text):
    """Wikitext definition/example -> plain text. Returns (text, dirty?)."""
    dirty = False

    def repl(m):
        nonlocal dirty
        name, pos, named = split_template(m.group(1))
        if name in ("lb", "lbl", "label", "tlb", "sense", "s", "qualifier", "q", "qual", "i", "gloss", "gl"):
            args = pos[1:] if name in ("lb", "lbl", "label", "tlb") else pos
            args = [a for a in args if a and a != "_"]
            return f"({', '.join(args)})" if args else ""
        if name in ("l", "m", "mention", "link", "ll", "l-self", "lang"):
            return named.get("alt") or (pos[2] if len(pos) > 2 and pos[2] else (pos[1] if len(pos) > 1 else ""))
        if name in ("w", "vern", "taxlink", "ngd", "non-gloss definition", "n-g", "non-gloss", "nowrap",
                    "smallcaps"):
            return (pos[1] if name == "w" and len(pos) > 1 and pos[1] else (pos[0] if pos else ""))
        if name in ("ux", "uxi", "usex"):
            return pos[1] if len(pos) > 1 else ""
        if name in ("defdate", "def-date", "senseid", "anchor", "rfex", "rfdef", "rfquote", "rfclarify",
                    "attention", "tcl", "t-check"):
            return ""
        dirty = True
        return ""

    prev = None
    while prev != text:
        prev = text
        text = re.sub(r"\{\{((?:[^{}]|\{[^{])*?)\}\}", repl, text)
    text = re.sub(r"<ref[^>]*/>|<ref[^>]*>.*?</ref>", "", text, flags=re.S)
    text = re.sub(r"<[^>]+>", "", text)
    text = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", r"\1", text)
    text = re.sub(r"\[https?://\S+ ([^\]]*)\]", r"\1", text)
    text = text.replace("'''", "").replace("''", "")
    text = re.sub(r"\s+", " ", text).strip(" ;:,")
    text = re.sub(r"\(\s*\)", "", text).strip()
    return text, dirty


FORM_OF = re.compile(r"\{\{\s*(plural of|inflection of|infl of|past participle of|present participle of|"
                     r"alternative form of|alt form|obsolete form of|alternative spelling of|misspelling of|"
                     r"archaic form of|en-third-person singular of|en-past of|en-ing form of|"
                     r"en-simple past of|third-person singular of|abbreviation of|form of)", re.I)
POS_HEADERS = {"Noun", "Verb", "Adjective", "Adverb", "Proper noun", "Interjection", "Preposition",
               "Prefix", "Suffix", "Combining form", "Phrase", "Prepositional phrase", "Pronoun"}


# --------------------------------------------------------------------------
# Stage 1: family terms from the source-language lemma pages
# --------------------------------------------------------------------------
def family_terms(root):
    terms = set()  # (lang, title)
    english = set()
    for lang, lemma in root["lemmas"]:
        terms.add((lang, lemma))
        page = pages_wikitext([lemma]).get(lemma)
        if not page:
            continue
        sec = lang_section(page[0], LANG[lang])
        for _, title, body in subsections(sec):
            t = title.lower()
            if t.startswith(("derived terms", "related terms", "descendants")):
                for name, pos, named, _ in templates(body):
                    if name in ("desc", "desctree", "l", "m", "bor", "lbor", "der") and pos:
                        lg = pos[0]
                        term = pos[1] if len(pos) > 1 else ""
                        if name in ("bor", "lbor", "der") and len(pos) > 2:
                            lg, term = pos[1], pos[2]
                        term, _m = strip_inline(term)
                        if not term:
                            continue
                        if lg == "en":
                            english.add(term)
                        elif lg == lang and t.startswith(FAMILY_FROM):
                            terms.add((lang, entry_name(lang, term)))
                    elif re.match(r"^(col\d?|der\d|rel\d|col-auto|der-top\d?)$", name) and pos:
                        lg = pos[0]
                        for term in pos[1:]:
                            term, _m = strip_inline(term)
                            term = re.sub(r"\[\[|\]\]", "", term)
                            if term and lg == lang and t.startswith(FAMILY_FROM):
                                terms.add((lang, entry_name(lang, term)))
                            elif term and lg == "en":
                                english.add(term)
    return terms, english


# --------------------------------------------------------------------------
# Stage 2/3: candidates and verification
# --------------------------------------------------------------------------
def existing(titles):
    found = set()
    titles = sorted(set(titles))
    for i in range(0, len(titles), 50):
        data = api(action="query", titles="|".join(titles[i:i + 50]))
        found |= {p["title"] for p in data["query"]["pages"] if not p.get("missing")}
    return found


def candidates(terms, english, en_affixes=()):
    linkers = set(english)
    extra = set()
    for lang, t in terms:
        if lang == "la" and t.endswith("o"):
            extra |= {t[:-1] + e for e in ("are", "ere", "ire")}
        elif lang == "la" and t.endswith("or"):
            extra |= {t[:-2] + e for e in ("ari", "i", "iri")}
    terms = set(terms) | {("la", t) for t in existing(extra)} | {("en", a) for a in en_affixes}
    for lang, title in sorted(terms):
        for bl in api_all("backlinks", action="query", list="backlinks", bltitle=title, blnamespace=0,
                          bllimit="max"):
            linkers.add(bl["title"])
    return english_lemmas(linkers)


def etymology_blocks(eng):
    """Split the English section into [(etymology_text, body_until_next_etymology)]."""
    subs = subsections(eng)
    blocks, cur = [], None
    for level, title, body in subs:
        if title.startswith("Etymology"):
            cur = [body, []]
            blocks.append(cur)
        elif cur is None:
            cur = ["", []]
            blocks.append(cur)
            cur[1].append((level, title, body))
        else:
            cur[1].append((level, title, body))
    return blocks


ETY_TEMPLATES = {"der", "inh", "bor", "lbor", "learned borrowing", "slbor", "obor", "uder", "ubor",
                 "uder", "derived", "inherited", "borrowed", "m", "mention", "l", "cal", "calque",
                 "sl", "semantic loan", "psm", "translit"}
ETY_EN_FIRST = {"der", "inh", "bor", "lbor", "learned borrowing", "slbor", "obor", "uder", "ubor",
                "derived", "inherited", "borrowed", "cal", "calque", "sl", "psm"}


def ety_terms(ety):
    """All (lang, term, gloss, template, offset) in an etymology text."""
    out = []
    for name, pos, named, start in templates(ety):
        if name == "etymon" and pos:
            for item in pos[1:]:
                if ":" in item and not item.startswith(":"):
                    lang, term = item.split(":", 1)
                    term, mods = strip_inline(term)
                    out.append((lang, term, mods.get("t", ""), name, start))
            continue
        if name in ("af", "affix", "prefix", "suffix", "confix", "compound", "surf") and len(pos) >= 2:
            for item in pos[1:]:
                term, mods = strip_inline(item)
                out.append((pos[0], term, mods.get("t", ""), "affix", start))
            continue
        if name in ETY_EN_FIRST and len(pos) >= 3:
            lang, term, rest = pos[1], pos[2], pos[3:]
        elif name in ("m", "mention", "l") and len(pos) >= 2:
            lang, term, rest = pos[0], pos[1], pos[2:]
        else:
            continue
        term, mods = strip_inline(term)
        gloss = named.get("t") or named.get("gloss") or mods.get("t") or (rest[1] if len(rest) > 1 else "")
        out.append((lang, term, gloss, name, start))
    return out


LATIN_ENDINGS = ("ere", "are", "ire", "ari", "eri", "iri", "or", "o", "i")


def latin_stem(t):
    for e in LATIN_ENDINGS:
        if t.endswith(e) and len(t) - len(e) >= 3:
            return t[: -len(e)]
    return t


# A stem-only match (term not itself a family term) needs a stem this long, or
# the term must be the stem plus a plain verb ending (dīcere, ductum). Stops
# look-alikes such as lēgālis matching legō's stem "leg". build.py raises it.
MIN_STEM = 3
VERB_FORMS = ("o", "or", "ere", "are", "ire", "i", "ari", "eri", "iri", "um", "us", "io")
# Lemma-page sections whose Latin terms join the family. "Related terms" lists
# look-alikes too (mūtuus under mittō); build.py keeps only "derived".
FAMILY_FROM = ("derived", "related")


def verify(eng, family, en_affixes=()):
    """Return (etymology block, matched term) whose etymology names a family term."""
    fam = {(l[:3] if l.startswith("grc") else "la", norm(l, t)) for l, t in family if l != "en"}
    stems = {latin_stem(t) for l, t in fam if l == "la"}
    affixes = {a.lower() for a in en_affixes}
    for ety, body in etymology_blocks(eng):
        # Ignore cognate/doublet/compare tails.
        head = re.split(r"(?i)\b(cognate|doublet|compare|cf\.|see also)\b|\{\{(cog|doublet|noncog|cf)\|", ety)[0]
        for lang, term, gloss, name, _ in ety_terms(head):
            if lang == "en" and name == "affix" and term.lower() in affixes:
                return ety, body, term
            st = latin_stem(norm(lang, term))
            if lang in SOURCE_LANGS and not lang.startswith("grc") and len(st) >= 3 and st in stems \
                    and (len(st) >= MIN_STEM or norm(lang, term) in {st + e for e in VERB_FORMS}):
                return ety, body, term
            if lang in SOURCE_LANGS:
                key = ("grc" if lang.startswith("grc") else "la", norm(lang, term))
                if key in fam:
                    return ety, body, term
    return None


# --------------------------------------------------------------------------
# Conversion to WordEntry
# --------------------------------------------------------------------------
def chain(ety):
    """Etymology chain, oldest first, ending in English."""
    head = re.split(r"(?i)\b(cognate|doublet|compare|cf\.|see also|equivalent to|by surface analysis)\b|"
                    r"\{\{(cog|doublet|noncog|cf|surf)\|", ety)[0]
    steps, seen = [], set()
    for lang, term, gloss, name, start in ety_terms(head):
        # Stop at the first "+" compound: that's the parts, not the chain.
        between = head[start - 4:start]
        if "+" in between:
            break
        if lang == "en" or lang.endswith("-pro") or lang not in LANG or name == "affix":
            continue
        term = term.split(",")[0].strip()
        if not term or term.startswith("-") or term.endswith("-"):
            continue
        if any(s["language"] == LANG[lang] for s in steps):  # one form per language
            continue
        key = (lang, term)
        if key in seen:
            continue
        seen.add(key)
        g, _ = clean(gloss) if gloss else ("", False)
        step = {"language": LANG[lang], "form": term}
        if g:
            step["gloss"] = g
        steps.append(step)
    return list(reversed(steps))


def plus_components(ety):
    """Latin/Greek components joined by '+', e.g. [('e','out'), ('loquor','to speak')]."""
    ts = ety_terms(ety)
    groups, cur = [], []
    for i, (lang, term, gloss, name, start) in enumerate(ts):
        if cur and "+" in ety[prev_end:start]:
            cur.append((lang, term, gloss))
        else:
            if len(cur) > 1:
                groups.append(cur)
            cur = [(lang, term, gloss)]
        prev_end = ety.find("}}", start) + 2
    if len(cur) > 1:
        groups.append(cur)
    return groups


def english_affix(ety, word):
    """Parts from {{affix|en|...}} / prefix / suffix / confix / compound."""
    for name, pos, named, _ in templates(ety):
        if name not in ("af", "affix", "prefix", "pre", "suffix", "suf", "confix", "con", "compound", "com") \
                or not pos or pos[0] != "en":
            continue
        items = pos[1:]
        if name in ("prefix", "pre"):
            items = [items[0].rstrip("-") + "-"] + items[1:] if items else items
        elif name in ("suffix", "suf") and len(items) >= 2:
            items = [items[0], "-" + items[1].lstrip("-")] + items[2:]
        elif name in ("confix", "con") and len(items) >= 2:
            items = [items[0].rstrip("-") + "-"] + items[1:-1] + ["-" + items[-1].lstrip("-")]
        parts = []
        for k, raw in enumerate(items, 1):
            term, mods = strip_inline(raw)
            if not term:
                continue
            gloss = named.get(f"t{k}") or named.get(f"gloss{k}") or mods.get("t") or ""
            gloss, _ = clean(gloss)
            kind = "prefix" if term.endswith("-") else "suffix" if term.startswith("-") else "root"
            parts.append({"text": term.strip("-"), "kind": kind, "gloss": gloss})
        if len(parts) >= 2:
            return parts
    return None


def rule_split(word, root, comps):
    """prefix* + root form + suffix*, using the root's spellings."""
    w = word.lower()
    best = None
    for f in sorted(root["forms"], key=len, reverse=True):
        i = w.find(f)
        if i >= 0:
            best = (i, f)
            break
    if not best:
        return None
    i, f = best
    pre, post = w[:i], w[i + len(f):]
    comp_gloss = {}
    for group in comps:
        for lang, term, gloss in group:
            comp_gloss[norm(lang, term)] = clean(gloss)[0] if gloss else ""
    parts, ok = [], True
    # prefixes, greedy longest first
    while pre:
        for p in sorted(set(PREFIXES) | set(COMBINING), key=len, reverse=True):
            if pre.startswith(p) and (len(pre) == len(p) or pre[len(p):] in PREFIXES or
                                      any(pre[len(p):].startswith(q) for q in PREFIXES)):
                gl = comp_gloss.get(p) or comp_gloss.get(p + "-") or PREFIXES.get(p) or COMBINING.get(p)
                parts.append({"text": p, "kind": "root" if p in COMBINING and p not in PREFIXES else "prefix",
                              "gloss": gl})
                pre = pre[len(p):]
                break
        else:
            parts.append({"text": pre, "kind": "other", "gloss": ""})
            ok = False
            pre = ""
    # root (absorb a lone silent e or linking vowel)
    if post in ("e", "es"):
        f, post = f + post, ""
    parts.append({"text": f, "kind": "root", "gloss": root["meaning"], "rootId": root["id"]})
    sufs = []
    while post:
        for s in sorted(SUFFIXES, key=len, reverse=True):
            if post.endswith(s):
                sufs.insert(0, {"text": s, "kind": "suffix", "gloss": SUFFIXES[s]})
                post = post[: -len(s)]
                break
        else:
            sufs.insert(0, {"text": post, "kind": "other", "gloss": ""})
            ok = False
            post = ""
    return parts + sufs, ok


def senses(body, src):
    out, dirty_any = [], False
    for level, title, text in body:
        if title not in POS_HEADERS:
            continue
        for line_block in re.split(r"\n(?=# )", "\n" + text):
            lines = line_block.strip().split("\n")
            if not lines or not lines[0].startswith("# "):
                continue
            raw = lines[0][2:]
            if FORM_OF.search(raw):
                continue
            d, dirty = clean(raw)
            dirty_any |= dirty
            if not d or len(d) < 3:
                continue
            exs = []
            for ln in lines[1:]:
                m = re.match(r"^#:\s*\{\{(ux|uxi|usex)\|en\|(.+)\}\}\s*$", ln)
                if m and len(exs) < 2:
                    e, _ = clean("{{ux|en|" + m.group(2) + "}}")
                    if e:
                        exs.append({"value": e, "from": src})
            out.append({"partOfSpeech": title.lower(), "definition": {"value": d, "from": src}, "examples": exs})
            if len(out) >= 4:
                return out, dirty_any
    return out, dirty_any


def ipa(eng):
    for name, pos, named, _ in templates(eng):
        if name == "IPA" and len(pos) > 1 and pos[0] == "en":
            return pos[1]
    return None


def build_word(title, page, root, ety, body, eng):
    text, revid, ts = page
    src = {"source": "wiktionary", "url": f"https://en.wiktionary.org/wiki/{urllib.parse.quote(title)}#English",
           "retrieved": f"rev {revid} ({ts}), fetched {TODAY}"}
    ss, dirty = senses(body, src)
    entry = {"id": title, "senses": ss, "review": "unreviewed"}
    pr = ipa(eng)
    if pr:
        entry["ipa"] = {"value": pr, "from": src}
    steps = chain(ety)
    if steps:
        entry["etymology"] = {"value": steps + [{"language": "English", "form": title}], "from": src}
    meta = {"dirty_definition": dirty, "parts_source": None, "parts_clean": False}
    parts = english_affix(ety, title)
    if parts:
        for p in parts:
            if any(p["text"].lower() == f for f in root["forms"]) or (
                    p["kind"] == "root" and any(f in p["text"].lower() for f in root["forms"])):
                p["rootId"] = root["id"]
        entry["parts"] = {"value": parts, "from": src}
        meta["parts_source"] = "wiktionary affix template"
        meta["parts_clean"] = "".join(p["text"] for p in parts).lower() == title.lower()
    else:
        res = rule_split(title, root, plus_components(ety))
        if res:
            parts, ok = res
            entry["parts"] = {"value": parts, "from": {"source": "etymon", "retrieved": f"rule split {TODAY}"}}
            meta["parts_source"] = "rule"
            meta["parts_clean"] = ok
    if zipf_frequency:
        z = zipf_frequency(title, "en")
        if z > 0:
            entry["zipf"] = round(z, 2)
    return entry, meta


# --------------------------------------------------------------------------
def main():
    words, roots, report = {}, [], []
    for root in ROOTS:
        t0 = stats["requests"]
        terms, english = family_terms(root)
        cands = candidates(terms, english, root.get("en_affixes", ()))
        cands = {c for c in cands if re.fullmatch(r"[a-z]+", c)}
        pages = pages_wikitext(cands)
        fam, rejected, metas = [], [], {}
        for title in sorted(cands):
            page = pages.get(title)
            if not page:
                continue
            eng = lang_section(page[0], "English")
            v = verify(eng, terms, root.get("en_affixes", ()))
            if not v:
                rejected.append(title)
                continue
            ety, body, matched = v
            entry, meta = build_word(title, page, root, ety, body, eng)
            if not entry["senses"]:
                rejected.append(title + " (no definition)")
                continue
            meta["matched"] = matched
            metas[title] = meta
            fam.append(entry)
            if title in words:  # in two families: keep the first entry, note the root
                continue
            words[title] = entry
        transparent = lambda e: any(f in e["id"] for f in root["forms"])
        fam.sort(key=lambda e: (not transparent(e), -(e.get("zipf") or 0)))
        family_ids = [e["id"] for e in fam]
        common = [e for e in fam if (e.get("zipf") or 0) >= 3.0 and transparent(e)]
        check = root["check"].split()
        found = [w for w in check if w in family_ids]
        roots.append({
            "id": root["id"], "forms": root["forms"], "meaning": root["meaning"], "origin": root["origin"],
            "kind": "root",
            "note": {"value": "from " + ", ".join(t for _, t in root["lemmas"]),
                     "from": {"source": "wiktionary",
                              "url": f"https://en.wiktionary.org/wiki/{urllib.parse.quote(root['lemmas'][0][1])}"}},
            "family": family_ids, "completeAt": max(1, min(8, len(common))), "review": "unreviewed",
        })
        report.append({
            "root": root["id"], "lemma_terms": len(terms), "candidates": len(cands), "kept": len(fam),
            "rejected": rejected, "common_kept": len(common),
            "check_found": found, "check_missed": [w for w in check if w not in family_ids],
            "with_ipa": sum("ipa" in e for e in fam),
            "with_etymology_chain": sum("etymology" in e for e in fam),
            "with_examples": sum(any(s["examples"] for s in e["senses"]) for e in fam),
            "parts_template": sum(metas[e["id"]]["parts_source"] == "wiktionary affix template" for e in fam),
            "parts_rule": sum(metas[e["id"]]["parts_source"] == "rule" for e in fam),
            "parts_clean": sum(bool(metas[e["id"]]["parts_clean"]) for e in fam),
            "dirty_definitions": sum(metas[e["id"]]["dirty_definition"] for e in fam),
            "opaque": [e["id"] for e in fam if not transparent(e)],
            "top": family_ids[:15], "requests": stats["requests"] - t0,
        })
        print(f"{root['id']:7} terms={len(terms):3} cands={len(cands):4} kept={len(fam):4} "
              f"recall={len(found)}/{len(check)} reqs={stats['requests'] - t0}", flush=True)

    bundle = {"version": 1, "generated": TODAY, "roots": roots, "words": sorted(words.values(), key=lambda w: w["id"])}
    errors = validate(bundle)
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "bundle.json").write_text(json.dumps(bundle, ensure_ascii=False, indent=1))
    (OUT / "report.json").write_text(json.dumps({"stats": stats, "roots": report, "validation_errors": errors},
                                                ensure_ascii=False, indent=1))
    print(f"words={len(bundle['words'])} requests={stats['requests']} cache={stats['cache hits']} "
          f"validation_errors={len(errors)}")


def validate(bundle):
    """Mirror of validateBundle in src/core/bundle.ts."""
    errs, ids, rids = [], set(), {r["id"] for r in bundle["roots"]}
    ok_src = {"wiktionary", "wordnet", "etymon", "user"}
    chk = lambda where, item: item is None or item.get("from", {}).get("source") in ok_src or errs.append(where)
    for w in bundle["words"]:
        if w["id"] in ids:
            errs.append(f"dup {w['id']}")
        ids.add(w["id"])
        for k in ("ipa", "parts", "etymology"):
            chk(f"{w['id']} {k}", w.get(k))
        if not w["senses"]:
            errs.append(f"{w['id']} no senses")
        for s in w["senses"]:
            chk(f"{w['id']} sense", s["definition"])
            for e in s["examples"]:
                chk(f"{w['id']} example", e)
        for p in (w.get("parts") or {}).get("value", []):
            if p.get("rootId") and p["rootId"] not in rids:
                errs.append(f"{w['id']} unknown root {p['rootId']}")
    for r in bundle["roots"]:
        for i in r["family"]:
            if i not in ids:
                errs.append(f"root {r['id']} missing {i}")
    return errs


if __name__ == "__main__":
    main()
