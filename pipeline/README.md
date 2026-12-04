# Data pipeline

Offline scripts that turn Wiktionary into the app's word data, typed by
`src/core/model.ts` and written by `pack.py` as a small
`public/data/index.json` (loaded at start) plus `public/data/words/<root>.json`
(full entries, loaded when a word is opened and precached for offline). Raw
dumps and the SQLite index live in `pipeline/raw/` (git-ignored); only the
bundle and `data/report.json` are committed.

| Script                | What it does                                                                                                                                                                                                                       |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `dump_index.py`       | Streams the Wiktionary dump once into `pipeline/raw/wikt.sqlite`: English, Latin and Ancient Greek sections, plus a `links` table of etymology terms (replaces the API's backlinks), following `{{etymon}}` chains.                |
| `build.py`            | Builds the bundle from SQLite: roots (the spike's 20 plus Latin verbs found by rule, top 250 by score), families, definitions, accent-tagged IPA, chains, word parts; then `quality.py`. Writes the bundle and `data/report.json`. |
| `quality.py`          | Rule-based tiers (core / extra / hidden), main sense first, family order, `completeAt`, root score. No hand review.                                                                                                                |
| `wiktionary_spike.py` | The original 20-root spike over the live API. Its parser functions are reused by `build.py`; the API path is only for one-off checks.                                                                                              |
| `upgrade_spike.py`    | Stopgap: turns the spike's bundle into bundle v2. Not needed once `build.py` has run.                                                                                                                                              |

## Run it on James's PC (WSL, `~/projects/etymon`)

The cloud can't reach Wiktionary, so the dump is processed locally. Python
3.8+ is enough; Node isn't needed for these steps.

```bash
cd ~/projects/etymon
git pull                                   # get these scripts
python3 -m pip install --user wordfreq     # frequency (Zipf); without it nothing reaches "core"

# 1. Index the dump (once per dump, ~15-30 min, ~1-2 GB SQLite)
python3 pipeline/dump_index.py pipeline/raw/dump/enwiktionary-latest-pages-articles.xml.bz2

# 2. Quick trial: 40 roots to a scratch file, check the summary it prints
python3 pipeline/build.py --roots 40 --candidates 60 --out /tmp/try --report /tmp/try-report.json

# 3. Full build (writes public/data/bundle.json and data/report.json)
python3 pipeline/build.py

# 4. Check and ship (Node 22 via nvm: use an interactive shell)
npm test && npm run build
git add -A public/data data/report.json
git commit -m "Bundle from the 2026-12-01 dump" && git push
```

What to look at in the printed summary: `recall_vs_spike_lists` (target
85% or more), `index_mb` (what loads at start; keep under ~1.5 MB, use `--roots 150` if
over) and `word_files_mb` (fetched as needed),
`tiers` (how many words are core), `validation_errors` (should be empty),
and the `ipa accent ...` counts (how often each accent is present).

Accuracy rules in `build.py` (no hand curation): only "derived terms" of a
lemma join its family ("related terms" lists look-alikes); a stem-only match
needs 4+ letters unless the term is a plain verb form; automatic roots keep
only the spellings English words actually show; roots whose families mostly
overlap are merged; `-ly`/`-ness` derivatives of a family word aren't core.
`data/report.json` lists, per root, its spellings and the Latin/Greek term
each word matched on, which is where to look when a word is in the wrong
family.

If something looks wrong, fix the rule in `build.py` / `quality.py` and
rerun step 3 only; step 1 doesn't need repeating until a new dump.
`data/overrides/hidden.txt` (one word per line) hides words a rule can't
catch; keep it near empty.

Every value written to the bundle carries a `Source`; Wiktionary text is
CC BY-SA 4.0 and credited per page and revision.
