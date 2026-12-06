# Etymon

An installable Progressive Web App (PWA) for deeply exploring the English language—vocabulary, etymology constellations, IPA pronunciation, and spaced-repetition mastery—built from pre-compiled English Wiktionary data and deployed statically to GitHub Pages.

## Highlights

- **28,000+ English Lemmas & 1,700+ Root Constellations** — Compiled ahead of time from [Kaikki.org](https://kaikki.org/) (`wiktextract` structured Wiktionary JSONL dumps), so the app never hammers live Wiktionary pages.
- **Interactive SVG Etymology Constellations** — Pan, zoom, and traverse historical word families from Proto-Indo-European, Latin, Ancient Greek, Old English, Old French, and Old Norse down to Modern English cousins, with **Fog-of-War mastery illumination**.
- **Interactive IPA Studio & Phoneme Lab** — Side-by-side US/UK IPA transcriptions, Wikimedia Commons audio playback (with Web Speech offline fallback), clickable IPA symbols explaining tongue placement and stress, and an IPA Quick Drill.
- **FSRS Spaced Repetition (`ts-fsrs`)** — Local-first scheduling stored in IndexedDB with multi-angle cards (*Meaning & Nuance*, *Root Detective*, *IPA Decode*, *Smart Mix*) and JSON backup/restore.
- **Daily Rituals & Root Kinship Puzzles** — Deterministic *Etymon of the Day*, curated learning tracks (including *Etymological Doublets* and *Precision & Rhetoric*), and ~96 interactive *Root Kinship* puzzles.
- **Offline-Ready PWA** — Installable on desktop, iOS, and Android, with automatic shard caching and a one-click **Full Offline Pack** downloader.

## Local Development

```bash
npm install
# Build the lexicon from Kaikki.org Wiktionary dump (cached under scripts/etl/.cache/)
npm run data:full
# Start local dev server
npm run dev
```

## GitHub Actions & Deployment

1. **[`.github/workflows/data-refresh.yml`](.github/workflows/data-refresh.yml)** runs monthly (or manually via *Run workflow*) to compile the latest Kaikki.org Wiktionary dump into `lexicon-bundle.tar.gz` and publish it to the `lexicon-latest` GitHub Release.
2. **[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)** runs on every push to `main`, fetches `lexicon-bundle.tar.gz` (or builds fresh if absent), builds the Vite PWA with `VITE_BASE_PATH=/etymon/`, and deploys to GitHub Pages.

## Data License & Attribution

Lexicon entries, IPA transcriptions, and etymologies are derived from English Wiktionary via [Kaikki.org](https://kaikki.org/) (`wiktextract`), licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
