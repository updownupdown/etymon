# Etymon — notes for agents

Read `docs/BRIEF.md` first. It holds the concept, the existing apps and the
gap, the core loop, a description of each mocked-up screen, data sources and
licences, the proposed tech approach, open questions and first milestones.

The groundwork is in (app shell, data types, storage, scheduler, CI and
deploy). Product goals are still being settled with the owner: check the
brief's "Decisions so far" and open questions before building features.

## Constraints already decided

- Etymology is the learning method; progress is by root family, shown as a
  root table to complete.
- Content comes from open data (Wiktionary, WordNet) and rules. No hand
  review: quality tiers (core / extra / hidden) are computed by rule in
  `pipeline/quality.py`; fix errors in the rules, not per word.
- Pronunciation: keep every accent; show Canadian, then US, then UK by
  default (switchable).
- Never copy Etymonline text (copyrighted); link to it.
- Every word, definition and example shown records its source; Wiktionary
  content is CC BY-SA 4.0 and must be credited.
- Web app, phone-first, local-first storage.

## Code layout

- `src/app/` — React screens and the hash router (`#/root/loqu`), so deep
  links work on GitHub Pages.
- `src/core/` — framework-free logic: `model.ts` (content types),
  `sources.ts` (attribution), `scheduler.ts` (FSRS via ts-fsrs),
  `storage.ts` (IndexedDB via idb, export/import).
- `pipeline/` — offline data scripts (`dump_index.py`, `build.py`,
  `quality.py`; see `pipeline/README.md`); `data/` — report + overrides.
- Served under `/etymon/` (see `base` in `vite.config.ts`).

## Commands

`npm test`, `npm run typecheck`, `npm run build`, `npm run format`. CI runs
all of these; pushing to `main` deploys to GitHub Pages.

## Conventions

- Keep `src/core/` free of React so it stays unit-testable.
- Never show content without a `Source`; non-core words say why they don't
  count.
- Learner data lives only in IndexedDB; any schema change bumps the DB
  version with an upgrade step and keeps old exports importable.

## Design

- Type: **Outfit** for the interface (chrome, labels, definitions);
  **Newsreader** (serif) for words in use: headwords, word lists, word
  parts, example sentences, etymology forms. Both self-hosted via
  `@fontsource-variable` so they work offline.
- Icons: `lucide-react`. Settings uses `Settings2` (the two-slider icon),
  never the gear.
- Colours are CSS tokens in `src/styles.css`, with a dark theme.
- Keep the UI polished: 44px touch targets, cards for sections, the
  prefix/root/suffix colours for word parts everywhere.
- Updates: the service worker uses `registerType: "prompt"`; a new version
  waits until the learner reloads from the banner or Settings
  (`src/app/pwa.ts`).
