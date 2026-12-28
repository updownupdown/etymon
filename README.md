# Etymon

An installable Progressive Web App (PWA) for deeply exploring the English language—vocabulary, etymology constellations, IPA pronunciation, and spaced-repetition mastery—built from pre-compiled English Wiktionary data and deployed statically to GitHub Pages.

## Highlights

- **About 47,000 words** compiled ahead of time from [Kaikki.org](https://kaikki.org/) (structured Wiktionary dumps), so the app never touches live Wiktionary pages. Other forms and common misspellings ("cajoled", "children", "recieve") lead to the right page.
- **Origins read from the word's own note.** Every stage in an origin line is found in that note, in the note's order. Doubt in the note shows as "possibly", separate origins of one spelling stay apart, and a blank beats a guess.
- **Root families** grouped from those same lines, with an interactive tree.
- **Sounds:** US and UK transcriptions, recordings from Wikimedia Commons, and a guide to the symbols.
- **Practice** with spaced repetition (`ts-fsrs`), stored on the device, with backup and restore.
- **Works offline** once installed, with an optional full offline pack.

## Local Development

```bash
npm install
# Build the lexicon from Kaikki.org Wiktionary dump (cached under scripts/etl/.cache/)
npm run data:full
# Start local dev server
npm run dev
```

## How the word data is built and checked

| Step | File |
| --- | --- |
| Read the dump, keep separate origins apart, collect other forms | `scripts/etl/build_lexicon.py` |
| Read each origin note into stages, parts and doubt | `scripts/etl/origins.py` |
| Work out lines, parts, dates, families and relatives | `scripts/etl/derive.py`, `scripts/etl/build_enrichments.py` |
| Check all of it again, with separate code | `scripts/etl/check_data.py` |

`check_data.py` stops the build when, for example, a stage isn't in the word's note, a cognate is read as an ancestor, doubt isn't shown, a date has no source, a word page would disappear, or one of the well-known origins in `known_origins.json` comes out differently. Add a word there whenever a wrong origin is found.

A word joins a family only when its own note names the family's root, or when a person has read each step from its note to that root. Those steps are in `scripts/etl/family_links.json`, listed for the very words they were read for, together with look-alikes to keep apart and wrong families that must not come back. The build stops when a family breaks this or contradicts the word's own origin. After new word data, `python3 scripts/etl/review_links.py public/data` lists the steps nobody has read yet; they are left out until someone adds them.

A spelling can be an everyday form of one word and a rare word of its own: “made” is a past form of make, and once in a while a grub. `src/data/everyday-forms.json` lists the ones that lead to the word people mean, each read by a person; the rare word keeps a page at the same address with `~` after it, one tap away. `scripts/check_everyday_forms.py` checks the list and, with `--unread`, names new candidates after a refresh.

The Letters and Meanings tabs on a word page, and a few of the sentences on why a word is the way it is, are written by hand in `src/data/insights.json`. Each entry names at least two sources, and `scripts/check_insights.py` stops the build when an entry doesn't fit the word data.

The answers in Cognate Detective, Register Ladder, Word Forge, Root Connections and Root Kinship are lists in `src/data/games/`, read one by one against the words’ notes, and against other dictionaries for the false friends and the ladder. `scripts/check_games.py` stops the build when an answer doesn’t fit the word data or when another choice on the screen would be just as right.

1. **[`check-data.yml`](.github/workflows/check-data.yml)** builds and checks the data on branches that change the build. It touches neither the release nor the site.
2. **[`data-refresh.yml`](.github/workflows/data-refresh.yml)** runs monthly (or by hand), checks the new data, keeps the old bundle as `lexicon-bundle-previous.tar.gz`, and publishes the new one to the `lexicon-latest` release.
3. **[`deploy.yml`](.github/workflows/deploy.yml)** runs on every push to `main`. It fetches that bundle, works the origins out again, checks them, builds the app and publishes it.

To put the previous data back, download `lexicon-bundle-previous.tar.gz` from the release, upload it again as `lexicon-bundle.tar.gz`, and run the deploy workflow.

## Data License & Attribution

Lexicon entries, IPA transcriptions, and etymologies are derived from English Wiktionary via [Kaikki.org](https://kaikki.org/) (`wiktextract`), licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
