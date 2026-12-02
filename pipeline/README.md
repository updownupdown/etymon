# Data pipeline

Offline scripts that turn open data into the app's bundle (`data/`), typed
by `src/core/model.ts`. Raw dumps go in `pipeline/raw/` (git-ignored); only
the generated bundle is committed.

Planned inputs:

- Wiktionary, via a pre-parsed extract (e.g. kaikki.org's wiktextract JSON)
  — definitions, IPA, etymologies, root categories. CC BY-SA 4.0.
- WordNet or Open English WordNet — senses, synonyms, related forms.
- A word-frequency list (Zipf scores) — teaching order and difficulty.
- `data/overrides/` — the one-time hand review of the core roots and their
  word parts.

Every value written to the bundle carries a `Source` (see
`src/core/sources.ts`); the bundle validator should fail on any that don't.

First job (brief milestone 1): extract 20 root families and measure how
clean the word parts and etymologies are.
