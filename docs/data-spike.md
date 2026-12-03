# Data spike: 20 root families from Wiktionary (2026-12-03)

Brief milestone 1. Script: `pipeline/wiktionary_spike.py`. Output:
`data/wiktionary-spike/bundle.json` (app format, passes the bundle
validator) and `report.json` (per-root numbers, misses, rejected candidates).
Run live against the Wiktionary API: about 3,400 requests over two runs, one a
second, cached in `pipeline/raw/`.

## How families are found

For each root: read the Latin/Greek lemma page (`loquor`), collect the
lemma plus the Latin terms it lists as derived/related, add their
infinitive pages (`vertere`), and for Greek roots the English
combining-form pages (`-graph`, `-phone`, `-pathy`). List pages linking to
any of those, keep English lemmas, and keep a word only if its English
etymology names one of the terms in a Latin/Greek template, or one of the
English affixes. Linking from translations or "related terms" is not enough.

## Results

|                                                          |                                                   |
| -------------------------------------------------------- | ------------------------------------------------- |
| Roots                                                    | 20 (15 Latin, 5 Greek)                            |
| Words kept                                               | 1,192 (single, lower-case words only)             |
| Recall against a hand list of 214 well-known members     | 168 (79%); Latin 80%, Greek 71%                   |
| "Core" words (Zipf ≥ 3 and the root spelling is visible) | 230, about 11 a root                              |
| With IPA                                                 | 51% (common words nearly all have it)             |
| With an etymology chain                                  | 65%                                               |
| With a Wiktionary usage example                          | 21%                                               |
| Word parts from Wiktionary's English affix templates     | 42%                                               |
| Word parts split by rule                                 | 50%; 62% of all words split with no unknown piece |
| Definitions with a leftover template we couldn't render  | 7%                                                |

Family sizes are very uneven: `graph` has 326 members (mostly technical
-graphy words), `loqu` 50 but only one at Zipf ≥ 3. The core cut needs to be
"top N by frequency" per root, not a fixed Zipf threshold.

## Accuracy (spot check of 38 random core words, two per root)

- **Family membership: right in all 38.** Wiktionary's etymologies are
  reliable for whether a word comes from the root. Across the whole set the
  only clear errors seen were `mutual`/`mute`/`mutate` under _mitt_ (via
  _mūtuus_, which the _mitto_ page lists as related) and `cinema` under
  _graph_ (via _cinématographe_).
- **Opaque members are the bigger issue.** 106 words are true descendants
  where the root can't be seen: duke, mass, mess, spite, train, treat,
  portrait, crony, crontab. They're correct but useless for "meaning from
  parts". Rule used here: a word counts toward a root only if one of the
  root's spellings appears in it; the rest are listed last.
- **Definitions: good.** Clean, readable text in nearly all cases. Problems:
  the first sense is sometimes obsolete (_abrupt_: "broken away"), and a few
  lose words where a template wasn't rendered (_empathy_).
- **Word parts: the weak spot, as expected.** Splits are usually right
  (con + vert, inter + locut + or) but glosses are often missing when they
  come from English affix templates (tele + phone with no glosses), some
  splits stop at an English base word (describe + tion), and _in-_ can't be
  told apart (into vs not) without the Latin source.
- **Etymology chains: usable after cleanup.** Order and languages are right;
  some steps repeat the same spelling (portable > portable > portable) and
  words built in English (telephone) have no chain.

## Misses worth knowing

- Words whose Latin source isn't on the lemma page's lists (_circumlocution_
  via _circumlocūtiō_, _vocabulary_, _verdict_ via Anglo-Norman,
  _anniversary_).
- English-made compounds: _photograph_ is written `{{confix|en|photo|graph}}`
  with no hyphens, which the affix match doesn't read yet (easy fix).
- **The new `{{etymon}}` template.** A growing number of entries
  (_biography_, _vocabulary_) hold only
  `{{etymon|en|:bor|la-new:biographia|text=++}}`: the visible chain is
  assembled by Wiktionary from the linked pages and isn't in the word's own
  wikitext. Getting those chains means following the links page to page,
  which is easy from the dump and slow over the API.

## What this means for overrides

Family membership and definitions can come straight from Wiktionary. The
hand review should focus on (1) choosing the 6–10 teaching words per root
from the transparent, frequent members, and (2) word parts and their
glosses for those words, which is roughly 2,000 small edits for the full
core. Everything else can stay labelled unreviewed.

## Next

The full run should read the wikitext dump
(`enwiktionary-latest-pages-articles.xml.bz2`, 1.7 GB, already downloaded
into `pipeline/raw/dump/`) instead of the API; the same parser applies.
