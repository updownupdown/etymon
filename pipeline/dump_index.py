"""Index the Wiktionary dump into SQLite, once (docs/PLAN-next.md step 1.1).

    python3 pipeline/dump_index.py [path/to/enwiktionary-...-pages-articles.xml.bz2]

Default input: pipeline/raw/dump/enwiktionary-latest-pages-articles.xml.bz2
Output:        pipeline/raw/wikt.sqlite  (git-ignored; rebuilt from scratch)

Streams the bz2 XML (no full unpack) and keeps, for main-namespace pages:

- pages(title, lang, wikitext, revid): the English, Latin and Ancient Greek
  sections only. English pages are kept when the title is a single
  lower-case word or affix (eloquent, -graph, tele-) and the section has a
  definition that isn't just "plural of" etc. Latin/Greek pages are kept
  when they have such a definition too (inflected forms are dropped).
- links(word, lang, term, norm): every Latin / Greek / English-affix term
  named in an English etymology (der, inh, bor, lbor, m, af, confix,
  etymon ...). `norm` is the term without macrons, accents or hyphens.
  This replaces the API's backlinks.

Python 3.8+, standard library only. Takes roughly 15-30 minutes for the
1.7 GB dump; progress prints every 200,000 pages.
"""
from __future__ import annotations

import bz2
import re
import sqlite3
import sys
import time
import xml.etree.ElementTree as ET
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import wiktionary_spike as ws  # noqa: E402  (parser helpers only; no network use here)

HERE = Path(__file__).resolve().parent
DEFAULT_DUMP = HERE / "raw" / "dump" / "enwiktionary-latest-pages-articles.xml.bz2"
DB = HERE / "raw" / "wikt.sqlite"

LANGS = {"English": "en", "Latin": "la", "Ancient Greek": "grc"}
EN_TITLE = re.compile(r"^-?[a-z]+-?$")
DEF_LINE = re.compile(r"^# (?!\{\{(?:rfdef|defn)\b)(.+)$", re.M)


def has_real_definition(section: str) -> bool:
    """True when at least one definition line isn't a form-of template."""
    for m in DEF_LINE.finditer(section):
        if not ws.FORM_OF.search(m.group(1)):
            return True
    return False


def english_links(title: str, eng: str):
    """(lang, term) pairs named in the English etymologies."""
    out = set()
    for ety, _body in ws.etymology_blocks(eng):
        if not ety:
            continue
        for lang, term, _gloss, name, _start in ws.ety_terms(ety):
            term = (term or "").strip()
            if not term:
                continue
            if lang == "en" and name != "affix":
                continue
            if lang != "en" and lang not in ws.SOURCE_LANGS:
                continue
            out.add((lang, term))
    return out


NAMES = {v: k for k, v in LANGS.items()}


def etymon_items(text, lang):
    out = []
    for name, pos, named, _ in ws.templates(text):
        if name == "etymon" and pos and pos[0] == lang:
            for item in pos[1:]:
                if not item or item.startswith(":") or "=" in item:
                    continue  # operator (:bor, :af) or named parameter
                lg, term = item.split(":", 1) if ":" in item else (lang, item)
                term, mods = ws.strip_inline(term)
                out.append((lg, term, mods.get("t", "")))
    return out


def follow_etymon(con, ety, depth=5):
    """Terms reached by following {{etymon}} links page to page, nearest first."""
    out, seen = [], set()
    frontier = etymon_items(ety, "en")
    while frontier and depth > 0:
        nxt = []
        for lg, term, gloss in frontier:
            if (lg, term) in seen:
                continue
            seen.add((lg, term))
            out.append((lg, term, gloss))
            code = "grc" if lg.startswith("grc") else "la" if lg in ws.SOURCE_LANGS else lg
            rows = con.execute("SELECT wikitext FROM pages WHERE title = ? AND lang = ?",
                               (ws.entry_name(lg, term), code)).fetchall()
            for (body,) in rows:
                nxt += etymon_items(body, code)
        frontier = nxt
        depth -= 1
    return out


def add_etymon_links(con):
    """Second pass: English words written with {{etymon}} also link the terms it leads to."""
    rows = con.execute("SELECT title, wikitext FROM pages WHERE lang = 'en' AND wikitext LIKE '%{{etymon|en|%'")
    batch = []
    for title, body in rows.fetchall():
        for lg, term, _g in follow_etymon(con, body):
            if lg in ws.SOURCE_LANGS or lg == "en":
                batch.append((title, lg, term, norm_term(lg, term)))
    con.executemany("INSERT INTO links VALUES (?,?,?,?)", batch)
    return len(batch)


def norm_term(lang: str, term: str) -> str:
    if lang == "en":
        return term.lower()
    return ws.norm(lang, term)


def schema(con: sqlite3.Connection):
    con.executescript(
        """
        DROP TABLE IF EXISTS pages;
        DROP TABLE IF EXISTS links;
        DROP TABLE IF EXISTS meta;
        CREATE TABLE pages (title TEXT, lang TEXT, wikitext TEXT, revid INTEGER,
                            PRIMARY KEY (title, lang));
        CREATE TABLE links (word TEXT, lang TEXT, term TEXT, norm TEXT);
        CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);
        """
    )


def index(dump: Path, db: Path = DB):
    db.parent.mkdir(parents=True, exist_ok=True)
    tmp = db.with_suffix(".tmp")
    if tmp.exists():
        tmp.unlink()
    con = sqlite3.connect(tmp)
    con.execute("PRAGMA journal_mode=OFF")
    con.execute("PRAGMA synchronous=OFF")
    schema(con)

    t0 = time.time()
    seen = kept = nlinks = 0
    pages_batch, links_batch = [], []
    ns_tag = None
    with bz2.open(dump, "rb") as f:
        for event, el in ET.iterparse(f, events=("end",)):
            tag = el.tag.rsplit("}", 1)[-1]
            if tag != "page":
                continue
            if ns_tag is None:
                ns_tag = el.tag[: -len("page")]
            seen += 1
            if el.findtext(ns_tag + "ns") == "0":
                title = el.findtext(ns_tag + "title") or ""
                rev = el.find(ns_tag + "revision")
                revid = int(rev.findtext(ns_tag + "id") or 0) if rev is not None else 0
                text = (rev.findtext(ns_tag + "text") or "") if rev is not None else ""
                for name, code in LANGS.items():
                    if f"=={name}==" not in text:
                        continue
                    if code == "en" and not EN_TITLE.match(title):
                        continue
                    sec = ws.lang_section(text, name)
                    if not sec or not has_real_definition(sec):
                        continue
                    pages_batch.append((title, code, sec, revid))
                    kept += 1
                    if code == "en":
                        for lang, term in english_links(title, sec):
                            links_batch.append((title, lang, term, norm_term(lang, term)))
            el.clear()
            if len(pages_batch) >= 5000:
                con.executemany("INSERT OR REPLACE INTO pages VALUES (?,?,?,?)", pages_batch)
                con.executemany("INSERT INTO links VALUES (?,?,?,?)", links_batch)
                nlinks += len(links_batch)
                pages_batch, links_batch = [], []
            if seen % 200_000 == 0:
                print(f"{seen:>9,} pages read, {kept:,} sections kept, {time.time() - t0:,.0f}s", flush=True)

    con.executemany("INSERT OR REPLACE INTO pages VALUES (?,?,?,?)", pages_batch)
    con.executemany("INSERT INTO links VALUES (?,?,?,?)", links_batch)
    nlinks += len(links_batch)
    print("indexing tables...", flush=True)
    con.executescript(
        """
        CREATE INDEX links_norm ON links (lang, norm);
        CREATE INDEX links_word ON links (word);
        CREATE INDEX pages_lang ON pages (lang);
        """
    )
    print("following {{etymon}} links...", flush=True)
    nlinks += add_etymon_links(con)
    con.executemany(
        "INSERT INTO meta VALUES (?,?)",
        [("dump", dump.name), ("dump_mtime", time.strftime("%Y-%m-%d", time.localtime(dump.stat().st_mtime))),
         ("indexed", time.strftime("%Y-%m-%d"))],
    )
    con.commit()
    con.close()
    tmp.replace(db)
    print(f"done: {seen:,} pages, {kept:,} sections, {nlinks:,} links in {time.time() - t0:,.0f}s -> {db}")


if __name__ == "__main__":
    index(Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_DUMP)
