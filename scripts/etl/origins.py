"""Read a word's origin line out of its own origin note.

The rule behind every choice here: the line may only say what the note says, in the
note's order. Reading starts at the opening "From ..." and moves on only while the words
between two forms are ones we recognise as "this came from that". Anything else (a
cognate, a comparison, an "or", a "+") ends the line. Stopping early leaves a shorter
line; it never fills a gap with a guess.
"""

from __future__ import annotations

import difflib
import re
import unicodedata
from typing import Any

from languages import CODE_TO_NAME, FAMILIES, QUALIFIER, lang_code, match_language

# --------------------------------------------------------------------------- vocabulary

DOUBT_WORD = (
    r"(?:perhaps|possibly|probably|probable|maybe|likely|presumably|apparently|seemingly|allegedly|purportedly|"
    r"supposedly|conceivably|plausibly|uncertain|uncertainly|unknown|obscure|obscurely|disputed|unclear|debated|"
    r"doubtful|contested|controversial|conjectural|conjectured|hypothesi[sz]ed|speculated|speculative|tentatively|"
    r"suggested|proposed|thought to|believed to|said to|may|might|could|seems?|alternatively|theory|theories|"
    r"speculation|hypothesis|unexplained|not certain|not known|not clear)"
)
DOUBT_RX = re.compile(rf"\b{DOUBT_WORD}\b", re.I)

# Words that can follow a language name without being a historical form.
_NOT_FORM = set("""
of for in on at with and or nor but from via through the a an to as by into onto over under meaning used which who whom
whose that this these those is was were are be been being it its itself they them he she his her him not no
past present perfect passive active future plural singular feminine masculine neuter diminutive augmentative
word words term terms source sources origin origins root roots stem name names noun nouns verb verbs adjective
adverb participle form forms phrase expression language languages speakers speaker equivalent variant dialect
dialects spelling prefix suffix ending element elements base compound derivative derivation descendant
borrowing loanword loan calque translation slang jargon usage use sense influence influenced where when while
after before since during perhaps possibly probably maybe likely apparently presumably ultimately originally
eventually itself also see compare cf cf. cognate akin related whence hence thus so then there here attested
recorded first later earlier early late unknown uncertain obscure unclear disputed same similar literally
if than because due under both either neither any some each every other another such more most less
reinforced displaced replaced replacing alteration corruption contraction shortening clipping blend back
borrowed derived inherited learned semi-learned unadapted adopted taken made formed coined named called
including e.g. i.e. etc etc. one two three have has had do does did would should can could may might will
""".split())

_GRAM = set("""
the a an its his of and or with to
present past perfect passive active future imperfect pluperfect aorist preterite finite nonfinite
feminine masculine neuter common nominative accusative genitive dative ablative vocative locative instrumental
singular plural dual first-person second-person third-person first second third person strong weak mediopassive
middle deponent oblique inflected uninflected inflection conjugated case tense mood indicative subjunctive optative
imperative infinitive infinitives gerund gerundive supine participle participles participial participial-stem stem root
form forms variant variants alternative diminutive diminutives augmentative comparative superlative positive
frequentative iterative intensive causative inchoative desiderative denominative denominal deverbal deverbative
nominalization nominalisation nominalized nominalised substantivized substantivised substantivization substantive
substantival adjectival adjectivization verbal nominal agent action abstract collective noun nouns verb adjective
adverb adverbial pronoun numeral use usage special specific particular figurative extended elliptical ellipsis
altered alteration corruption corrupted contraction contracted syncopated shortened shortening reduced reduplicated
reduplication apheretic aphetic clipping clipped abbreviation back-formation derivative derivation derived derivational
univerbation secondary regular irregular earlier later early late older original colloquial dialectal
obsolete archaic regional northern southern poetic rare metathesis metathesized metathetic assimilated dissimilated
doublet-form e-grade o-grade zero-grade full-grade lengthened-grade lengthened ablaut suffixed prefixed nasalized
nasal-infixed regularised regularized reformed remodelled remodeled modified nominalised thematic athematic unattested reconstructed hypothetical noun-form verb-form name personal given
hypocoristic pet affectionate endearing merger spelling respelling normal expected base compound
""".split())
_GRAM_HEAD = {
    "participle", "participles", "infinitive", "infinitives", "diminutive", "diminutives", "augmentative", "form", "forms",
    "variant", "variants", "alteration", "comparative", "superlative", "genitive", "accusative", "nominative", "ablative",
    "dative", "vocative", "locative", "frequentative", "causative", "iterative", "intensive", "stem", "supine",
    "imperative", "gerund", "gerundive", "noun", "derivative", "derivation", "nominalization", "nominalisation",
    "contraction", "corruption", "case", "indicative", "subjunctive", "inchoative", "aorist", "perfect", "plural",
    "singular", "feminine", "masculine", "neuter", "tense", "substantivization", "use", "ellipsis", "shortening",
    "clipping", "univerbation", "reduplication", "inflection", "denominative", "deverbal", "spelling", "present",
    "past", "preterite", "adjective", "adverb", "metathesis", "desiderative", "abbreviation", "root", "respelling",
}

_LINK = (
    r"(?:(?:directly|partly|chiefly|mainly)\s+)?"
    r"(?:(?:a|an|the)\s+)?(?:(?:learned|semi-learned|unadapted|orthographic|early|late|direct|partial|regular|"
    r"attested|adapted|phonetic|phono-semantic|pseudo-learned|naturalized)\s+)?"
    r"(?:(?:borrowed|borrowing|loan|loanword|derived|derivative|derivation|inherited|inheritance|formed|adapted|adopted|"
    r"taken|descended|descending|deverbal|denominal|deadjectival|deverbative|back-formation|back-formed|abstracted|coming|"
    r"derives|comes|came|derived ultimately|alteration|altered|corruption|corrupted|contracted|contraction|"
    r"shortened|abbreviated|developed|nominalized|substantivized|transliterated|transliteration|"
    r"dialectal borrowing)\s+)?"
)
_FROM = r"(?:from|via|through|(?<=borrowing )of|(?<=loan )of|and (?:its|their) (?:ultimate |immediate )?(?:source|etymon),?)"
_UNKNOWN = (
    r"of\s+(?:(?:ultimately|further|otherwise|an?)\s+)?(?:uncertain|unknown|obscure|disputed|unclear|debated|contested|doubtful)"
    r"(?:\s+(?:and|or)\s+(?:uncertain|unknown|obscure|disputed|unclear|debated))?\s+(?:ultimate\s+|further\s+)?(?:origins?|etymology|derivation|provenance)"
)
_HEDGE = r"(?:perhaps|possibly|probably|maybe|most\s+likely|very\s+likely|likely|presumably|apparently|seemingly|conceivably|plausibly|allegedly|supposedly|purportedly)"
_FILL = (
    r"(?:and|itself|themselves|in\s+turn|(?:in\s+)?its\s+turn|ultimately|originally|eventually|further|"
    r"which\s+(?:is|was|comes|came|derives|derived)|that\s+is|being|also|then|thence|all|this|but)"
)
_GLUE_RX = re.compile(
    rf"\s*(?:[,;:—–]\s*)?(?:(?P<unk>{_UNKNOWN})\s*[,;]?\s*)?(?:(?:{_FILL}|(?P<h1>{_HEDGE}))\s*,?\s+)*"
    rf"{_LINK}(?:(?:ultimately|originally|in\s+turn|(?P<h2>{_HEDGE}))\s+)*{_FROM}\b\s*"
)
_LEAD_RX = re.compile(
    rf"(?:(?P<about>The\s+(?:\w+[-\s]){{0,3}}?(?:noun|verb|adjective|adverb|interjection|word|term|name|phrase|preposition|conjunction|sense|spelling|form)s?(?:\s+[a-z-]+(?=\s+(?:is|was)\b))?"
    rf"(?:\s+(?:sense|form))?(?:\s*⟦\d+⟧)*\s+(?:is|was|are|comes?|derives?|came)\s+)|(?P<abt2>(?:Noun|Verb|Adjective|Adverb)(?:\s+and\s+(?:noun|verb|adjective|adverb))*[:,]?\s+(?:is\s+|was\s+)?))?"
    rf"(?:(?:[Uu]ltimately|[Oo]riginally|[Ee]ventually|[Ii]tself|[Aa]lso)\s+)*(?:(?P<h1>{_HEDGE})\s*,?\s+)?(?:(?P<unk>{_UNKNOWN})\s*[,;]?\s*(?:but\s+)?(?:(?P<h3>{_HEDGE})\s+)?)?"
    rf"{_LINK}(?:(?:ultimately|originally|directly|(?P<h2>{_HEDGE}))\s+)*{_FROM}\b\s*",
    re.I,
)
_ENGLISH_REL_RX = re.compile(
    rf"(?P<rel>(?:(?P<h>{_HEDGE})\s+(?:an?\s+)?)?(?:(?:[Aa]n?|[Tt]he)\s+)?(?:(?:[Ss]hort|[Cc]lipped|[Ee]arly|[Hh]umorous|[Jj]ocular|[Dd]ialectal|[Aa]rchaic|[Pp]honetic|[Aa]phetic|[Pp]honological|[Ii]rregular|[Ss]imple|[Ee]xpressive|[Ee]uphemistic|[Mm]inced|[Rr]egular|[Oo]bsolete|[Ss]lang)\s+)?"
    r"(?:[Cc]lipping|[Ss]hortening|[Aa]bbreviation|[Bb]ack-formation|[Bb]ackformation|[Vv]ariant|[Aa]lteration|[Cc]orruption|"
    r"[Cc]ontraction|[Ee]llipsis|[Dd]iminutive|[Ff]requentative|[Aa]pheresis|[Aa]phesis|[Aa]pheretic\s+form|[Aa]phetic\s+form|"
    r"[Aa]lternative\s+form|[Vv]ariant\s+form|[Vv]ariation|[Dd]everbal|[Mm]etathesis|[Uu]nivertbation|[Ee]uphemism|[Mm]inced\s+oath|[Nn]ominalization|"
    r"[Cc]lipped|[Ss]hortened|[Ss]hort|[Rr]eduplication|[Rr]espelling|[Ii]nitialism|[Aa]cronym|[Rr]ebracketing|[Cc]alque|[Pp]artial\s+calque|[Ll]oan\s+translation))"
    r"(?:\s*⟦\d+⟧)?\s+(?P<prep>of|from|for)\s+(?:the\s+(?:word\s+)?)?"
)
_BLEND_RX = re.compile(rf"(?:(?P<h>{_HEDGE})\s+)?(?:(?:[Aa]n?|[Tt]he)\s+)?(?P<k>[Bb]lend|[Pp]ortmanteau|[Cc]ompound|[Uu]nivertbation|[Uu]niverbation|[Mm]erger|[Cc]ombination)\s+(?:of|from)\s+", re.I)
_SURFACE_RX = re.compile(
    r"(?:[Bb]y surface analysis,?|[Ss]urface analysis(?: is|:)?|[Ee]quivalent to|[Mm]orphologically,?|[Ss]ynchronically,?(?:\s+(?:analy[sz]able|analy[sz]ed)\s+as)?|"
    r"[Aa]naly[sz]able as|[Cc]an be analy[sz]ed as|[Aa]naly[sz]ed as|[Cc]orresponding to|[Ff]ormed as|[Ee]ffectively)\s*:?\s+"
)
# A sentence that only dates the word may stand before the one that explains it.
_DATE_LEAD_RX = re.compile(
    r"^(?:(?:First|Earliest|Originally)\s+(?:[^.]|\bca?\.)*|(?:Attested|Recorded|Coined|Known|Used|Dates?|Dating|Appears?|In use|Circa|Since|From|Early|Mid|Late|c\.|ca\.|In)\b[^.]*?(?:\d{3,4}s?|centur(?:y|ies))[^.]*|\d{4}s?[^.]*|\d{1,2}(?:st|nd|rd|th)[- ][Cc]entury[^.]*)\.?$"
)
_DATE_CLAUSE_RX = re.compile(
    r"^(?:(?:First\s+|Earliest\s+)?(?:[Aa]ttested|[Rr]ecorded|[Uu]sed|[Kk]nown|[Uu]se\s+appears|[Aa]ppears|[Aa]ppeared|[Dd]ates|[Dd]ating|[Ss]ince|[Ii]n\s+use|[Cc]irca|[Cc]oined|[Ii]n|[Ff]rom|[Oo]riginated)?\s*"
    r"(?:(?:since|from|in|around|about|at|the|early|mid|late|by|before|circa|c\.|ca\.|as|English|to|or|and|end|beginning|of|start|middle|–|-|least|part|half|first|second|third|last|quarter|decade)[\s-]+|[Ee]arly[\s-]+|[Mm]id[\s-]+|[Ll]ate[\s-]+|c\.\s*|ca\.\s*)*"
    r"(?:\d{3,4}s?|\d{1,2}(?:st|nd|rd|th)(?:[\s-]+(?:to|or|and|–)[\s-]+\d{1,2}(?:st|nd|rd|th))?[\s-]+(?:century|c\.))(?:\s*[–-]\s*\d{2,4}s?)?(?:\s*⟦\d+⟧)*)"
    r"\s*(?P<sep>[,;:]|\bas\b)?\s*(?=\S)"
)

# --------------------------------------------------------------------------- text helpers


def strip_tree(text: str) -> str:
    """Drop Wiktionary's "Etymology tree" picture and "PIE word" box, which are not sentences."""
    t = re.sub(r"\s+", " ", text or "").strip()
    at = t.find("Etymology tree ")
    if 0 < at < 400 and not re.search(r"\b[Ff]rom (?:%s)" % "Middle|Old|Latin|French|Proto", t[:at]):
        said = re.match(r"(?:The |Partly |Probably |Perhaps |Possibly )?(?:[Ff]rom|[Bb]orrowed|[Ii]nherited|[Dd]erived|[Ll]earned|[Bb]lend|[Cc]lipping|[Cc]oined|\w+ is )\b", t)
        t = t[:at].strip() if said else t[at:]  # the picture follows the text, or its caption came first
    # Some pictures come without their caption: "Ancient Greek Xder. Latin Ybor. English z From ...".
    bare = re.sub(r"^\*?\s*(?:PIE word (?:\*\S+(?:\s*\([^)]*\))?\s*)+)?", "", t)
    if not bare.startswith("Etymology tree") and match_language(bare, 0) and re.search(
        r"(?<=[^\s.,;])(?:der|bor|lbor|slbor|ubor|inh|clip|ellip|cal|calq|blend|bf|sl|abbr)\.\??\s|\bEnglish \S+(?: \S+)? (?:From|Inherited|Borrowed|Learned|Blend) ", bare[:1500]
    ):
        t = "Etymology tree " + bare
    if t.startswith("Etymology tree"):
        # The picture ends where the first full sentence starts.
        m = re.search(
            r"(?<=\s)(?:(?:Inherited|Borrowed|Learned borrowing|Semi-learned borrowing|Unadapted borrowing|Derived|Calque) (?:from|of)|From|The (?:noun|verb|adjective|adverb|word|term) (?:is|was)|By surface analysis|Blend of|Back-formation from|Clipping of|Coined|First attested|Perhaps|Possibly|Probably|Partly|Ultimately|Variant of|Alteration of|Short for|Named after|Onomatopoeic|Imitative|Uncertain|Unknown|Of \w+ origin)\b",
            t,
        )
        t = t[m.start():] if m else ""
    t = re.sub(r"ᵗʰ", "th", t)
    t = re.sub(r"^\*\s+", "", t)
    t = re.sub(r"^PIE word (?:\*\S+(?:\s*\([^)]*\))?\s*)+", "", t)
    return t.strip()


def flatten(text: str) -> tuple[str, list[str], list[int]]:
    """Replace each outermost (...) or [...] with a marker. Returns text, contents, and raw offsets."""
    out: list[str] = []
    offs: list[int] = []
    parens: list[str] = []
    depth = 0
    start = 0
    quote = False
    # "*(s)pel-" and "colo(u)r" are spellings, not remarks.
    inline = {m.start(): m.end() for m in re.finditer(r"\((?=[^\s()“”,]{1,8}\)[^\s,.;:()])[^\s()]{1,8}\)|(?<=[^\s(\[])\([^\s()“”,]{1,4}\)(?=[\s,.;:)]|$)", text)}
    i = 0
    while i < len(text):
        ch = text[i]
        if depth == 0 and i in inline and not quote:
            for j in range(i, inline[i]):
                out.append(text[j]); offs.append(j)
            i = inline[i]
            continue
        if ch == "“" and depth == 0:
            quote = True
        elif ch == "”" and depth == 0:
            quote = False
        if ch in "([" and not quote:
            if depth == 0:
                start = i
            depth += 1
        elif ch in ")]" and depth and not quote:
            depth -= 1
            if depth == 0:
                mark = f"⟦{len(parens)}⟧"
                parens.append(text[start + 1 : i])
                out.extend(mark); offs.extend([start] * len(mark))
        elif depth == 0:
            out.append(ch); offs.append(i)
        i += 1
    if depth:  # an unclosed bracket: the note was cut there, so nothing after it can be trusted
        pass
    return "".join(out), parens, offs


_ABBR = re.compile(r"(?:\b(?:c|ca|cf|e\.g|i\.e|etc|vol|no|ed|pp|p|St|Dr|Mr|Mrs|lit|esp|viz|fl|d|b|r|vs|Jr|Sr|U\.S|sc|q\.v|et al|abbr|pl|sg|gen|acc|dial|obs|orig|var|adj|adv|v|n)|\b[A-Z])\.$")


def sentences(flat: str) -> list[tuple[int, int]]:
    """Spans of the sentences in flattened text."""
    spans = []
    start = 0
    for m in re.finditer(r"[.!?](?=\s+[^a-z\s])", flat):
        if _ABBR.search(flat[max(0, m.start() - 8) : m.end()]):
            continue
        spans.append((start, m.end()))
        start = m.end()
    if start < len(flat):
        spans.append((start, len(flat)))
    return [(s + len(flat[s:e]) - len(flat[s:e].lstrip()), e) for s, e in spans if flat[s:e].strip()]


_REMARK = re.compile(r"\b(?:compare|cf|cognate|whence|see|doublet|source of|from|hence|displac|also|related|akin|as in|variant of|form of|influenc\w+|modern)\b", re.I)
_LATIN_RX = re.compile(r"[A-Za-z\u00c0-\u024f\u1e00-\u1eff]")


def _quoted(s: str, i: int) -> str:
    depth = 0
    for j in range(i, len(s)):
        if s[j] == "“":
            depth += 1
        elif s[j] == "”":
            depth -= 1
            if depth == 0:
                return s[i + 1 : j]
    return ""


def _own_level(body: str) -> str:
    """Remove brackets inside a bracket, except inside quotes: a gloss in there belongs to another word."""
    out, depth, quote = [], 0, 0
    for ch in body:
        if ch == "“":
            quote += 1 if not depth else 0
        elif ch == "”" and not depth:
            quote -= 1
        elif not quote and ch in "([" and (depth or not out or out[-1] in " ,;“"):
            depth += 1
            continue
        elif not quote and ch in ")]" and depth:
            depth -= 1
            continue
        if not depth:
            out.append(ch)
    return "".join(out)


def read_gloss(body: str, form: str) -> dict[str, str]:
    """Meaning, literal meaning and romanised spelling given in the bracket after a form."""
    out: dict[str, str] = {}
    body = _own_level(body)
    cut = _REMARK.search(re.sub(r"“[^“”]*”", lambda m: "\0" * len(m.group(0)), body))
    head = body[: cut.start()] if cut else body
    lit = re.search(r"\bliterally,?\s*“", head)
    q = head.find("“")
    if q >= 0 and (not lit or q < lit.end() - 1):
        g = _quoted(head, q).strip(" ,;.")
        if g:
            out["meaning"] = g
    if lit:
        g = _quoted(head, lit.end() - 1).strip(" ,;.")
        if g:
            out["literal"] = g
    if form and not _LATIN_RX.search(form.lstrip("*")):
        tr = re.split(r"[,“/]", head, maxsplit=1)[0].strip()
        if tr and len(tr) <= 40 and _LATIN_RX.search(tr) and not re.search(r"\b(?:meaning|the|of|in|plural|or)\b", tr):
            out["translit"] = tr
    return out


# --------------------------------------------------------------------------- the reader

_TOKEN = re.compile(r"[^\s,;:⟦⟧“”+]+")


class _Reader:
    word = ""

    def __init__(self, text: str):
        self.raw = text
        self.flat, self.parens, self.offs = flatten(text)

    # -- pieces ---------------------------------------------------------------

    def brackets(self, pos: int, end: int, form: str) -> tuple[dict[str, str], int]:
        info: dict[str, str] = {}
        while True:
            m = re.compile(r"\s*⟦(\d+)⟧").match(self.flat, pos, end)
            if not m:
                return info, pos
            for k, v in read_gloss(self.parens[int(m.group(1))], form).items():
                info.setdefault(k, v)
            pos = m.end()

    def form(self, pos: int, end: int, trusted: bool) -> tuple[str, int, int] | None:
        """A historical form: one to four words up to a comma, bracket, + or an ordinary English word."""
        flat = self.flat
        toks: list[tuple[int, int]] = []
        i = pos
        while len(toks) < 5:
            while i < end and flat[i] == " ":
                i += 1
            m = _TOKEN.match(flat, i, end)
            if not m:
                break
            tok = m.group(0)
            if tok in ("—", "–", "-", "=", "<", ">", "/", "&"):
                break
            bare = tok.rstrip(".!?")
            low = bare.lower()
            if (low in _NOT_FORM or low in FAMILIES_LOW) and not (
                toks == [] and (
                    (low in _HOMOGRAPHS and self._glossed(m.end(), end))
                    # "from Old French language, from ...": named language in front, comma behind, so it is the form.
                    or (trusted and low not in _NEVER_FORM and (tok != bare or m.end() >= end or flat[m.end()] in ",;" or self._glossed(m.end(), end)))
                )
            ):
                break
            stop_after = tok != bare and (m.end() >= end or flat[m.end()] in " ⟦")
            if toks and match_language(flat, i) and bare[0].isupper():
                break
            toks.append((i, i + len(bare)))
            i = m.end()
            if stop_after:
                break
        if not toks or len(toks) == 5:
            return None
        s, e = toks[0][0], toks[-1][1]
        form = flat[s:e].strip("'\"‘’")
        if len(toks) > 1 and not trusted:
            return None
        if not form or not re.search(r"[^\W\d_]", form) or form[0] in "/<>=&" or "/" in form.split()[0][:1]:
            return None
        if len(toks) > 1:
            # Several words count as one form only when something marks its end.
            nxt = flat[e:end].lstrip(" ")
            if nxt and nxt[0] not in ",;.⟦+:" and not re.match(r"(?:and|or|from|of|via|meaning)\b", nxt):
                return None
        # "Middle French etiquet m": the letter is the gender, not part of the word.
        g = re.search(r"\s+(?:[mfn]|pl)$", form)
        if g and len(toks) > 1:
            return form[: g.start()], s, e
        return form, s, e

    def _glossed(self, pos: int, end: int) -> bool:
        return bool(re.compile(r"\s*⟦").match(self.flat, pos, end))

    def languages(self, pos: int, end: int) -> tuple[list[str], str, int] | None:
        """One language, or several that share a form ("Old French or Anglo-Norman ...")."""
        m = match_language(self.flat, pos)
        if not m or m[1] > end:
            return None
        names, joined, i = [m[0]], m[0], m[1]
        while True:
            j = re.compile(r"(\s*⟦\d+⟧)?\s*(,\s*(?:and|or)?|/|and/or|and|or)\s*").match(self.flat, i, end)
            if not j:
                break
            q = QUALIFIER.match(self.flat, j.end())
            n = match_language(self.flat, q.end())
            if not n or n[1] > end:
                break
            sep = j.group(2).strip()
            joined += (" or " if sep.endswith("or") else ", " if sep == "," else " and ") + n[0]
            names.append(n[0])
            i = n[1]
        return names, joined, i

    def variants(self, pos: int, end: int, info: dict[str, str]) -> int:
        """Skip other spellings of the same form: "clew, clewe, clowe, ...". """
        flat = self.flat
        while True:
            aside = re.compile(r"\s*,\s*⟦\d+⟧").match(flat, pos, end)
            if aside:
                pos = aside.end()
            m = re.compile(r"\s*(?:,\s*(?:or\s+|and\s+|also\s+(?:spelled\s+|spelt\s+|written\s+|found\s+as\s+)?|earlier\s+|later\s+)?|/|\s(?:or|and|also)\s+(?:also\s+)?)\s*").match(flat, pos, end)
            if not m or m.end() == pos:
                return pos
            if match_language(flat, m.end()) or re.compile(r"(?:from|via)\b").match(flat, m.end()):
                return pos
            # In a comma list every single word is a spelling, even one that looks like English ("langage, language, from").
            one = re.compile(r"([^\s,;:⟦⟧“”+]+)(?=\s*(?:[,;]|⟦))").match(flat, m.end(), end)
            if one and "," in m.group(0) and one.group(1).lower() not in _ASIDES:
                f = (one.group(1), one.start(), one.end())
                listed = True
            else:
                f, listed = self.form(m.end(), end, True), False
            if not f:
                return pos
            form, s, e = f
            rest = flat[e:end].lstrip(" ")
            if rest and rest[0] not in ",;.⟦/:" and not re.match(r"(?:and|or|from|via)\b", rest):
                return pos
            if len(form.split()) > 3 or (not listed and form.islower() and form.isascii() and _ENGLISHY.search(form)):
                return pos
            more, e = self.brackets(e, end, form)
            for k in ("meaning", "literal"):
                if k in more:
                    info.setdefault(k, more[k])
            pos = e

    def part(self, pos: int, end: int, lang: str | None) -> tuple[dict[str, Any], int] | None:
        flat = self.flat
        start = pos
        q = QUALIFIER.match(flat, pos)
        L = self.languages(q.end(), end)
        if L:
            lang, pos = L[1], L[2]
            pos = re.compile(r"\s*(?:(?:noun|verb|adjective|prefix|suffix|stem|root|word|ending)\s+)?").match(flat, pos, end).end()
        else:
            pos = re.compile(r"\s*(?:(?:the|a|an|compar\.|superl\.|comparative|superlative|prefix|suffix|combining form|stem|noun|verb|adjective|root|word|obsolete|archaic|dialectal|earlier)\s+)*").match(flat, pos, end).end()
        m = _TOKEN.match(flat, pos, end)
        if not m:
            return None
        f = None
        tok = m.group(0).rstrip(".!?")
        after = flat[m.start() + len(tok) : end]
        if tok and re.match(r"\s*(?:$|[+,;.⟦)]|and\b|from\b|with\b|\()", after):
            f = (tok, m.start(), m.start() + len(tok))
        else:
            f = self.form(pos, end, True)
        if not f:
            return None
        form, s, e = f
        form = form.strip("'\"‘’")
        if not form or not re.search(r"[^\W\d_]", form) or len(form) > 40:
            return None
        info, e = self.brackets(e, end, form)
        item: dict[str, Any] = {"form": form, "at": self.offs[s]}
        if lang:
            item["lang"] = lang
        item.update(info)
        return item, e

    def parts(self, pos: int, end: int, lang: str | None, sep: str = r"\+") -> tuple[list[dict[str, Any]], int] | None:
        """A + B (+ C). Everything on both sides of each + has to be readable."""
        items: list[dict[str, Any]] = []
        cur = lang
        while True:
            p = self.part(pos, end, cur if not items else (lang if lang else cur))
            if not p:
                return None
            item, pos = p
            if item["form"] in _ENGLISH_ONLY and items and _LATIN_GREEK.search(item.get("lang") or ""):
                del item["lang"]  # "From Ancient Greek x + -ic": the ending is English
            if item.get("lang"):
                cur = item["lang"]
            items.append(item)
            m = re.compile(rf"\s*{sep}\s*").match(self.flat, pos, end)
            if not m:
                break
            pos = m.end()
            if len(items) >= 5:
                return None
        return (items, pos) if len(items) >= 2 else None

    def pair(self, pos: int, end: int, label: str, first: dict[str, Any]) -> tuple[list[dict[str, Any]] | None, int] | None:
        """"X and Y" where Y is another word, so X is only half of the origin. Two spellings of one word are not a pair."""
        flat = self.flat
        m = re.compile(r"(?:\s*,\s*(?:due to|because of|for|in reference to|referring to|on account of)\s[^,;.⟦]*,)?\s*(?:and|with|&)\s+").match(flat, pos, end)
        if not m or self.languages(QUALIFIER.match(flat, m.end()).end(), end):
            return None
        p = self.part(m.end(), end, label)
        if not p:
            return None
        second, e = p
        word = second["form"]
        marked = word.startswith(("-", "*")) or not word.isascii() or "meaning" in second or "translit" in second
        if not marked and not ("and" in m.group(0) and re.match(r"\s*(?:$|\.)", flat[e:end]) and word.lower() not in _COMMON_ENGLISH):
            return None
        if not word.startswith("-") and same_word(first, second, classical=bool(_LATIN_GREEK.search(label) or "Sanskrit" in label)):
            return None
        readable = bool(_LATIN_GREEK.search(label) or "Sanskrit" in label) and not re.match(r"\s*(?:and|\+|&|or)\b", flat[e:end])
        if not readable:
            return None, e
        if word in _ENGLISH_ONLY:
            second.pop("lang", None)
        return [{**first, "lang": label}, second], e

    # -- the chain ------------------------------------------------------------

    def chain(self, pos: int, end: int, unsure: bool, out: dict[str, Any]) -> int:
        flat = self.flat
        steps: list[dict[str, Any]] = out["steps"]
        prev_lang: str | None = None
        relation: str | None = None
        via = False
        for _ in range(16):
            isv = re.compile(r"(?:the\s+)?[Ii]nternational\s+[Ss]cientific\s+[Vv]ocabulary\s*,\s*(?:from|reflecting)\s+").match(flat, pos, end)
            if isv:
                pos = isv.end()
            if relation is None:
                g0 = self.grammar_link(pos, end)
                if g0 and (self.languages(QUALIFIER.match(flat, g0[1]).end(), end) or prev_lang):
                    relation, pos, h0 = g0
                    unsure = unsure or h0
            q = QUALIFIER.match(flat, pos)
            quals = q.group(0).split()
            if "either" in quals:
                out["end"] = "disputed"
                return pos
            i = q.end()
            hm = re.compile(rf"({_HEDGE})\s+").match(flat, i)
            if hm:
                unsure = True
                q = QUALIFIER.match(flat, hm.end())
                i = q.end()
            L = self.languages(i, end)
            names: list[str] = []
            if L:
                names, label, i = L
                i = re.compile(
                    r"\s*(?:⟦\d+⟧\s*)*(?:(?:(?:past|present|perfect|passive|active)\s+)*(?:word|term|phrase|noun|verb|adjective|adverb|expression|name|root|stem|participle|infinitive|compound|accusative|genitive|surname|place\s+name|plural|diminutive|form|interjection|preposition|slang|feminine|masculine|neuter)\s+(?!of\b|from\b|for\b|with\b|in\b|meaning\b))?\s*"
                ).match(flat, i, end).end()
            else:
                fam = re.compile(r"(?:%s)\b" % "|".join(sorted(map(re.escape, FAMILIES), key=len, reverse=True))).match(flat, i)
                if fam:
                    out["end"] = "family"
                    return pos
                label = prev_lang
                if label is None:
                    if set(quals) & {"earlier", "obsolete", "archaic", "dialectal", "older", "dialect"}:
                        label = "English"
                    else:
                        p = self.parts(pos, end, None)
                        if p:
                            out["parts"], out["partsKind"] = p[0], "formed"
                            out["partsUnsure"] = unsure
                            return p[1]
                        # "From scurf, from Old English scurf": an English word whose own origin follows at once.
                        w = self.form(i, end, False)
                        if w and not steps:
                            info, e = self.brackets(w[2], end, w[0])
                            n = re.compile(r"\s*,\s*(?:itself\s+)?(?:borrowed\s+|inherited\s+)?from\s+").match(flat, e, end)
                            if n and self.languages(QUALIFIER.match(flat, n.end()).end(), end) and not w[0].endswith("-") and not w[0].startswith("-") and w[0].lower() not in _COMMON_ENGLISH and w[0] not in _NOTE_WORDS:
                                steps.append({"lang": "en", "langName": "English", "form": w[0], "at": self.offs[w[1]], **info, **({"uncertain": True} if unsure else {})})
                                pos, prev_lang = n.end(), "English"
                                continue
                        out["stop"] = "no-language"
                        return pos
            # Is this a compound?
            p = self.parts(i, end, label)
            if p:
                out["parts"], out["partsKind"] = p[0], "formed"
                out["partsUnsure"] = unsure
                return p[1]
            f = self.form(i, end, bool(L) or bool(relation))
            if f and not L:
                form, s, e = f
                # Without a language name in front, demand a sign that this is a form and not an English word.
                marked = form.startswith("*") or not form.isascii() or self._glossed(e, end)
                if label == "English" and prev_lang is None and re.match(r"\s*(?:$|[,;.]|⟦)", flat[e:end]):
                    pass
                elif not marked and (label == "English" or _ENGLISHY.search(form) or not re.match(r"\s*(?:$|[,;.]|⟦)", flat[e:end])):
                    f = None
                elif not marked and form.lower() in _COMMON_ENGLISH:
                    f = None
            if not f:
                if L:
                    # A language but no word ("from Middle English, from Old French x").
                    prev_lang = None
                    after = re.compile(r"\s*(?:⟦\d+⟧)*").match(flat, i, end).end()
                    j = L[2]
                    g = _GLUE_RX.match(flat, j, end) or _GLUE_RX.match(flat, after, end)
                    if g and not g.group("unk"):
                        unsure = unsure or bool(g.group("h1") or g.group("h2"))
                        pos = g.end()
                        prev_lang = label
                        relation = None
                        via = False
                        out["gap"] = True
                        continue
                    out["stop"] = "no-form"
                    out.setdefault("bare", label)
                return pos
            form, s, e = f
            plain = form.lstrip("*")
            affix = plain.startswith("-") or (plain.endswith("-") and not form.startswith("*"))
            if affix or len(form) > 48 or "⟧" in form:
                out["stop"] = "affix"
                return pos
            if form.lower() in _WORD_CLASSES and re.search(r"\b(?:the|an?|its|this|that|same)\s+(?:[^\s,;.]+\s+){0,3}$", flat[max(0, s - 60) : s]):
                out["stop"] = "aside"  # "from the noun", "nominal use of the adjective"
                return pos
            after = flat[e : e + 1]
            if form.isascii() and "meaning" not in self.brackets(e, end, form)[0] and form.lower() != self.word and (
                form in _NOTE_WORDS
                or (re.search(r"\b(?:an?|some)\s+(?:(?!(?:from|of|to|in|by|via|for|and|or)\b)[A-Za-z-]+\s+){1,4}$", flat[max(0, s - 50) : s]) and form.islower() and form.isalpha() and after not in ("", "⟦") and names and "English" not in names[0])
            ):
                out["stop"] = "aside"  # "from a Bantu language", "the Old English strong verb x"
                return pos
            if via and not came_through(steps[-1]["langName"] if steps else "English", label):
                # "From Italian x, via French y": the route is newer than x, so it isn't the next stage back.
                out["stop"] = "route"
                return pos
            via = False
            info, e = self.brackets(e, end, form)
            pair = self.pair(e, end, label, {"form": form, "at": self.offs[s], **info})
            if pair:
                # "From Ancient Greek páthos and -logía": two halves put together, not one older form.
                if pair[0] and not relation:
                    out["parts"], out["partsKind"], out["partsUnsure"] = pair[0], "formed", unsure
                out["stop"] = "compound"
                return pair[1]
            e = self.variants(e, end, info)
            if re.compile(r"\s*(?:\+|,?\s*(?:an?\s+|the\s+)?(?:\w+\s+){0,2}(?:form|variant|allomorph|stem)\s+of\s+[^,.;+]{1,40},?\s*\+)").match(flat, e, end):
                out["stop"] = "compound"  # one half of a compound whose other half couldn't be read
                return pos
            step: dict[str, Any] = {
                "lang": lang_code(names[0]) if names else (steps[-1]["lang"] if steps else "en"),
                "langName": label,
                "form": form,
                "at": self.offs[s],
            }
            step.update(info)
            if relation:
                step["relation"] = relation
            if unsure:
                step["uncertain"] = True
            # "Anglo-Norman beof, Old French buef; from Latin ...": neighbouring languages listed side by side.
            side = re.compile(r"\s*,\s*").match(flat, e, end)
            if side and names:
                L3 = self.languages(side.end(), end)
                if L3 and {names[0], L3[0][0]} <= _SIDE_BY_SIDE:
                    f3 = self.form(L3[2], end, True)
                    if f3:
                        i3, e3 = self.brackets(f3[2], end, f3[0])
                        e3 = self.variants(e3, end, i3)
                        step["also"] = {"langName": L3[1], "form": f3[0], "join": "and"}
                        if "meaning" in i3:
                            step.setdefault("meaning", i3["meaning"])
                        label = L3[1]
                        e = e3
            # "or Old French x": the note offers a choice, so this step is not settled.
            alt = None if "also" in step else re.compile(r"\s*,?\s*(?P<c>or|and|and/or|/)\s+(?:(?:from|via|directly|perhaps|possibly|partly|else|its|ultimately)\s+)*").match(flat, e, end)
            if alt:
                q2 = QUALIFIER.match(flat, alt.end())
                L2 = self.languages(q2.end(), end)
                if L2:
                    f2 = self.form(L2[2], end, True)
                    if f2:
                        i2, e2 = self.brackets(f2[2], end, f2[0])
                        e2 = self.variants(e2, end, i2)
                        step["also"] = {"langName": L2[1], "form": f2[0], "join": "or" if "or" == alt.group("c") else "and"}
                        for k in ("meaning",):
                            if k in i2:
                                step.setdefault(k, i2[k])
                        e = e2
                    elif alt.group("c") == "or":
                        step["uncertain"] = True
                    if step.get("also", {}).get("join") == "or":
                        step["uncertain"] = True
                        steps.append(step)
                        out["end"] = "disputed"
                        return e
                    if step.get("also"):
                        label = step["also"]["langName"]
                elif alt.group("c") == "or":
                    step["uncertain"] = True
                    steps.append(step)
                    out["end"] = "disputed"
                    return e
            steps.append(step)
            prev_lang = label
            relation = None
            # What links this form to the next one?
            tail = flat[e:end]
            g = _GLUE_RX.match(flat, e, end)
            if g and re.search(r"\band\s+(?:\w+\s+)?partly\b", g.group(0)):
                out["mixed"] = True  # "partly from x, and partly from y": y is another source, not an older stage
                own = None if self.languages(QUALIFIER.match(flat, g.end()).end(), end) else self.parts(g.end(), end, "English")
                if own:  # "... and partly from mason + -ry"
                    out["parts"], out["partsKind"] = own[0], "surface"
                return e
            if g:
                unsure = unsure or bool(g.group("h1") or g.group("h2") or g.group("unk"))
                pos = g.end()
                lead = flat[e:g.end()]
                via = bool(re.search(r"\b(?:via|through|by way of)\s*$", re.sub(rf"(?:\s+(?:{_HEDGE}|the|an?))+\s*$", "", lead.rstrip())))
                rm = re.search(r"\b(back-formation|diminutive|alteration|corruption|contraction|deverbal|clipping)\b", lead)
                relation = rm.group(1) + " from" if rm else None
                if re.compile(r"\d|the\s+\d").match(flat, pos):
                    return e
                continue
            r = self.grammar_link(e, end)
            if r:
                relation, pos, h = r
                unsure = unsure or h
                continue
            if re.match(rf"\s*[,;.]?\s*(?:(?:itself|ultimately|which is|but|and|further(?: etymology)?|word)\s+)*(?:{_UNKNOWN}|(?:[Oo]rigin|[Ee]tymology|[Ff]urther (?:origin|etymology))(?:\s+is)?\s+(?:uncertain|unknown|obscure|unclear|disputed))", tail):
                out["end"] = "unknown"
            return e
        return pos

    def grammar_link(self, pos: int, end: int) -> tuple[str, int, bool] | None:
        """", past participle of x" and the like: x is the older form."""
        flat = self.flat
        m = re.compile(r"\s*,?\s*(?:(?:itself|in turn|ultimately|originally|which is|which was)\s+)*").match(flat, pos, end)
        i = m.end()
        hedge = False
        words: list[str] = []
        while len(words) < 14:
            w = re.compile(r"\s*([A-Za-z-]+)").match(flat, i, end)
            if not w:
                return None
            token = w.group(1)
            if re.fullmatch(_HEDGE, token):
                hedge = True
                i = w.end()
                continue
            if token not in _GRAM and token != "from":
                return None
            i = w.end()
            words.append(token)
            if token in ("of", "from", "to") and any(x in _GRAM_HEAD for x in words[:-1]):
                nxt = re.compile(r"\s*([A-Za-z-]+)").match(flat, i, end)
                if nxt and nxt.group(1) in _GRAM and nxt.group(1) not in ("root", "stem"):
                    # keep reading "of the present participle of"
                    if self._more_grammar(i, end):
                        continue
                    i = re.compile(r"\s*(?:the|a|an|its|verb|noun|adjective|stem|root)\s+(?:(?:verb|noun|adjective|stem|root)\s+)?").match(flat, i, end)
                    i = i.end() if i else nxt.start(1)
                rel = " ".join(words)
                rel = re.sub(r"^(?:the|a|an|its) ", "", rel)
                i = re.compile(r"\s*").match(flat, i, end).end()
                return rel, i, hedge
        return None

    def _more_grammar(self, i: int, end: int) -> bool:
        n = 0
        while n < 9:
            w = re.compile(r"\s*([A-Za-z-]+)").match(self.flat, i, end)
            if not w or w.group(1) not in _GRAM:
                return False
            if w.group(1) == "of" and n:
                return True
            n += 1
            i = w.end()
        return False


_NEVER_FORM = {"compar", "superl", "origin", "origins", "source", "sources", "speakers", "etc", "word", "words", "root", "roots", "dialect", "dialects", "language", "languages", "etymology", "from", "via", "and", "or", "of", "of", "ultimately", "itself", "unknown", "uncertain", "possibly", "perhaps", "probably"} - {"language"}
# Ordinary words of the notes themselves. As an old form they are only believed for a word spelled the same way.
_NOTE_WORDS = set("""language Language languages vocabulary dialect slang student military immigrants medical goddess god city town familiar
common strong weak corresponding antecedent one adjective adjectives noun verb participle past-participle action c ca circa equivalent
ancestor descendant counterpart derivative cognate suffix prefix c. ca. compound unattested unrecorded combining dialectal""".split())
_LATIN_GREEK = re.compile(r"\b(?:Latin|Ancient Greek|Koine Greek|Byzantine Greek|Medieval Greek)\b")
_ENGLISH_ONLY = {"-ic", "-ous", "-y", "-ly", "-ness", "-ism", "-ist", "-er", "-ed", "-ing", "-al", "-ize", "-ise", "-ate", "-ation", "-ity", "-ive", "-ical", "-ology", "-logy", "-ish", "-less", "-ful", "-ite", "-ide", "-ine", "-oid", "-ian", "-an", "-ary", "-ory", "-ic acid", "-gen", "-meter", "-graph", "-scope"}
_ENGLISH_STAGE = {"English", "Middle English", "Late Middle English", "Early Middle English", "Old English", "Early Modern English"}
_TO_ENGLISH = re.compile(r"\b(?:French|Norman|Latin|Greek|Dutch|Low German|Norse)\b")


def _bare(item: dict[str, Any]) -> str:
    t = unicodedata.normalize("NFKD", item.get("translit") or item["form"]).lower()
    t = "".join(c for c in t if c.isalpha())
    return re.sub(r"^ge(?=[^aeiou])", "", t)


def same_word(a: dict[str, Any], b: dict[str, Any], classical: bool) -> bool:
    """Two spellings or forms of one word, going by their letters and meanings."""
    x, y = _bare(a), _bare(b)
    if not x or not y:
        return True
    if x[:3] == y[:3] or difflib.SequenceMatcher(None, x, y).ratio() >= (0.5 if x[0] == y[0] else 0.65):
        return True
    if set(re.findall(r"[a-z]{4,}", a.get("meaning", ""))) & set(re.findall(r"[a-z]{4,}", b.get("meaning", ""))):
        return True
    return not classical and x[0] == y[0]


def came_through(younger: str, route: str) -> bool:
    """Whether "from X, via Y" can only mean that Y is older than X. Otherwise the note may mean the reverse."""
    if younger in _ENGLISH_STAGE:
        return younger != "English" and bool(_TO_ENGLISH.search(route))
    if _LATIN_GREEK.search(younger):
        return "Latin" in younger and "Greek" in route
    return bool(_LATIN_GREEK.search(route))


_WORD_CLASSES = {"noun", "verb", "adjective", "adverb", "name", "surname", "term", "word", "phrase", "participle", "plural", "singular", "stem", "root", "form", "sense", "infinitive", "expression", "compound"}
_SIDE_BY_SIDE = {"Anglo-Norman", "Old French", "Middle French", "Old Northern French", "Norman", "Norwegian Bokmål", "Norwegian Nynorsk"}
_ASIDES = {"ultimately", "itself", "possibly", "perhaps", "probably", "originally", "likely", "eventually", "respectively", "also", "etc", "maybe", "apparently", "presumably", "however", "though", "thus", "hence", "whence", "cognate", "compare", "akin", "therefore", "borrowed", "inherited", "derived"}
FAMILIES_LOW = {f.lower() for f in FAMILIES}
_HOMOGRAPHS = {"a", "on", "in", "an", "is", "as", "to", "do", "so", "no", "her", "his", "for", "of", "or", "some", "more", "form", "word", "noun", "base", "here", "there", "one", "has", "had", "will", "can", "past", "over", "but", "under", "other", "such", "same", "first", "late", "than", "then", "most", "it", "at", "with", "from", "by", "he", "she", "we", "was", "name", "that", "this", "the", "any", "each", "back", "after", "both", "been", "be", "use"}
_ENGLISHY = re.compile(r"(?:^|\s)(?:\w+ing|\w+ness|\w+ment|\w+tion|\w+ed|\w+ly)$")
_COMMON_ENGLISH = set("""
imitation imitative onomatopoeic onomatopoeia sound sounds analogy scratch nothing something someone people person
man woman god goddess king queen place town city river island region village county house tree plant animal bird fish
initials letters letter surname english french latin greek german its their our your my old new high low great little
""".split())


def parse_note(text: str, word: str = "") -> dict[str, Any]:
    """Read a note. `steps` runs from the newest form to the oldest; `parts` is what the word was built from."""
    out: dict[str, Any] = {"steps": []}
    t = strip_tree(text)
    if not t:
        return out
    rd = _Reader(t)
    rd.word = word.lower()
    flat = rd.flat
    spans = sentences(flat)
    out["text"] = t

    for n, (s, e) in enumerate(spans[:4]):
        sent = flat[s:e]
        body_end = e - 1 if sent.endswith((".", "!", "?")) else e
        unsure = False
        pos = s
        dm = _DATE_CLAUSE_RX.match(sent)
        dated = False
        if dm and dm.end() < len(sent.rstrip(".")):
            pos = s + dm.end()
            dated = True
        if re.match(r"(?:The \w+ (?:is|was) )?(?:[Ff]irst |[Ee]arliest )?(?:[Aa]ttested|[Rr]ecorded)\b", sent):
            sc = re.search(r";\s+(?=(?:either )?(?:borrowed|inherited|derived|from|learned|probably|perhaps|possibly|ultimately)\b)", sent)
            if sc:
                pos = s + sc.end()
        # "Late Middle English x, from ..." / "First attested in 1340 as Middle English x, from ..."
        q = QUALIFIER.match(flat, pos)
        ln = match_language(flat, q.end())
        if ln and not re.match(r"\s*(?:$|(?:speakers?|slang|dialect|origin|word|term|for)\b)", flat[ln[1] : body_end]) and not flat[pos:].startswith("English"):
            rd.chain(pos, body_end, unsure, out)
            if out["steps"] or out.get("parts") or out.get("gap"):
                break
        b = _BLEND_RX.match(flat, pos, body_end)
        if b:
            p = rd.parts(b.end(), body_end, None, r"(?:\+|and|with|&)")
            if p:
                out["parts"] = p[0]
                k = b.group("k").lower()
                out["partsKind"] = "blend" if k in ("blend", "portmanteau", "merger") else "formed"
                out["partsUnsure"] = bool(b.group("h"))
            break
        r = _ENGLISH_REL_RX.match(flat, pos, body_end)
        if r and not re.match(r"(?:the\s+)?(?:%s)\b" % "|".join(sorted(map(re.escape, FAMILIES), key=len, reverse=True)), flat[r.end():]):
            f = None
            L = rd.languages(QUALIFIER.match(flat, r.end()).end(), body_end)
            rel = re.sub(r"^(?:an?|the)\s+", "", re.sub(rf"^{_HEDGE}\s+", "", r.group("rel"), flags=re.I).strip(), flags=re.I).lower() + " " + r.group("prep")
            at = L[2] if L else QUALIFIER.match(flat, r.end()).end()
            p = rd.parts(at, body_end, L[1] if L else None)
            if p:
                break
            f = rd.form(re.compile(r"\s*").match(flat, at).end(), body_end, True)
            if f and f[0].lower() in _WORD_CLASSES and re.search(r"\bthe\s+(?:\w+\s+)?$", flat[:f[1]]):
                f = None  # "back-formation from the plural"
            if f and not f[0].startswith("-") and not f[0].endswith("-") and re.match(r"\s*(?:$|[,;.⟦]|(?:from|and|in|by|with|which|used|due|under|after|influenced|via)\b)", flat[f[2] : body_end]):
                info, e2 = rd.brackets(f[2], body_end, f[0])
                step = {
                    "lang": lang_code(L[0][0]) if L else "en",
                    "langName": L[1] if L else "English",
                    "form": f[0], "at": rd.offs[f[1]], "relation": rel, **info,
                }
                if r.group("h"):
                    step["uncertain"] = True
                e2 = rd.variants(e2, body_end, info)
                if re.compile(r"\s+(?:or|and)\b").match(flat, e2, body_end):
                    step["uncertain"] = True
                    out["steps"].append(step)
                    break
                out["steps"].append(step)
                g = _GLUE_RX.match(flat, e2, body_end)
                if g and re.search(r"\b(?:via|through|by way of)\b", g.group(0)):
                    break
                if g:
                    sub: dict[str, Any] = {"steps": []}
                    rd.chain(g.end(), body_end, bool(step.get("uncertain") or g.group("h1") or g.group("h2") or g.group("unk")), sub)
                    if sub.get("parts"):
                        pass
                    out["steps"].extend(sub["steps"])
                    if sub.get("end"):
                        out["end"] = sub["end"]
            break
        m = _LEAD_RX.match(flat, pos, body_end)
        if m and not re.match(r"(?:the\s+)?(?:\d|c\.|ca\.|early|mid|late)[-\s\d]*(?:\d|centur)", flat[m.end() : body_end]):
            unsure = bool(m.group("h1") or m.group("h2") or m.group("h3") or m.group("unk"))
            if re.search(r"\bpartly\b", m.group(0), re.I):
                out["mixed"] = True
            about = (m.group("about") or m.group("abt2") or "").lower()
            am = re.search(r"\b(noun|verb|adjective|adverb|interjection|preposition|conjunction)\b", about)
            if am:
                out["about"] = am.group(1)
            before = len(out["steps"])
            rd.chain(m.end(), body_end, unsure, out)
            if len(out["steps"]) > before or out.get("parts") or out.get("end"):
                break
            break
        if re.match(_UNKNOWN + r"|(?:[Uu]ncertain|[Uu]nknown|[Oo]bscure|[Uu]nclear|[Oo]rigin (?:uncertain|unknown|obscure)|[Ee]tymology (?:uncertain|unknown|obscure))", sent, re.I):
            out["end"] = "unknown"
            break
        if not (_DATE_LEAD_RX.match(sent) or (len(sent) < 40 and not re.search(r"\b(?:[Aa]kin|[Cc]ognate|[Cc]ompare|[Rr]elated|[Dd]oublet|[Ss]ee)\b", sent)) or n == 0 and re.match(r"(?:Sense|Etymology)\b", sent)):
            break

    if not out["steps"] and not out.get("parts") and not out.get("end"):
        for s, e in spans[:4]:
            if re.match(r"(?:It is |The word is |Is )?" + _UNKNOWN + r"|(?:Uncertain|Unknown|Obscure|Unclear|(?:Origin|Etymology)(?: is)? (?:uncertain|unknown|obscure|unclear))\b", flat[s:e], re.I):
                out["end"] = "unknown"
                break

    # Modern parts ("equivalent to pretty + -ly") describe the word today, not its history.
    sm = _SURFACE_RX.search(flat)
    while sm:
        p = rd.parts(sm.end(), len(flat), None)
        if p:
            if "parts" not in out:
                out["parts"], out["partsKind"] = p[0], "surface"
            out["surface"] = p[0]
            break
        sm = _SURFACE_RX.search(flat, sm.end())

    if re.search(r"\band (?:partly|in part) (?:from|of|a|via|borrowed|inherited|derived)\b", flat):
        out["mixed"] = True
    out["doubt"] = note_doubt(t)
    return out


_TAIL_RX = re.compile(r"\b(?:Cognates?|Compare|Doublet|Displaced|Akin|Related|Not related|See also|See)\b")


def note_doubt(text: str) -> bool:
    """True when the note itself voices doubt about where the word comes from."""
    bare = re.sub(r"“[^“”]*(?:“[^“”]*”[^“”]*)*”", " ", text)
    cut = _TAIL_RX.search(bare)
    head = bare[: cut.start()] if cut and cut.start() > 12 else bare
    rest = bare[len(head):]
    head = re.sub(r"\bcould\b|\bmight\b(?=\s+be\s+used)|\b(?:may|might)\b(?!\s+(?:\w+ly\s+)?(?:be|have|come|derive|represent|also be|also have|reflect|originate|go back|stem))", " ", head)
    if DOUBT_RX.search(head):
        return True
    return bool(re.search(r"\b(?:origin|etymology|ultimately|further|derivation)\b[^.]{0,60}\b(?:uncertain|unknown|obscure|disputed|unclear|debated)\b|\b(?:uncertain|unknown|obscure|disputed|unclear)\s+(?:origin|etymology)\b", rest))


def lineage_from_note(text: str) -> dict[str, Any]:
    """The shape the app stores: oldest form first, internal fields removed."""
    got = parse_note(text)
    steps = []
    for st in reversed(got["steps"]):
        st = {k: v for k, v in st.items() if k != "at"}
        steps.append(st)
    return {**got, "lineage": steps}


__all__ = ["parse_note", "lineage_from_note", "note_doubt", "DOUBT_RX", "flatten", "sentences", "strip_tree", "CODE_TO_NAME"]
