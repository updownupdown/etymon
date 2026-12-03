# Next batch plan (written 2026-12-03, for Monday)

## Status (2026-12-03, cloud thread)

- Done and deployed: bundle v2 (tiers, accent-tagged IPA; v1 still loads),
  rule tiers in `pipeline/quality.py`, the spike's 20 roots shipped as the
  app's data via `upgrade_spike.py`, favourites (DB v2, export format 2),
  Report a problem, accent order in Settings, the Sounds tab with IPA chart
  and practice.
- Written, smoke-tested on a tiny synthetic dump, **not yet run on the real
  dump**: `pipeline/dump_index.py` and `pipeline/build.py` (steps 1.1-1.6,
  2's generated root table). Run steps: `pipeline/README.md`.
- Not done yet: Greek roots and English prefixes/suffixes found by rule
  (build.py finds Latin verbs only, plus the spike's 5 Greek roots);
  per-root bundle split if the full bundle is over ~3 MB; tapping IPA
  highlights the word's sounds (done) but sound cards don't yet appear in
  Today.

Asked by James on 2026-12-03: move the data script to the Wiktionary dump,
add a section that teaches the pronunciation notation, add favourites, and
structure the app so hand curation is avoided as much as possible. Read
`docs/data-spike.md` first for what the 20-root spike found.

Work in this order. Each step is one commit (or PR) that leaves CI green.

## 1. Pipeline on the dump (largest step)

Input: `pipeline/raw/dump/enwiktionary-latest-pages-articles.xml.bz2`
(1.7 GB, 2026-12-01, already on James's PC in WSL; git-ignored).

1. `pipeline/dump_index.py`: stream the bz2 XML once (no full unpack) and
   write `pipeline/raw/wikt.sqlite` with one row per page for the English,
   Latin and Ancient Greek sections only: `title, lang, wikitext, revid`.
   Also a `links` table built from etymology templates
   (`der/inh/bor/lbor/m/af/confix/etymon`): `(english_word, lang, term)`.
   This replaces the API's backlinks.
2. Refactor `wiktionary_spike.py` into `pipeline/build.py` reading from
   SQLite instead of the API; keep the parser functions and the API path
   only as a fallback for one-off checks.
3. Fixes found in the spike:
   - follow `{{etymon}}` links page to page to build chains (biography,
     vocabulary);
   - read `confix`/`af` items without hyphens (photograph);
   - pick the first non-obsolete, non-archaic sense as the main one;
   - dedupe repeated chain steps (portable > portable);
   - drop inflected forms that are separate lemmas (credited).
4. Part glosses from data, not my hand tables: gloss each English prefix /
   suffix from its own Wiktionary page (`-phone`, `re-`, `-ion`) and each
   Latin prefix from the Latin "+" components in the etymology. The tables
   in the script become a fallback only, and their use is counted.
5. Root table generated, not hand-picked (see step 2 below).
6. Output `public/data/bundle.json` (replaces the hand-written sample) and
   keep `data/report.json`. Bundle size check: split per root if over
   ~3 MB so the PWA still loads quickly offline.

Done when: one command rebuilds the full bundle offline from the dump in
under ~30 minutes, the validator passes, and the report lists recall
against the spike's hand list (target ≥ 85%).

## 2. No hand curation: quality by rule

Replaces the brief's "~250 reviewed roots, ~2,000 reviewed words" idea.

- **Root table by rule.** Candidate roots = every Latin / Greek lemma with
  English descendants. Score = number of _transparent_ descendants (root
  spelling visible in the word) weighted by word frequency (Zipf). The
  table is the top ~250 by score, grouped by origin; the root's meaning
  comes from the lemma's first gloss, its spellings from the transparent
  descendants. Prefixes and suffixes get the same treatment from the
  English affix pages.
- **Word quality tier, computed per word** (replaces `review:
reviewed/unreviewed` in `src/core/model.ts`):
  - `core`: transparent, Zipf ≥ the root's 10th-best, parts complete with
    a gloss for every part, clean definition;
  - `extra`: correct family member that fails one of those;
  - `hidden`: opaque (duke, spite) or flagged; shown only on the root page
    under "also from this root".
    Only `core` words count toward root completion; `completeAt` =
    min(8, number of core words).
- **Fixing errors without curating.** A "Report a problem" button on word
  pages stores a local flag (hides the word for you) and is included in
  export. Bugs found that way are fixed in the parser rules, not in a
  per-word overrides file. `data/overrides/` stays empty unless a rule
  can't express a fix.
- Update `docs/BRIEF.md` "Decisions so far" and `CLAUDE.md` constraints to
  match (they still say "one-time review of the root list").

Model change: bundle `version` 2; keep reading version 1 for the sample.

## 3. Pronunciation section (IPA)

The notation in the entries is the **International Phonetic Alphabet
(IPA)**, e.g. /ˈɛləkwənt/. New tab or Settings-linked screen "Sounds":

- A chart of the ~44 English sounds (consonants, short vowels, long vowels,
  diphthongs) plus stress ˈ ˌ, length ː, syllable dot and slashes vs
  brackets. Each symbol: a plain-English description ("th as in thin"),
  and 3 example words picked automatically from the bundle whose IPA
  contains that symbol, with the symbol highlighted.
- Audio by the browser's speech synthesis on the example word (no
  recordings to license). Symbols themselves aren't spoken.
- **Accents (James, 2026-12-03): Canadian first, then US, then UK, with a
  switch.** Wiktionary tags each `{{IPA|en|...|a=...}}` with an accent
  (`CA`/`Canada`, `GA`/`GenAm`/`US`, `RP`/`UK`, plus others). The pipeline
  keeps every variant: `ipa` becomes a list of `{accent, value}` (bundle v2).
  The word page shows the first available in the learner's order (default
  CA → US → UK), labelled with its accent, and lists the others under it.
  Settings has an accent-order picker; speech synthesis uses the matching
  voice (`en-CA`, `en-US`, `en-GB`) when the device has one. Canadian IPA is
  sparse on Wiktionary, so most words will fall back to US; the spike's
  report should count how often each accent is present.
- Practice: "Which word is /kənˈvɜːt/?" with four bundle words, scheduled
  like words (FSRS cards with id `ipa:<symbol>`).
- On word pages, tapping the IPA opens the Sounds chart with that word's
  symbols highlighted.
- Content: symbol descriptions are ~50 short lines written for the app
  (source `etymon`), the one small fixed table we accept.

## 4. Favourites

- Star button on word pages (and root pages for roots).
- IndexedDB: new `favourites` store, DB version bump with an upgrade step;
  included in export/import; old exports still import.
- Words screen: "Favourites" filter; Today can pull new words from
  favourites first.
- Tests: storage upgrade, export round trip.

## 5. Ship

Each step: `npm test`, `npm run typecheck`, `npm run build` locally (needs
Node ≥ 20 in WSL; WSL has 18.15, so upgrade first, e.g. with nvm), then
push to main, which deploys to GitHub Pages.

## Needed from James

1. ~~Node 20+ in WSL~~ Done 2026-12-03: Node 22 via nvm (`~/.nvm`).
   It loads only in interactive shells, so run commands with
   `wsl -e bash -lic '...'`; plain `bash -lc` still finds the old Node 18
   in /usr/local/bin. `npm ci && npm test` passes (26 tests).
2. **Allow pushes to main in auto mode** on his PC: it blocked
   `git push origin main` on 2026-12-03 even with permission given in chat.
   Adding a Bash allow rule for `git push` in Claude Code settings fixes
   it; otherwise work goes up as branches/PRs for him to merge.
3. ~~Accent order~~ Decided: Canada, then US, then UK, switchable (see 3).
4. ~~Drop the hand-reviewed core~~ Confirmed by James 2026-12-03: no hand
   review; use the rule-based tiers above.
