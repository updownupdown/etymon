# Next plan (updated 2026-12-04, starts 2026-12-07)

Full version with James's open decisions: Claude Doc "Etymon: plan from
Monday 7 December" (https://claude.ai/artifact/ArRCAHDFMJXC6hCDxgrDp1).

State (build of 2026-12-04): 250 roots, 6,023 words, 763 core. 570 words held
back only for a part with no gloss; 1,681 part glosses missing; recall 81%;
about 2,450 words with no IPA. Today shows a due count but there is no review
screen yet, so no root can be completed.

Steps, in order, each deployed on its own (pipeline steps need James to rerun
`python3 pipeline/build.py` on his PC and push):

1. Design studies: one Design artifact, ~6 phone mockups from real words.
   Polished Today / word / root pages, plus explorations: root map (nodes),
   wander mode (click onward, trail, random jump), word family tree (Latin
   -> French -> English with cousins), root table as a collection album.
   James picks a direction before the app steps.
2. Review session (app), in the chosen style: due reviews then new words;
   "meaning from parts" and "fill the sentence"; FSRS + root progress.
3. Part glosses by rule (pipeline): Latin prefix assimilation (ad->ac/af/ap,
   con->col/com/cor, in->il/im/ir, ex->e/ef, ob->oc/of/op, sub->suc/suf/sup),
   stacked suffixes (-ation = -ate + -ion), affix pages first. Target:
   missing glosses < 600, core > 1,500.
4. Accuracy checks + change report (pipeline): parts spell the word, root
   gloss matches its Latin/Greek page, no empty/circular definitions;
   failures drop a tier with a reason; report diffs against the last build.
5. Everyday English words as light entries (pipeline + app): word, origin
   line, one short definition, source; no parts/examples/IPA; never counted.
   Common words (wordfreq zipf >= 3, ~15k headwords) not already in Etymon.
   Separate file fetched on first search; estimate ~0.8 MB raw / ~250 KB gz.
6. Sound practice in Today (app).
7. More roots by rule (Greek, Latin nouns), ordered by word frequency; the
   table may grow well past 250 (James OK'd many roots); recall >= 85%.
8. Missing IPA from CMUdict as US, credited (pipeline); < 500 without IPA.

Then two weeks of daily use before more question types.

Decided by James 2026-12-04: known = two correct reviews at least a day
apart; 5 new words a day (setting); roots at own pace with a suggested root;
many roots fine; everyday English words as light entries (step 5).
