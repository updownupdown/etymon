# Etymon — project brief

Etymon is a vocabulary builder web app where **etymology is the learning
method, not trivia**. You learn English words through the roots they share,
one root family at a time, and fill in a table of roots until the set is
complete. Words you meet in your own reading feed into the same loop.

This brief is the starting point for refining the concept. Nothing here is
final; the open questions at the end come first.

Mockups (six phone screens):
https://claude.ai/artifact/K467NfUd8KEQNt7z9vbqyS — each screen is also
described in words below, since an agent can't open that link.

## Decisions so far (2026-12-02)

- **Name:** Etymon (a word's original form). Renamed from Wordkin.
- **Shape (confirmed 2026-12-02): explore and collect.** The
  word-tree encyclopedia stays in full: every word and root page is
  browsable and linked. Anything you look up or capture can be added to your
  words and files into its root family; a short daily review (spaced
  repetition) makes it stick; the root table is the measurable goal. The
  "root of the week" becomes a suggestion for days with no reading.
- **Progress (proposed):** a word is _known_ after a correct review at an
  interval of three weeks or more plus a correct "meaning from parts"
  answer; a root is _complete_ when 6–10 of its most frequent members are
  known.
- **Content tiers (decided 2026-12-03): by rule, no hand review.** Each
  word gets a tier computed in the pipeline (`pipeline/quality.py`): _core_
  (root visible in the word, among the root's most frequent members, parts
  all glossed, clean definition) counts toward progress; _extra_ is shown
  but doesn't count; _hidden_ (opaque, e.g. duke) is listed only under
  "also from this root". The root table is generated and scored, not
  hand-picked. Errors are fixed in the rules; learners can "Report a
  problem", which hides the word for them and travels with their export.
  The app never invents an etymology.
- **Pronunciation (decided 2026-12-03):** every accent Wiktionary gives is
  kept; the app shows Canadian first, then US, then UK, switchable in
  Settings, with the others listed. A Sounds tab teaches the IPA.
- **Favourites (2026-12-03):** star words and roots; Today offers starred
  words first.
- **Hosting:** GitHub Pages via a custom Actions workflow, no custom domain
  (served at `/etymon/`).

---

## 1. Why this project

Lessons from earlier projects, which this design is built around:

- **Projects that lasted had a finite set to complete** (Solitarius's games,
  Atomos's 118 elements, the braille cells). Projects without edges or that
  needed endless hand-made content (the Wikipedia knowledge games, Firmament,
  Tiercel) went stale.
- **The effort goes into craft, not content.** Content should come from open
  data and rules; the interesting work is the engineering (scheduling,
  morpheme parsing, question generation).
- **A real-world pull keeps it alive.** The braille app works because there
  are braille books to read. Here, words come from what you actually read.
- **Recent wins solved a personal need** (the recipes app). This is a tool
  the owner will use daily, not a demo.

## 2. What already exists, and the gap

| App                                          | What it does well                                                                    | What's missing for this idea                                                |
| -------------------------------------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| [Membean](https://membean.com)               | Roots-centred teaching (close to 1,000 roots), spaced repetition, a calibration quiz | Sold to schools, calibrated for grades 6–12; not a self-directed adult tool |
| [Vocabulary.com](https://www.vocabulary.com) | Strong adaptive engine (item response theory + spaced repetition), points and badges | Etymology is a side note                                                    |
| [WordUp](https://www.wordupapp.co)           | Aimed at English learners; AI images, movie examples                                 | Reviewers mention weak motivation; no etymology focus                       |
| Etymonline app                               | The well-known dictionary of word origins                                            | No learning loop at all                                                     |
| Etymology Explorer                           | Visual map of a word's origins, links between related words                          | Reference, not learning                                                     |
| Word Radicals                                | Etymology chains, morpheme breakdowns, classical lexicons                            | Reference, not learning                                                     |

**The gap:** an adult, self-directed app that teaches _through_ roots, shows
the whole set so it can be completed, and pulls in words from your own books.

## 3. The core loop

- **Unit of progress = a root family.** Each week (or at your own pace) you
  work through one root, e.g. _loqu · locut_ "speak": eloquent, loquacious,
  circumlocution, soliloquy, interlocutor, colloquial, ventriloquist,
  obloquy, elocution.
- **A daily session (~8 minutes)** mixes three things:
  1. 2–3 new words from the current family,
  2. reviews due, scheduled by spaced repetition,
  3. words you captured from your reading.
- **The completionist layer is the root table**: a few hundred core Latin,
  Greek and Old English roots plus the main prefixes and suffixes, shown as
  tiles that fill in as you learn their families (complete / most / started /
  not yet). Learning a word can unlock new roots (learning _soliloquy_
  unlocks _soli_ "alone").

## 4. Screens (as mocked up)

1. **Today** — date and streak; a dark card for this week's root with its
   meaning, family members as chips (learned ones marked), and progress
   ("2 of 9 family members learned"); the session plan (new words, reviews
   due, words from your reading); a "Start session" button; bottom navigation
   Today · Roots · Words · Capture.
2. **Word page** (_circumlocution_) — headword, IPA, part of speech, audio
   button; **word parts** as three colour-coded tiles (prefix teal _circum_
   "around", root indigo _locut_ "speak", suffix amber _ion_ "the act of")
   with the literal reading "speaking around" something; plain definition;
   an example sentence; **"How it reached English"** as a vertical timeline
   (Greek _periphrasis_ → Latin _circumlocūtiō_, built to translate it →
   English); related words (its Greek twin _periphrasis_, family members,
   an opposite).
3. **Root family** (_loqu · locut_) — the root, meaning and a short note on
   its two spellings (from _loquī_ and its past participle _locūtus_);
   progress bar; every family member with its parts coloured inline, a
   one-line gloss and a status (learned / learning / not yet); "other roots
   about speech" (dict, voc, phon).
4. **Practice: meaning from parts** — "You know _loqu_. What does this word
   most likely mean?" The new word _soliloquy_ shown in coloured parts with
   _soli = ?_; four options; feedback after answering ("soli- means alone,
   as in solo and solitary — root unlocked").
5. **Capture** — enter a word met while reading, the sentence, the book and
   page; the app shows the definition and parts (_obdurate_: ob "against" +
   dur "hard" + ate) and any root it unlocks; the sentence becomes the
   word's first example.
6. **Root table** — filter by Latin / Greek / Old English / prefixes /
   suffixes; a 4-column grid of root tiles with fill states and counts; a
   legend; "Next up" suggestion.

Visual direction in the mockups (provisional): cool paper (#F6F7F9), ink
(#161A22), indigo accent (#3D4DB7); prefix teal, root indigo, suffix amber;
Bricolage Grotesque for headwords, Inter for text.

## 5. Practice types

- **Meaning from parts** — infer an unseen word from roots you know (the
  signature exercise).
- **Fill the sentence** — choose the word that completes it.
- **Right or wrong usage** — judge whether a sentence uses the word correctly.
- **Family odd one out** — spot the word that doesn't share the root
  (watch for look-alikes from different roots).
- **Confusables** — flout/flaunt, affect/effect.
- **Write your own sentence** — self-graded, saved as an example.
- **Spell from definition** — optional, for words you want to own fully.

All generated by rule from parts, definitions and examples; no hand-written
questions.

## 6. Data sources and licensing

| Source                                                 | Used for                                                                                           | Licence / obligation                                                                                         |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Wiktionary (dumps or parsed datasets)                  | Definitions, etymologies, pronunciations (IPA), quotations, "terms derived from root X" categories | CC BY-SA 4.0 — credit, link, share derived text alike                                                        |
| [etymology-db](https://github.com/droher/etymology-db) | Parsed Wiktionary etymology relations as a starting point                                          | Apache-2.0 code; data from Wiktionary; its author notes the parsing isn't validated, so check anything shown |
| WordNet                                                | Senses, synonyms, antonyms, related forms                                                          | Princeton WordNet licence (permissive, credit)                                                               |
| Word-frequency lists                                   | Difficulty ordering, which words to teach first                                                    | Pick an openly licensed list                                                                                 |
| Your own captured sentences                            | Examples                                                                                           | Yours                                                                                                        |

**Don't copy Etymonline's text** — it's copyrighted. Link to it from the
word page instead. Example sentences in the app should be Wiktionary
quotations, captured sentences, or written for the app — never invented and
attributed to a real source.

## 7. Keeping curation bounded

The knowledge games failed partly because they needed endless hand-curation.
Here the curated part is small and finite:

- **Nothing is reviewed by hand** (decided 2026-12-03). The root list is
  generated and scored; word quality tiers are computed by rule; fixes go
  into the rules. `data/overrides/hidden.txt` exists only for errors a rule
  can't express.
- **Generated:** everything else — word pages from data, questions from rules,
  difficulty from frequency.
- **Grown by use:** captured words and their sentences.

## 8. Technical approach (proposed, to confirm)

- Web app, phone-first, installable (PWA), works offline; TypeScript + Vite;
  GitHub Pages via GitHub Actions (same pattern as the other projects).
- **Data pipeline** (offline scripts) turns Wiktionary/WordNet data into a
  compact bundle: roots, families, word entries, parts, etymology chains.
  Only the generated bundle is committed, not raw dumps.
- **Morpheme segmentation**: from Wiktionary's structured etymology templates
  (prefix/suffix/affix/compound) where present; a small hand-checked
  override file for the core roots' families.
- **Scheduler**: a modern spaced-repetition algorithm (e.g. FSRS) with
  per-card state; unit-tested.
- **Storage**: local-first in the browser, with export/import. Optional sync
  later — possibly the same Google Drive approach as the recipes app, which
  worked well.
- **Tests**: scheduler, segmentation, question generators, data validity
  (every word shown has a source).

Suggested layout:

```
app/        screens: today, word, root, practice, capture, table
core/       scheduler, session builder, question generators, storage
data/       generated bundle (roots, families, words) + overrides
pipeline/   scripts: Wiktionary/WordNet → bundle
docs/       this brief, design notes
```

## 9. Open questions (settle these first)

- [ ] Which roots make the core table, and how many? (Membean teaches close
      to 1,000; a first table of 150–300 may feel more completable.)
- [ ] Is the pace a root per week, or self-paced with a suggested order?
- [ ] What counts as "knowing" a word: n successful reviews, or passing
      several practice types?
- [ ] How are Germanic/Old English words handled? Many common words don't
      decompose into Latin/Greek parts.
- [ ] Capture: typing only, or photo + text recognition from a book page?
- [ ] How much etymology depth on the word page: one chain, or branching
      cognates in other languages?
- [ ] Audio: browser speech synthesis vs recorded pronunciations (licensing).
- [ ] Look and feel: confirm or replace the provisional visual direction.

## 10. First milestones

1. **Data spike:** extract 20 root families from Wiktionary and check how
   clean the parts and etymologies are. This decides how much override data
   is needed.
2. **Word page + root page** rendering from the generated bundle.
3. **Scheduler + session builder** with two practice types (meaning from
   parts, fill the sentence).
4. **Capture** flow.
5. **Root table** and progress.
6. Use it daily for two weeks before adding more practice types.
