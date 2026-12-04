# Next plan (written 2026-12-04, for the week of 2026-12-07)

Full version with James's open decisions: Claude Doc "Etymon: plan from
Monday 7 December" (https://claude.ai/artifact/ArRCAHDFMJXC6hCDxgrDp1).

State (build of 2026-12-04): 250 roots, 6,023 words, 763 core. 570 words held
back only for a part with no gloss; 1,681 part glosses missing; recall 81%;
about 2,450 words with no IPA. Today shows a due count but there is no review
screen yet, so no root can be completed.

Steps, in order, each deployed on its own (pipeline steps need James to rerun
`python3 pipeline/build.py` on his PC and push):

1. Review session (app): due reviews then new words; question types "meaning
   from parts" and "fill the sentence"; answers drive FSRS and root progress.
2. Part glosses by rule (pipeline): Latin prefix assimilation (ad→ac/af/ap,
   con→col/com/cor, in→il/im/ir, ex→e/ef, ob→oc/of/op, sub→suc/suf/sup),
   stacked suffixes (-ation = -ate + -ion), affix pages first. Target: missing
   glosses < 600, core > 1,500.
3. Accuracy checks + change report (pipeline): parts spell the word, root
   gloss matches its Latin/Greek page, no empty/circular definitions; failures
   drop a tier with a reason; report diffs against the previous build.
4. Sound practice in Today (app).
5. Greek and Latin noun roots by rule (pipeline), ranked by word frequency;
   table 250-300 roots; recall >= 85%.
6. Missing IPA from CMUdict as US, credited (pipeline); < 500 words without IPA.

Then two weeks of daily use before more question types.

Defaults unless James decides otherwise: known = two correct reviews at least
a day apart; 5 new words a day (setting); self-paced with a suggested root;
Germanic-only words browsable but never counted.
