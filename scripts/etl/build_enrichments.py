#!/usr/bin/env python3
"""
Builds compact Tier B enrichment datasets directly from local Wiktionary shards:
  1. public/data/attestations.json  — First-attested years / historical entry eras
  2. public/data/cognates.json      — Cross-language living cognates (byRoot + byWord)

Runs in ~1.5s offline with zero external network calls, and executes automatically
in GitHub Actions right after unpacking the lexicon bundle.
"""

from __future__ import annotations

import glob
import json
import os
import re
import sys
import unicodedata
from collections import Counter
from typing import Any

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
try:
    from curated_data import FAMOUS_ROOT_GLOSSES
except Exception:
    FAMOUS_ROOT_GLOSSES = {}

# Curated verified first-attestation labels for flagship showcase & curated vocabulary
CURATED_ATTESTATIONS: dict[str, str] = {
    "perspicacious": "c. 1640",
    "circumspect": "15th c.",
    "conspicuous": "1540s",
    "auspicious": "1590s",
    "retrospect": "1590s",
    "introspection": "1670s",
    "specious": "14th c.",
    "ephemeral": "1570s",
    "metaphor": "15th c.",
    "euphoria": "1680s",
    "periphery": "1570s",
    "eloquent": "14th c.",
    "loquacious": "1660s",
    "soliloquy": "1610s",
    "colloquial": "1750s",
    "equivocate": "1590s",
    "pellucid": "1610s",
    "benediction": "15th c.",
    "malediction": "15th c.",
    "contradict": "1570s",
    "predict": "1620s",
    "verdict": "13th c.",
    "dictionary": "1520s",
    "disaster": "1590s",
    "consider": "14th c.",
    "anachronism": "1640s",
    "synchronicity": "1880s",
    "empathy": "1909",
    "apathy": "1600s",
    "nostalgia": "1770",
    "companion": "13th c.",
    "evanescent": "1710s",
    "mellifluous": "15th c.",
    "verisimilitude": "1603",
    "ineffable": "15th c.",
    "differentiate": "1816",
    "difference": "14th c.",
    "diagnosis": "1680s",
    "paradigm": "15th c.",
    "catalyst": "1902",
    "luminous": "15th c.",
    "liminal": "1884",
    "transient": "1590s",
    "resplendent": "15th c.",
    "trivial": "15th c.",
    "fragile": "1510s",
    "incisive": "1650s",
    "prolix": "15th c.",
    "erudite": "15th c.",
    "obloquy": "15th c.",
    "abdicate": "1540s",
    "interdict": "13th c.",
    "panacea": "1540s",
    "entropy": "1868",
    "crepuscular": "1660s",
    "cavalier": "c. 1562",
    "chevalier": "14th c.",
    "cogent": "1650s",
    "laconic": "1580s",
    "homosexual": "1892",
    "homophobia": "1969",
    "doubt": "13th c.",
    "satisfy": "15th c.",
    "satisfying": "16th c.",
    "facial": "Early 17th c.",
    "facially": "17th c.",
    "clarify": "14th c.",
    "benefactor": "15th c.",
    "belligerent": "1570s",
    "magnificent": "1510s",
    "amplify": "15th c.",
    "pacify": "15th c.",
    "justify": "13th c.",
    "serendipity": "1754",
    "ubiquitous": "1830",
    "quixotic": "1791",
    "tantalize": "1590s",
    "nemesis": "1570s",
    "echo": "14th c.",
    "siren": "14th c.",
    "mentor": "1750",
    "odyssey": "1889",
    "narcissism": "1898",
    "labyrinth": "15th c.",
    "halcyon": "14th c.",
    "herculean": "1560s",
    "spartan": "1560s",
    "stoic": "14th c.",
    "cynic": "1540s",
    "stygian": "1560s",
    "titanic": "1660s",
    "atlas": "1595",
    "panic": "1603",
    "museum": "1615",
    "music": "13th c.",
    "heart": "Old English",
    "salary": "14th c.",
    "candidate": "1600s",
    "clue": "16th c.",
    "quarantine": "1660s",
    "sabotage": "1910",
    "boycott": "1880",
    "robot": "1923",
    "algorithm": "1690s",
    "algebra": "1540s",
    "zero": "1604",
    "alchemy": "14th c.",
    "zenith": "14th c.",
    "nadir": "14th c.",
    "admiral": "13th c.",
    "magazine": "1580s",
    "safari": "1859",
    "tsunami": "1897",
    "tycoon": "1857",
    "avatar": "1784",
    "juggernaut": "1854",
    "guru": "1613",
    "shampoo": "1762",
    "pajamas": "1800",
    "coffee": "1598",
    "chocolate": "1604",
}

# Curated verified living cognates for top high-leverage PIE / Latin / Greek roots
# Format: rootId -> [[code, langName, form, optionalNote], ...]
CURATED_ROOT_COGNATES: dict[str, list[list[str]]] = {
    "ine-pro:*dʰeh₁-": [
        ["FR", "French", "faire", "to do, make"],
        ["ES", "Spanish", "hacer", "to do, make"],
        ["IT", "Italian", "fare", "to do, make"],
        ["DE", "German", "tun", "to do"],
        ["EL", "Greek", "θέμα (théma)", "theme, placed"],
    ],
    "ine-pro:*dwoh₁": [
        ["FR", "French", "deux", "two"],
        ["ES", "Spanish", "dos", "two"],
        ["IT", "Italian", "due", "two"],
        ["DE", "German", "zwei", "two"],
        ["EL", "Greek", "δύο (dýo)", "two"],
    ],
    "ine-pro:*per-": [
        ["FR", "French", "par", "through, by"],
        ["ES", "Spanish", "por", "through, for"],
        ["IT", "Italian", "per", "through, for"],
        ["DE", "German", "fahren", "to travel, drive"],
        ["EL", "Greek", "πέρα (péra)", "beyond, across"],
    ],
    "ine-pro:*gʰeh₁bʰ-": [
        ["FR", "French", "avoir", "to have"],
        ["ES", "Spanish", "haber", "to have"],
        ["IT", "Italian", "avere", "to have"],
        ["DE", "German", "geben", "to give"],
        ["NL", "Dutch", "geven", "to give"],
    ],
    "ine-pro:*seh₂-": [
        ["FR", "French", "assez", "enough"],
        ["ES", "Spanish", "saciar", "to satiate"],
        ["IT", "Italian", "sazio", "full, sated"],
        ["DE", "German", "satt", "full, satisfied"],
        ["NL", "Dutch", "zat", "full, enough"],
    ],
    "ine-pro:*spek-": [
        ["FR", "French", "épier", "to spy, watch"],
        ["ES", "Spanish", "espejo", "mirror"],
        ["IT", "Italian", "specchio", "mirror"],
        ["DE", "German", "spähen", "to peer, scout"],
        ["EL", "Greek", "σκοπός (skopós)", "aim, watcher"],
    ],
    "ine-pro:*speḱ-": [
        ["FR", "French", "épier", "to spy, watch"],
        ["ES", "Spanish", "espejo", "mirror"],
        ["IT", "Italian", "specchio", "mirror"],
        ["DE", "German", "spähen", "to peer, scout"],
        ["EL", "Greek", "σκοπός (skopós)", "aim, watcher"],
    ],
    "ine-pro:*bʰer-": [
        ["FR", "French", "préférer", "to prefer"],
        ["ES", "Spanish", "conferir", "to confer"],
        ["DE", "German", "gebären", "to bear, give birth"],
        ["EL", "Greek", "φέρω (féro)", "to carry, bring"],
        ["RU", "Russian", "брать (brat')", "to take"],
    ],
    "ine-pro:*kap-": [
        ["FR", "French", "chasser", "to hunt, chase"],
        ["ES", "Spanish", "caber", "to fit, hold"],
        ["IT", "Italian", "capire", "to grasp, understand"],
        ["DE", "German", "haben", "to have"],
        ["NL", "Dutch", "hebben", "to have"],
    ],
    "ine-pro:*leyg-": [
        ["FR", "French", "lier", "to bind, tie"],
        ["ES", "Spanish", "ligar", "to bind, link"],
        ["IT", "Italian", "legare", "to tie, bind"],
        ["PT", "Portuguese", "ligar", "to connect"],
    ],
    "ine-pro:*bʰeh₂-": [
        ["FR", "French", "fable", "story, fable"],
        ["ES", "Spanish", "hablar", "to speak"],
        ["IT", "Italian", "favola", "fable, tale"],
        ["EL", "Greek", "φως (fos)", "light"],
    ],
    "ine-pro:*genh₁-": [
        ["FR", "French", "genre", "kind, gender"],
        ["ES", "Spanish", "gente", "people"],
        ["IT", "Italian", "gente", "people"],
        ["DE", "German", "Kind", "child"],
        ["EL", "Greek", "γένος (génos)", "race, kin"],
    ],
    "ine-pro:*weyd-": [
        ["FR", "French", "voir", "to see"],
        ["ES", "Spanish", "ver", "to see"],
        ["IT", "Italian", "vedere", "to see"],
        ["DE", "German", "wissen", "to know"],
        ["EL", "Greek", "ιδέα (idéa)", "idea, form"],
    ],
    "ine-pro:*leg-": [
        ["FR", "French", "lire", "to read"],
        ["ES", "Spanish", "leer", "to read"],
        ["IT", "Italian", "leggere", "to read"],
        ["EL", "Greek", "λόγος (lógos)", "word, reason"],
    ],
    "ine-pro:*steh₂-": [
        ["FR", "French", "état", "state"],
        ["ES", "Spanish", "estar", "to be, stand"],
        ["IT", "Italian", "stare", "to stand, stay"],
        ["DE", "German", "stehen", "to stand"],
        ["EL", "Greek", "στάση (stási)", "stance, stop"],
    ],
    "ine-pro:*h₃reg-": [
        ["FR", "French", "roi", "king"],
        ["ES", "Spanish", "rey", "king"],
        ["IT", "Italian", "re", "king"],
        ["DE", "German", "recht", "right, straight"],
        ["NL", "Dutch", "recht", "right, law"],
    ],
    "ine-pro:*gʷeyh₃-": [
        ["FR", "French", "vie", "life"],
        ["ES", "Spanish", "vida", "life"],
        ["IT", "Italian", "vita", "life"],
        ["DE", "German", "keck", "lively, bold"],
        ["EL", "Greek", "βίος (víos)", "life"],
    ],
    "ine-pro:*h₂eg-": [
        ["FR", "French", "agir", "to act"],
        ["ES", "Spanish", "acto", "act"],
        ["IT", "Italian", "agire", "to act"],
        ["EL", "Greek", "άγω (ágo)", "to lead, drive"],
    ],
    "ine-pro:*men-": [
        ["FR", "French", "mémoire", "memory"],
        ["ES", "Spanish", "mente", "mind"],
        ["IT", "Italian", "mente", "mind"],
        ["DE", "German", "meinen", "to think, mean"],
        ["EL", "Greek", "μνήμη (mními)", "memory"],
    ],
    "ine-pro:*gneh₃-": [
        ["FR", "French", "connaître", "to know"],
        ["ES", "Spanish", "conocer", "to know"],
        ["IT", "Italian", "conoscere", "to know"],
        ["DE", "German", "kennen", "to know"],
        ["EL", "Greek", "γνώση (gnósi)", "knowledge"],
    ],
    "ine-pro:*dewk-": [
        ["FR", "French", "conduire", "to lead, drive"],
        ["ES", "Spanish", "conducir", "to drive, lead"],
        ["IT", "Italian", "condurre", "to lead"],
        ["DE", "German", "ziehen", "to pull, draw"],
    ],
    "ine-pro:*deyk-": [
        ["FR", "French", "dire", "to say"],
        ["ES", "Spanish", "decir", "to say"],
        ["IT", "Italian", "dire", "to say"],
        ["DE", "German", "zeigen", "to show, point"],
        ["EL", "Greek", "δείχνω (deíchno)", "to show"],
    ],
    "ine-pro:*lewk-": [
        ["FR", "French", "lumière", "light"],
        ["ES", "Spanish", "luz", "light"],
        ["IT", "Italian", "luce", "light"],
        ["DE", "German", "Licht", "light"],
        ["EL", "Greek", "λευκός (lefkós)", "white, bright"],
    ],
    "ine-pro:*kerd-": [
        ["FR", "French", "cœur", "heart"],
        ["ES", "Spanish", "corazón", "heart"],
        ["IT", "Italian", "cuore", "heart"],
        ["DE", "German", "Herz", "heart"],
        ["EL", "Greek", "καρδιά (kardiá)", "heart"],
    ],
    "ine-pro:*ḱḗr": [
        ["FR", "French", "cœur", "heart"],
        ["ES", "Spanish", "corazón", "heart"],
        ["IT", "Italian", "cuore", "heart"],
        ["DE", "German", "Herz", "heart"],
        ["EL", "Greek", "καρδιά (kardiá)", "heart"],
    ],
    "ine-pro:*sekʷ-": [
        ["FR", "French", "suivre", "to follow"],
        ["ES", "Spanish", "seguir", "to follow"],
        ["IT", "Italian", "seguire", "to follow"],
        ["DE", "German", "sehen", "to see"],
    ],
    "ine-pro:*sem-": [
        ["FR", "French", "ensemble", "together"],
        ["ES", "Spanish", "simple", "simple, single"],
        ["DE", "German", "zusammen", "together"],
        ["EL", "Greek", "ομός (omós)", "same"],
    ],
    "ine-pro:*h₂el-": [
        ["FR", "French", "aliment", "food, nourishment"],
        ["ES", "Spanish", "alto", "tall, grown high"],
        ["IT", "Italian", "alto", "tall, high"],
        ["DE", "German", "alt", "old, grown"],
    ],
    "ine-pro:*ten-": [
        ["FR", "French", "tendre", "to stretch"],
        ["ES", "Spanish", "tender", "to stretch"],
        ["IT", "Italian", "tendere", "to stretch"],
        ["DE", "German", "dehnen", "to stretch"],
        ["EL", "Greek", "τόνος (tónos)", "tension, tone"],
    ],
    "ine-pro:*sed-": [
        ["FR", "French", "asseoir", "to sit"],
        ["ES", "Spanish", "sentar", "to sit"],
        ["IT", "Italian", "sedere", "to sit"],
        ["DE", "German", "sitzen", "to sit"],
        ["EL", "Greek", "έδρα (édra)", "seat, chair"],
    ],
    "ine-pro:*wer-": [
        ["FR", "French", "garder", "to guard, keep"],
        ["ES", "Spanish", "guardar", "to guard"],
        ["DE", "German", "wahren", "to preserve, watch"],
        ["NL", "Dutch", "bewaren", "to keep, guard"],
    ],
    "la-lat:caballarius": [
        ["FR", "French", "chevalier", "knight"],
        ["ES", "Spanish", "caballero", "gentleman, rider"],
        ["IT", "Italian", "cavaliere", "knight, horseman"],
        ["PT", "Portuguese", "cavaleiro", "rider, knight"],
    ],
    "la:caballus": [
        ["FR", "French", "cheval", "horse"],
        ["ES", "Spanish", "caballo", "horse"],
        ["IT", "Italian", "cavallo", "horse"],
        ["PT", "Portuguese", "cavalo", "horse"],
    ],
    "gem-pro:*lika": [
        ["DE", "German", "gleich", "alike, same"],
        ["NL", "Dutch", "gelijk", "equal, alike"],
        ["SV", "Swedish", "lik", "similar, alike"],
        ["DA", "Danish", "lig", "equal, like"],
    ],
    "ine-pro:*ne": [
        ["FR", "French", "ne / non", "not, no"],
        ["ES", "Spanish", "no", "not, no"],
        ["IT", "Italian", "non", "not"],
        ["DE", "German", "nein", "no"],
        ["RU", "Russian", "не (ne)", "not"],
    ],
    "ine-pro:*pleh₁-": [
        ["FR", "French", "plein", "full"],
        ["ES", "Spanish", "lleno", "full"],
        ["IT", "Italian", "pieno", "full"],
        ["DE", "German", "voll", "full"],
        ["EL", "Greek", "πλήρης (plíris)", "full, complete"],
    ],
    "ine-pro:*h₁en": [
        ["FR", "French", "en", "in, into"],
        ["ES", "Spanish", "en", "in, on"],
        ["IT", "Italian", "in", "in"],
        ["DE", "German", "in", "in"],
        ["EL", "Greek", "εν- (en-)", "in, within"],
    ],
    "ine-pro:*ped-": [
        ["FR", "French", "pied", "foot"],
        ["ES", "Spanish", "pie", "foot"],
        ["IT", "Italian", "piede", "foot"],
        ["DE", "German", "Fuß", "foot"],
        ["EL", "Greek", "πόδι (pódi)", "foot"],
    ],
    "ine-pro:*lewh₁-": [
        ["FR", "French", "résoudre", "to solve, loosen"],
        ["ES", "Spanish", "resolver", "to resolve"],
        ["DE", "German", "los", "loose, free"],
        ["EL", "Greek", "λύση (lýsi)", "solution, loosening"],
    ],
    "ine-pro:*up": [
        ["FR", "French", "sur", "over, upon"],
        ["ES", "Spanish", "sobre", "above, over"],
        ["DE", "German", "auf / über", "up, over"],
        ["EL", "Greek", "υπέρ (ypér)", "over, beyond"],
    ],
    "ine-pro:*smer-": [
        ["FR", "French", "mérite", "merit, share"],
        ["ES", "Spanish", "mérito", "merit"],
        ["IT", "Italian", "merito", "merit"],
        ["EL", "Greek", "μέρος (méros)", "part, share"],
    ],
    "ine-pro:*(s)mer-": [
        ["FR", "French", "mérite", "merit, share"],
        ["ES", "Spanish", "mérito", "merit"],
        ["IT", "Italian", "merito", "merit"],
        ["EL", "Greek", "μέρος (méros)", "part, share"],
    ],
    "ine-pro:*krey-": [
        ["FR", "French", "cribler", "to sift, screen"],
        ["ES", "Spanish", "criterio", "criterion"],
        ["DE", "German", "rein", "pure, sifted"],
        ["EL", "Greek", "κρίνω (kríno)", "to judge, separate"],
    ],
    "ine-pro:*terh₂-": [
        ["FR", "French", "traverser", "to cross"],
        ["ES", "Spanish", "través", "across"],
        ["DE", "German", "durch", "through"],
        ["HI", "Hindi", "अवतार (avatār)", "crossing down, avatar"],
    ],
    "ine-pro:*mey- (change)": [
        ["FR", "French", "muer", "to molt, change"],
        ["ES", "Spanish", "mudar", "to change, move"],
        ["IT", "Italian", "mutare", "to change"],
        ["DE", "German", "gemein", "common, shared"],
    ],
    "ine-pro:*gʷreh₂-": [
        ["FR", "French", "grave", "serious, heavy"],
        ["ES", "Spanish", "grave", "heavy, serious"],
        ["IT", "Italian", "greve", "heavy"],
        ["EL", "Greek", "βαρύς (varýs)", "heavy"],
        ["HI", "Hindi", "गुरु (guru)", "weighty, teacher"],
    ],
    "ine-pro:*h₁ey-": [
        ["FR", "French", "ir-", "to go (fut. irai)"],
        ["ES", "Spanish", "ir", "to go"],
        ["IT", "Italian", "ire", "to go"],
        ["RU", "Russian", "идти (idtí)", "to go, walk"],
    ],
    "ine-pro:*bʰeydʰ-": [
        ["FR", "French", "foi", "faith, trust"],
        ["ES", "Spanish", "fe", "faith"],
        ["IT", "Italian", "fede", "faith, trust"],
        ["DE", "German", "bitten", "to ask, entreat"],
        ["EL", "Greek", "πείθω (peítho)", "to persuade"],
    ],
    "ine-pro:*deh₃-": [
        ["FR", "French", "donner", "to give"],
        ["ES", "Spanish", "dar", "to give"],
        ["IT", "Italian", "dare", "to give"],
        ["EL", "Greek", "δίδω (dído)", "to give"],
        ["RU", "Russian", "дать (dat')", "to give"],
    ],
    "ine-pro:*h₃ed-": [
        ["FR", "French", "dent", "tooth"],
        ["ES", "Spanish", "diente", "tooth"],
        ["IT", "Italian", "dente", "tooth"],
        ["DE", "German", "Zahn", "tooth"],
        ["EL", "Greek", "δόντι (dónti)", "tooth"],
    ],
    "ine-pro:*h₁ep-": [
        ["FR", "French", "œuvre", "work, opus"],
        ["ES", "Spanish", "obra", "work"],
        ["IT", "Italian", "opera", "work"],
        ["DE", "German", "üben", "to practice"],
    ],
    "ine-pro:*de": [
        ["FR", "French", "de", "of, from"],
        ["ES", "Spanish", "de", "of, from"],
        ["IT", "Italian", "di / da", "of, from"],
        ["DE", "German", "zu", "to, toward"],
    ],
    "gem-pro:*un-": [
        ["DE", "German", "un-", "not, un-"],
        ["NL", "Dutch", "on-", "not, un-"],
        ["SV", "Swedish", "o-", "not, un-"],
        ["DA", "Danish", "u-", "not, un-"],
    ],
    "gem-pro:*uber": [
        ["DE", "German", "über", "over, above"],
        ["NL", "Dutch", "over", "over"],
        ["SV", "Swedish", "över", "over"],
        ["DA", "Danish", "over", "over"],
    ],
}

# Verified root meaning overrides for homonym PIE roots & roots whose Wiktionary export lacked a gloss
ROOT_MEANING_FIXES: dict[str, str] = {
    "ine-pro:*ke": "here, this",
    "ine-pro:*up": "up, over, from below",
    "ine-pro:*lewh₁-": "to loosen, divide, untie",
    "ine-pro:*smer-": "to remember, care for; allot",
    "ine-pro:*(s)mer-": "to remember, care for; allot",
    "ine-pro:*h₂eg-": "to drive, draw, lead",
    "ine-pro:*h₂el-": "to grow, nourish",
    "itc-pro:*wre-": "back, again",
    "ine-pro:*h₁egʰ": "out, outside",
    "itc-pro:*n-": "not, un-",
    "ine-pro:*h₂ep": "off, away",
    "ine-pro:*h₁ep-": "to take, seize; work",
    "ine-pro:*keh₂p-": "to grasp, seize",
    "ine-pro:*mon-": "man, person",
    "ine-pro:*deh₃-": "to give",
    "ine-pro:*peh₃-": "to drink",
    "ine-pro:*h₃ekʷ-": "to see; eye",
    "ine-pro:*delh₁-": "to split, cut, hurt",
    "ine-pro:*h₂erg-": "white, shining, silver",
    "ine-pro:*h₂engʰ-": "narrow, tight, constricted",
    "ine-pro:*bʰewgʰ-": "to bend, curve",
    "ine-pro:*negʷ-": "naked, bare",
    "ine-pro:*meh₂-": "good, timely, seasonable",
    "ine-pro:*h₁ers-": "to wander, stray, flow",
    "ine-pro:*h₁rewdʰ-": "red, ruddy",
    "ine-pro:*h₂ey-": "vital force, life, age",
    "ine-pro:*mer-": "to die, disappear",
    "ine-pro:*ker-": "to grow; horn, head",
    "ine-pro:*seh₁-": "to sow, plant",
    "ine-pro:*kley-": "to lean, slope, incline",
    "ine-pro:*mel-": "strong, great, many; soft",
    "ine-pro:*sel-": "to jump, leap",
    "ine-pro:*bʰewg-": "to flee; to enjoy, use",
    "ine-pro:*dewh₂-": "to fit, prepare, be able",
    "ine-pro:*gʰeh₁bʰ-": "to grab, take, have",
    "ine-pro:*bʰeg-": "to bend, curve, break; ridge",
    "ine-pro:*kerh₃-der": "to burn, glow (charcoal)",
    "ine-pro:*dem-": "to build; house, household",
    "ine-pro:*krep-": "body, form",
    "ine-pro:*wes-": "to clothe, wear; to dwell",
    "gem-pro:*missaz": "amiss, wrong, divergent",
    "ine-pro:*per-der": "forward, through, across",
    "la:inter": "between, among",
    "gem-pro:*under": "under, beneath, among",
    "grc:α- (a-)": "not, without",
    "itc-pro:*dis-": "apart, asunder",
    "itc-pro:*prai": "before, in front",
    "ine-pro:*h₂ew": "away, off; self",
    "ine-pro:*bʰa-": "to speak, say",
    "ine-pro:*kʷ-": "who, what (interrogative)",
    "ine-pro:*tkey-": "to settle, dwell",
    "ine-pro:*kʷelh₁-": "to revolve, turn, dwell",
    "ine-pro:*kʷelh₁-redup": "wheel, circle (reduplicated)",
    "ine-pro:*me": "in the middle, with",
    "itc-pro:*en": "in, into",
    "ine-pro:*bʰeg-der": "back, curve",
    "ine-pro:*mey-der": "small, diminish",
    "gem-pro:*anda-": "against, opposite, un-",
    "grc:αντι (anti)": "against, opposite",
    "la:seco": "to cut, divide",
    "gem-pro:*baka": "back, ridge",
    "gem-pro:*lausaz": "loose, free from, -less",
    "grc:δι- (di-)": "twice, two, double",
    "ine-pro:*is": "he, she, this",
    "grc:ηλεκτρον (elektron)": "amber, gleaming sun-gold",
    "grc:ειδος (eidos)": "form, shape, appearance",
    "grc:πολυς (polus)": "many, much",
    "grc:βιος (bios)": "life",
    "grc:γραφω (grapho)": "to scratch, draw, write",
    "ine-pro:*mey- (change)": "to change, exchange",
    "ine-pro:*per- (fare)": "to fare, cross over, pass through",
    "ine-pro:*telh₂- (bear)": "to bear, lift, support",
    "ine-pro:*men- (think)": "to think, mind, remember",
    "ine-pro:*men- (stay)": "to stay, remain",
    "ine-pro:*men- (stand out)": "to project, stand out",
    "ine-pro:*(s)ker- (turn)": "to turn, bend",
    "ine-pro:*(s)ker- (cut)": "to cut, shear",
    "ine-pro:*pel- (beat)": "to drive, strike, thrust",
    "ine-pro:*pel- (fold)": "to fold",
    "ine-pro:*pel- (fill)": "to fill, multitude",
    "ine-pro:*h₂el- (grow)": "to grow, nourish",
    "ine-pro:*ser- (bind)": "to bind, tie together, line up",
    "ine-pro:*dʰeh₁(y)-": "to suckle, nurse",
    "ine-pro:*(s)neh₁-": "to spin, sew, thread",
    "ine-pro:*(h)yeh₁-": "to throw, hurl, send",
    "ine-pro:*yeh₁-": "to throw, hurl, send",
    "ine-pro:*(s)meh₂-": "to beckon, gesture, signal",
    "ine-pro:*(s)kreybʰ-": "to scratch, incise, write",
    "ine-pro:*h₂yew-": "vital force, right, law",
    "ine-pro:*yew-": "grain, barley; to bind",
    "ine-pro:*keyh₂-": "to set in motion, stir",
    "grc:μονος (monos)": "alone, single, one",
    "grc:υπερ (huper)": "over, above, beyond",
    "grc:υλη (hule)": "wood, forest, matter",
    "ine-pro:*(s)neh₂-": "to swim, float",
    "ine-pro:*keh₂n-": "to sing, chant",
    "ine-pro:*meh₂k-": "long, slender, great",
    "ine-pro:*(s)tewd-": "to push, strike, beat",
    "grc:μετρον (metron)": "measure, rule, length",
    "la:carboneml": "coal, charcoal",
    "ine-pro:*mregʰ-": "short; upper arm",
    "grc:γενος (genos)": "race, kind, offspring",
    "grc:αμμων (ammon)": "Ammon (salt of Ammon)",
    "la:sokios": "companion, ally, partner",
    "ine-pro:*(s)keh₃-": "darkness, shadow",
    "grc:μαγνης (magnes)": "Magnesian lodestone",
    "grc:τηλε (tele)": "far off, at a distance",
    "ine-pro:*(s)kep-": "to cut, scrape, shape",
    "ine-pro:*dʰwer-": "door, doorway, gate",
    "ine-pro:*meyk-": "to mix, blend",
    "ine-pro:*treb-": "dwelling, settlement, beam",
    "gem-pro:*after": "after, behind",
    "gem-pro:*in": "in, within",
    "grc:αυτο- (auto-)": "self, same, of oneself",
    "grc:δυναμαι (dunamai)": "to be able, have power",
    "grc:νευρον (neuron)": "sinew, tendon, nerve",
    "grc:τονος (tonos)": "stretching, tension, tone",
    "grc:χαυνος (khaunos)": "gaping, porous, vast",
    "grc:αηρ (aer)": "air, mist, lower sky",
    "la:caudex": "tree trunk, wooden tablet, book",
    "la:color": "hue, tint, color",
    "la:multi": "many, much",
    "la:sphaera": "globe, ball, sphere",
    "la:statu": "standing, position, state",
    "ar:كحل (kuhl)": "antimony powder, kohl",
    "fro:siute": "following, retinue, suit",
    # Remaining 4–6 word roots rescued for ~100% >=4w coverage
    "ine-pro:*(h)reh₁-": "to count, reckon, think",
    "ine-pro:*(s)kend-": "to shine, glow, gleam",
    "ine-pro:*(s)leg-": "to be slack, languid",
    "ine-pro:*gʰrey-": "to smear, rub, anoint",
    "ine-pro:*h₁wers-": "to rain, wet, bedew",
    "ine-pro:*kʷetwor": "four",
    "ine-pro:*s(w)e": "oneself, apart",
    "ine-pro:*treb-der": "dwelling, settlement; attend to",
    "gem-pro:*bindana": "to bind, tie",
    "gem-pro:*boks": "beech tablet, book",
    "gem-pro:*domaz": "judgment, law, state (-dom)",
    "gem-pro:*selbaz": "self, same",
    "gem-pro:*windaz": "wind",
    "grc:γιγνωσκω (gignosko)": "to come to know, perceive",
    "grc:γλυκυς (glukus)": "sweet",
    "grc:ζωος (zoos)": "alive, living",
    "grc:κεντρον (kentron)": "sharp point, center",
    "grc:μακρος (makros)": "long, large",
    "grc:μικρο- (mikro-)": "small, minute",
    "grc:μικρος (mikros)": "small, little",
    "grc:φαος (phaos)": "light, daylight",
    "grc:ψευδω (pseudo)": "to lie, deceive, falsify",
    "grc:ιακωβ (iakob)": "Jacob, James",
    "la:ammon": "Ammon (salt of Ammon)",
    "la:acidu": "sour, sharp, acidic",
    "la:stabili": "firm, steadfast, stable",
    "ar:لبان جاوي (luban jawiyy)": "Javanese frankincense (benzoin)",
    "fro:esmovoir": "to stir up, move emotionally",
    "la-med:alcohol": "fine powder; distilled essence",
    "es:caribe": "Carib people",
    "ine-pro:*(s)merd-": "to bite, sting, hurt",
    "ine-pro:*(s)peyk-": "speckled bird, magpie",
    "ine-pro:*bʰeh₂gosder": "beech tree",
    "ine-pro:*bʰrewhg-": "to enjoy, use; agricultural produce",
    "ine-pro:*deks-": "right (hand), skillful",
    "ine-pro:*h₁ndom": "within, inside",
    "ine-pro:*h₂ner": "man, vital force, vigor",
    "ine-pro:*h₂egeti": "to drive, lead, act",
    "ine-pro:*peys-": "to crush, pound, grind",
    "ine-pro:*samdʰos": "sand",
    "ine-pro:*klewh-der": "to hear; famous",
    "gem-pro:*budaga": "body, trunk",
    "gem-pro:*dwergaz": "dwarf",
    "gem-pro:*samþuz /*samftuz": "soft, gentle, smooth",
    "grc:βακτηρια (bakteria)": "staff, cane, rod",
    "grc:κρι- (kri-)": "to separate, judge, decide",
    "grc:αντι- (anti-)": "against, opposite",
    "la:denarius": "containing ten; silver coin",
    "la:generalis": "of a kind, general",
    "la:metior": "to measure, mete out",
    "la:electrum": "amber",
    "ar:جاوي (jawiyy)": "Javanese (benzoin resin)",
    "ang:dweorg": "dwarf",
    "fro:richard": "Richard (strong in rule)",
    "fro:date": "date, given time",
    "itc-pro:*trans": "across, beyond",
    "ine-pro:*h₃negʰ-": "nail, claw, hoof",
    "ine-pro:*keyt-": "bright, gleaming; quality (-hood)",
    "ine-pro:*leyh-": "to pour, level, balance",
    "ine-pro:*linom": "flax, linen, thread",
    "ine-pro:*pleh₃(w)-": "to flow, flood, wash",
    "ine-pro:*sweh₂gʰ-": "to resound, echo",
    "ine-pro:*terp-": "to satisfy, enjoy, thrive",
    "ine-pro:*trem-": "to tremble, shake",
    "ine-pro:*wreh₂ds": "root, branch",
    "ine-pro:*yewhs": "broth, juice, ferment",
    "ine-pro:*gʰes-": "hand",
    "gem-pro:*groniz": "green, growing",
    "gem-pro:*kattuz": "cat",
    "gem-pro:*lizana": "to track, learn, know",
    "gem-pro:*mako": "fitting mate, match",
    "gem-pro:*samdaz": "sand",
    "gem-pro:*slidana": "to slide, slip",
    "gem-pro:*wardaz": "turned toward (-ward)",
    "grc:αυ (au)": "again, anew, self",
    "grc:γλυκερος (glukeros)": "sweet",
    "grc:ιον (ion)": "going; violet",
    "grc:υδρο- (hudro-)": "water",
    "grc:ανδρος (andros)": "of a man",
    "la:iacobusslbor": "Jacob, James",
    "la:aestheticus": "perceptive, sensitive",
    "la:apio": "to fasten, join, fit",
    "la:arguo": "to make clear, prove, argue",
    "la:basis": "pedestal, base, step",
    "la:comoedia": "comedy, revel-song",
    "la:ego": "I, oneself",
    "la:exceptio": "exception, taking out",
    "la:foedus": "treaty, league, covenant",
    "la:nanus": "dwarf",
    "la:populari": "of the people, popular",
    "la:praesens": "present, at hand",
    "la:removeo": "to move back, remove",
    "la:spatiuml": "space, room, expanse",
    "ar:الكيمياء (al-kimiyaʔ)": "alchemy, chemistry",
    "ang:*dogga": "hound, dog",
    "ang:webb": "woven fabric, web",
    "ang:widu": "wood, tree, forest",
    "ang:æfter": "after, behind",
    "fro:ausent": "absent, away",
    "fro:paste": "dough, paste",
    "fro:romanz": "vernacular tale, romance",
    "fr:attaquerdeverb": "to attack, engage",
    "fr:phenyle": "shining (coal-tar phenyl)",
    "it:melarancia": "bitter orange",
    "enm:dogge": "dog, mastiff",
    "non:baggibor": "bag, pack, bundle",
    "fro:baguebor": "bundle, baggage",
    # Remaining 3-word roots backfilled for ~100% meaningful root gloss coverage (D1)
    "ine-pro:*(s)keng-": "to limp, tilt, be crooked",
    "ine-pro:*(s)leh₃y-": "bluish, plum-colored",
    "ine-pro:*(s)mey-": "to smile, laugh, marvel",
    "ine-pro:*(s)poh(y)-": "foam, spume, froth",
    "ine-pro:*bʰehw-": "to dwell, grow, swell",
    "ine-pro:*bʰogʷos": "fleeing, flight, fear",
    "ine-pro:*gleybʰ-": "to cleave, stick, cling",
    "ine-pro:*keh₂ulis": "hollow stalk, stem",
    "ine-pro:*klep-": "to steal, conceal",
    "ine-pro:*set-": "true, real, being (etymon)",
    "ine-pro:*tr-": "foot, four (trapezium)",
    "ine-pro:*tod": "that, this (demonstrative)",
    "ine-pro:*weh₁ros": "true, trustworthy, real",
    "ine-pro:*egh₂": "I (first-person pronoun)",
    "gem-pro:*abuhaz": "turned away, backward, wrong",
    "gem-pro:*bragna": "brain, skull",
    "gem-pro:*breusta": "breast, chest",
    "gem-pro:*burþiz": "birth, bearing",
    "gem-pro:*burona": "to bore, pierce, drill",
    "gem-pro:*dala": "valley, dale",
    "gem-pro:*draumaz": "dream, vision",
    "gem-pro:*fots": "foot",
    "gem-pro:*glimo": "gleam, glimmer, faint light",
    "gem-pro:*luka": "lock, bolt, enclosure",
    "gem-pro:*moder": "mother",
    "gem-pro:*naglaz": "nail, claw",
    "gem-pro:*regna": "rain",
    "gem-pro:*skeutana": "to shoot, dart, push",
    "gem-pro:*skup-": "booth, shed, shop",
    "gem-pro:*staupaz": "steep, high, deep",
    "gem-pro:*stigana": "to climb, ascend, step",
    "gem-pro:*ub": "up, over, above",
    "gem-pro:*warmaz": "warm, mild",
    "gem-pro:*wetaz": "wet, moist",
    "grc:μιθριδατης": "Mithridates (king of Pontus)",
    "grc:γαια (gaia)clip": "earth, land (Gaia)",
    "grc:γλευκος (gleukos)": "sweet new wine, must",
    "grc:θεειον (theeion)": "sulfur, brimstone",
    "grc:μετα- (meta-)": "after, beyond, change",
    "grc:μονο- (mono-)": "one, single, alone",
    "grc:νανος (nanos)": "dwarf, very small",
    "grc:ξενϝος (xenwos)": "stranger, guest, foreigner",
    "grc:παιδευω (paideuo)": "to educate, rear a child",
    "grc:τεσσαρες (tessares)": "four",
    "grc:τεχνο- (tekhno-)": "art, craft, skill",
    "grc:ακαδημος (akademos)": "Academus (Attic hero)",
    "grc:ακαδημια": "Academy (Plato’s grove)",
    "grc:εραω (erao)": "to love passionately, desire",
    "la:*alo": "to wander, walk around (ambulō)",
    "la:*interus": "within, inside, inward",
    "la:alumen": "alum, bitter mineral salt",
    "la:assessus": "seated beside (to assess)",
    "la:batto": "to beat, strike, knock down",
    "la:capitulare": "to draw up under headings, cap",
    "la:classis": "summoned group, fleet, class",
    "la:compartiril": "to share together, divide",
    "la:contractus": "drawn together, agreement",
    "la:cucurbita": "gourd, pumpkin",
    "la:ingressus": "stepping into, entrance",
    "la:oeconomicus": "household management",
    "la:parvus": "small, little",
    "la:stilu": "writing stylus, stake, style",
    "la:status": "standing, condition, state",
    "la:trado": "to hand over, pass down",
    "la:zingiberi": "ginger",
    "la:ordinem": "row, rank, order",
    "la:uls": "beyond, on the far side (ultrā)",
    "ar:ج ب ب": "garment, coat (jubba)",
    "ar:طنبور": "lute, drum (ṭunbūr)",
    "ar:ك ب ب": "roast meat / spice (k-b-b)",
    "ar:و ل ي": "to govern, be near, guardian",
    "non:flatr": "flat, level",
    "non:gunnr": "war, battle (Gunnhildr)",
    "ang:*gyrele": "garment, young person (girl)",
    "ang:hweol": "wheel",
    "ang:nosu": "nose",
    "ang:teorian": "to tire, grow weary, fail",
    "ang:waru": "wares, goods, merchandise",
    "ang:gemæcca": "mate, equal, companion",
    "fro:balance": "scales, weighing balance",
    "fro:espace": "space, span, distance",
    "fro:veloper": "to wrap, fold, unwrap",
    "la-vul:*bilia": "log, tree trunk, stick",
    "la-new:academia": "academy, learned society",
    "fr:creole": "native-born, Creole",
    "fr:ragout": "savory stew, relish",
    "de:essich": "vinegar (Essig)",
    "de:hamburg": "Hamburg (city in Germany)",
    "es:criollo": "native-born, Creole",
    "enm:*sloppe": "mud, slush, loose garment",
    "enm:abstract": "drawn away, separate",
    "enm:cheteren, chiteren (imitative)": "to chatter, chirp",
    "enm:fabulous": "legendary, mythical, fabled",
    "enm:flasshen": "to splash, flare, flash",
    "enm:loken": "to look, watch, behold",
    "enm:smothe": "smooth, even, sleek",
    "enm:suffe": "surf, coastal surge",
    "enm:tiren": "to draw back; grow weary",
    "grk-pro:*gaya": "earth, land",
    "cs:robota": "forced labor, drudgery",
}

# Greek precomposed vrachy/macron -> plain Greek vowels so Newsreader renders crisp polytonic accents
GREEK_LENGTH_MAP = str.maketrans({
    "\u1fb0": "α", "\u1fb1": "α", "\u1fb8": "Α", "\u1fb9": "Α",
    "\u1fd0": "ι", "\u1fd1": "ι", "\u1fd8": "Ι", "\u1fd9": "Ι",
    "\u1fe0": "υ", "\u1fe1": "υ", "\u1fe8": "Υ", "\u1fe9": "Υ",
})

ARCHAIC_VV_RX = re.compile(r"\bvv(?=[aeiouhy])|(?<=[aeiou])vv\b|(?<=[a-z])vv(?=[a-z])", re.I)

# Living languages to extract cleanly from Wiktionary "Cognate with ..." lines
LIVING_LANGS: list[tuple[str, str, str]] = [
    ("French", "FR", "French"),
    ("Spanish", "ES", "Spanish"),
    ("Italian", "IT", "Italian"),
    ("Portuguese", "PT", "Portuguese"),
    ("German", "DE", "German"),
    ("Dutch", "NL", "Dutch"),
    ("Swedish", "SV", "Swedish"),
    ("Norwegian Bokmål", "NO", "Norwegian"),
    ("Norwegian Nynorsk", "NO", "Norwegian"),
    ("Norwegian", "NO", "Norwegian"),
    ("Danish", "DA", "Danish"),
    ("Icelandic", "IS", "Icelandic"),
    ("Greek", "EL", "Greek"),
    ("Irish", "GA", "Irish"),
    ("Welsh", "CY", "Welsh"),
    ("Russian", "RU", "Russian"),
    ("Polish", "PL", "Polish"),
    ("Hindi", "HI", "Hindi"),
]

# Build regex matching e.g. `German Bett (“bed”)` or `French chou-fleur`
LANG_ALT = "|".join(re.escape(name) for name, _, _ in LIVING_LANGS)
LANG_MAP = {name.lower(): (code, display) for name, code, display in LIVING_LANGS}

COGNATE_PAIR_RX = re.compile(
    rf"(?<!Old )(?<!Middle )(?<!Ancient )(?<!Low )(?<!High )(?<!Proto-)\b({LANG_ALT})\s+"
    rf"([^\s,;().\[\]“”\"']+)(?:\s*\((?:[^()“”\"']{{0,24}},\s*)?[“\"']([^”\"'()]{{1,36}})[”\"']\))?"
)

# Exact English attestation patterns in Wiktionary etymologyText
EXACT_DATE_PATTERNS = [
    re.compile(
        r"\b(?:First\s+(?:use\s+)?(?:appears|attested|recorded|used|cited)|Attested|Recorded|Coined|Originated|Introduced|Dates\s+(?:from|to))\s+"
        r"(?:in\s+|since\s+|around\s+|from\s+)?(?:the\s+)?(?:(?:early|mid|late)[-\s]+)?"
        r"(c\.\s*(?:1[0-9]{3}|20[0-2][0-9])|(?:1[0-9]{3}|20[0-2][0-9])s?)\b",
        re.I,
    ),
    re.compile(r"\b((?:Early|Mid|Late)[-\s]+(?:1[0-9]|20|21)(?:st|nd|rd|th)[-\s]+century)\b", re.I),
    re.compile(r"\b((?:1[0-9]|20|21)(?:st|nd|rd|th)[-\s]+century)\b", re.I),
    re.compile(r"\b(c\.\s*1[0-9]{3})\b", re.I),
    re.compile(r"\b(?:since|from|in)\s+(?:the\s+)?(1[2-9][0-9]{2}s?|20[0-2][0-9]s?)\b", re.I),
]

SURFACE_COINAGE_RX = re.compile(
    r"(\+|surface analysis|equivalent to|compound of|blend of|back-formation|clipping of|coined\b|alteration of|variation[, ]+recorded)",
    re.I,
)


def normalize_century_label(raw: str) -> str:
    s = re.sub(r"\s+", " ", raw.strip())
    # Normalize hyphenated century phrases like "mid-20th century" or "17th-century" -> "Mid 20th c." / "17th c."
    s = re.sub(r"^(early|mid|late)-(\d)", r"\1 \2", s, flags=re.I)
    s = re.sub(r"(\d(?:st|nd|rd|th))-century\b", r"\1 c.", s, flags=re.I)
    s = re.sub(r"\bcentury\b", "c.", s, flags=re.I)
    # Capitalize Early/Mid/Late cleanly
    s = re.sub(r"^(early|mid|late)\b", lambda m: m.group(1).capitalize(), s, flags=re.I)
    return s


def _approx_label_year(label: str) -> int | None:
    s = label.lower()
    m_yr = re.search(r"(\d{4})", s)
    if m_yr:
        return int(m_yr.group(1))
    m_c = re.search(r"(\d{1,2})(?:st|nd|rd|th)\s*c\.", s)
    if m_c:
        return (int(m_c.group(1)) - 1) * 100 + 50
    return None


def extract_attestation(word_id: str, dossier: dict[str, Any]) -> str | None:
    if word_id in CURATED_ATTESTATIONS:
        return CURATED_ATTESTATIONS[word_id]

    etym = dossier.get("etymologyText") or ""
    first_sentence = etym.split(".")[0] if etym else ""
    oe_me_split = re.split(r"\b(?:Old|Middle)\s+English\b", first_sentence, maxsplit=1)[0]
    lineage_langs = [st.get("lang", "") for st in (dossier.get("lineage") or [])]
    is_surface_coinage = bool(SURFACE_COINAGE_RX.search(oe_me_split))

    # Guard inherited Old English & Middle English lemmas so a modern secondary sense
    # (e.g. "computer mouse, 1965" or a 19th-c. slang sense on "dough" / "knife") never overrides the word's true age!
    if not is_surface_coinage:
        if "ang" in lineage_langs and re.search(
            r"^(?:The \w+ is (?:derived|inherited) from |Inherited from |From |Perhaps from )(?:Middle English [^.;]+,\s*from\s+)?(?:late\s+|early\s+)?Old English\b",
            first_sentence,
            re.I,
        ):
            return "Old English"

    # Skip non-English edition years like "(2nd ed. 1887)"
    cleaned_etym = re.sub(r"\([^)]*\bed\.\s*\d{4}[^)]*\)", "", etym)

    matched_label: str | None = None
    for rx in EXACT_DATE_PATTERNS:
        m = rx.search(cleaned_etym)
        if m:
            matched_label = normalize_century_label(m.group(1))
            break

    if not is_surface_coinage and "enm" in lineage_langs and re.search(
        r"^(?:The \w+ is (?:derived|inherited) from |Inherited from |From |Perhaps from )Middle English\b",
        first_sentence,
        re.I,
    ):
        if matched_label:
            yr = _approx_label_year(matched_label)
            if yr is not None and yr <= 1520:
                return matched_label
        if "ang" in lineage_langs:
            return "Old English"
        return "12th–15th c."

    if matched_label:
        return matched_label

    # Fall back to verifiable historical language stage in lineage / etymologyText
    if "ang" in lineage_langs or re.search(r"\bfrom Old English\b|\bInherited from Old English\b", etym):
        return "Old English"
    if "enm" in lineage_langs or re.search(r"\bfrom Middle English\b|\bInherited from Middle English\b", etym):
        return "12th–15th c."
    if "xno" in lineage_langs or re.search(r"\bAnglo-Norman\b", etym):
        return "12th–14th c."
    if "frm" in lineage_langs or re.search(r"\bMiddle French\b", etym):
        return "14th–16th c."
    if "fro" in lineage_langs or re.search(r"\bOld French\b", etym):
        return "12th–14th c."
    if "la-new" in lineage_langs or re.search(r"\bNew Latin\b", etym):
        return "17th–19th c."

    return None


def extract_living_cognates(etym_text: str) -> list[list[str]]:
    if not etym_text:
        return []
    m = re.search(r"(?:Cognate with|Compare)\s+([^.]+)", etym_text, re.I)
    if not m:
        return []
    segment = m.group(1)
    seen_langs: set[str] = set()
    results: list[list[str]] = []

    for pm in COGNATE_PAIR_RX.finditer(segment):
        lang_raw, form, gloss = pm.group(1), pm.group(2), pm.group(3)
        form = form.strip(".,;:!?*‘’'\"()")
        if len(form) < 2 or form.lower() in ("and", "or", "the", "from", "with", "meaning"):
            continue
        code, display = LANG_MAP[lang_raw.lower()]
        if code in seen_langs:
            continue
        seen_langs.add(code)
        item = [code, display, form]
        if gloss:
            clean_g = gloss.split(";")[0].strip()
            if 2 <= len(clean_g) <= 32:
                item.append(clean_g)
        results.append(item)
        if len(results) >= 5:
            break

    return results


# Curated Tier B literal-to-modern Word Formula bridges: [literalPhrase, modernSense]
CURATED_FORMULAS: dict[str, list[str]] = {
    "perspicacious": ["seeing right through", "keenly perceptive and insightful"],
    "circumspect": ["looking all around", "cautious and watchful before acting"],
    "conspicuous": ["clearly in sight", "standing out and easily noticed"],
    "auspicious": ["watching the birds for omens", "favorable and promising success"],
    "retrospect": ["looking backward", "reflecting on past events"],
    "introspection": ["looking inward", "examining one's own thoughts"],
    "specious": ["fair in outward appearance", "plausible on the surface yet false"],
    "ephemeral": ["lasting only a single day", "fleeting and short-lived"],
    "metaphor": ["carrying meaning across", "describing one thing in terms of another"],
    "euphoria": ["bearing well", "intense elation and well-being"],
    "periphery": ["carried around the edge", "outer boundary or margin"],
    "eloquent": ["speaking out smoothly", "fluent, vivid, and persuasive in speech"],
    "loquacious": ["inclined to talk", "fond of chatting at length"],
    "soliloquy": ["speaking alone", "voicing one's thoughts aloud to oneself"],
    "colloquial": ["speaking together", "informal, everyday conversational speech"],
    "equivocate": ["calling with equal voice", "using ambiguous words to avoid committing"],
    "pellucid": ["shining right through", "crystal-clear in light or meaning"],
    "benediction": ["speaking well", "a blessing or expression of goodwill"],
    "malediction": ["speaking ill", "a spoken curse or slander"],
    "contradict": ["speaking against", "asserting the direct opposite"],
    "predict": ["saying beforehand", "foretelling what will happen"],
    "verdict": ["true saying", "a formal judgment or decision"],
    "dictionary": ["collection of sayings", "a reference book of words and meanings"],
    "disaster": ["ill-starred event", "a sudden catastrophe or calamity"],
    "consider": ["examining the stars", "thinking carefully before deciding"],
    "anachronism": ["placed backward in time", "something belonging to the wrong era"],
    "synchronicity": ["happening in the same time", "meaningful coincidence of events"],
    "empathy": ["feeling inside another", "sharing and understanding another's emotions"],
    "apathy": ["without feeling", "lack of interest or emotional engagement"],
    "sympathy": ["feeling together with", "compassion or shared sorrow"],
    "antipathy": ["feeling against", "deep-seated dislike or aversion"],
    "nostalgia": ["ache for homecoming", "wistful longing for the past"],
    "companion": ["one who breaks bread with you", "a close comrade, partner, or friend"],
    "evanescent": ["beginning to vanish away", "fading swiftly out of sight or memory"],
    "mellifluous": ["flowing like honey", "sweet, smooth, and musical to hear"],
    "verisimilitude": ["likeness to truth", "the convincing appearance of reality"],
    "ineffable": ["unable to be spoken out", "too great or intense for words"],
    "differentiate": ["carrying apart", "recognizing what sets things apart"],
    "difference": ["being carried apart", "a way in which things are not alike"],
    "diagnosis": ["knowing thoroughly apart", "identifying a condition by its signs"],
    "paradigm": ["pattern shown alongside", "a defining model or framework"],
    "catalyst": ["loosening down completely", "something that sparks rapid change"],
    "luminous": ["full of light", "glowing brightly or intellectually clear"],
    "liminal": ["on the threshold", "occupying an in-between transitional state"],
    "transient": ["going across", "passing quickly and not permanent"],
    "resplendent": ["shining back brightly", "dazzlingly rich and radiant"],
    "trivial": ["found at the three-way crossroads", "commonplace, ordinary, or minor"],
    "fragile": ["capable of breaking", "delicate and easily damaged"],
    "incisive": ["cutting cleanly into", "sharp, clear, and penetrating in thought"],
    "prolix": ["pouring forth far", "tediously wordy and drawn out"],
    "erudite": ["smoothed out of roughness", "deeply learned and scholarly"],
    "obloquy": ["speaking against", "harsh public criticism or disgrace"],
    "abdicate": ["proclaiming oneself away", "formally giving up power or a throne"],
    "interdict": ["speaking between", "an official ban or prohibition"],
    "panacea": ["cure for everything", "a universal remedy for all ills"],
    "entropy": ["turning inward", "gradual drift toward disorder"],
    "crepuscular": ["of twilight dusk", "active at dawn or dusk; dim"],
    "cavalier": ["mounted horseman", "offhand, dashing, or dismissive"],
    "chevalier": ["mounted knight", "a chivalrous nobleman or honor"],
    "cogent": ["driving together by force", "clear, logical, and compelling"],
    "laconic": ["speaking like a Spartan of Laconia", "using remarkably few words"],
    "homosexual": ["same + sexual", "attracted to people of the same sex"],
    "homophobia": ["aversion toward homosexuality", "prejudice or hostility toward gay people"],
    "satisfying": ["making enough to fulfill", "giving pleasure or contentment"],
    "satisfy": ["to make enough", "to fulfill a desire, need, or standard"],
    "facially": ["in a manner of the face", "concerning the face or surface appearance"],
    "facial": ["pertaining to the face", "relating to the face or front surface"],
    "clarify": ["to make clear", "to remove confusion and make plain"],
    "benefactor": ["one who does good", "a generous supporter or donor"],
    "belligerent": ["waging war", "hostile, aggressive, or ready to fight"],
    "magnificent": ["doing great deeds", "impressive, grand, and splendid"],
    "amplify": ["to make ample or wide", "to increase in strength, sound, or scope"],
    "pacify": ["to make peace", "to calm anger or restore tranquility"],
    "justify": ["to make just", "to show good reason or rightness for"],
    "doubt": ["held between two choices", "uncertainty or hesitation in belief"],
    "salary": ["allowance for salt", "regular pay for employment"],
    "candidate": ["dressed in white toga", "someone seeking an office or role"],
    "quarantine": ["forty days at anchor", "isolation to prevent spreading disease"],
    "sabotage": ["clattering or jamming with wooden clogs", "deliberate disruption or undermining"],
    "serendipity": ["gift of the princes of Serendip", "finding something valuable by happy chance"],
    "ubiquitous": ["present everywhere", "seeming to be in all places at once"],
    "sarcasm": ["tearing flesh with the teeth", "biting, mocking irony"],
    "sarcastic": ["tearing flesh", "using sharp, mocking irony"],
    "tragedy": ["goat-song of Dionysus", "a sorrowful drama or grave misfortune"],
    "enthusiasm": ["possessed by a god within", "intense, eager excitement"],
    "muscle": ["little mouse under the skin", "contracting body tissue that moves limbs"],
    "clue": ["ball of thread out of the labyrinth", "a hint that helps solve a mystery"],
    "sincere": ["clean, sound, unmixed", "genuine and free from pretense"],
    "desire": ["awaiting from the stars", "a strong longing or wish"],
    "mortgage": ["dead pledge", "a loan secured against property"],
    "bankrupt": ["broken moneylender's bench", "unable to pay one's debts"],
    "calculate": ["counting with little pebbles", "computing mathematically or weighing carefully"],
    "malaria": ["bad marsh air", "a mosquito-borne fever once blamed on swamp air"],
    "umbrella": ["little shade", "a folding canopy for rain or sun"],
    "pencil": ["little painter's tail-brush", "a slim writing or drawing tool"],
    "window": ["wind-eye in the wall", "an opening for light and air"],
    "daisy": ["day's eye", "a meadow flower that opens with the sun"],
    "husband": ["house-dweller and master", "a married man"],
    "marshal": ["horse-servant", "a high-ranking military or ceremonial officer"],
    "constable": ["count of the stable", "a peace officer or police official"],
    "curfew": ["cover the hearth-fire", "an evening rule requiring people indoors"],
    "dandelion": ["lion's tooth", "a yellow weed with jagged leaves"],
    "porcupine": ["spiny pig", "a quill-covered rodent"],
    "hippopotamus": ["river horse", "a massive semi-aquatic African mammal"],
    "rhinoceros": ["nose-horn", "a thick-skinned horned mammal"],
    "dinosaur": ["terrible lizard", "an extinct prehistoric reptile"],
    "melancholy": ["black bile humor", "deep, lingering sadness"],
    "sanguine": ["rich with blood", "optimistic and cheerful even in difficulty"],
    "hypocrite": ["stage actor under a mask", "someone claiming virtues they do not live by"],
    "ostracize": ["banishing by pottery shard vote", "excluding someone from a group"],
    "symposium": ["drinking together", "a formal gathering for intellectual discussion"],
    "gymnasium": ["place to train naked", "a hall equipped for physical exercise"],
    "encyclopedia": ["well-rounded circle of education", "a comprehensive reference work"],
    "chronicle": ["record arranged by time", "a sequential historical account"],
    "metamorphosis": ["change beyond form", "a profound transformation"],
    "paradox": ["contrary to expectation", "a seemingly absurd statement that holds truth"],
    "hyperbole": ["throwing far beyond", "deliberate exaggeration for emphasis"],
    "euphemism": ["speaking with fair words", "a mild phrase softening a harsh reality"],
    "protagonist": ["first actor in the contest", "the central character of a story"],
    "antagonist": ["one struggling against", "an active opponent or rival"],
    "catastrophe": ["sudden downward overturning", "a devastating final disaster"],
    "catharsis": ["cleansing purge", "emotional release and renewal"],
    "labyrinth": ["house of the double axe", "an intricate, confusing maze"],
    "halcyon": ["kingfisher brooding on calm seas", "idyllically peaceful and golden"],
    "tantalize": ["torment like King Tantalus", "to tease with something just out of reach"],
    "quixotic": ["like Don Quixote", "exceedingly idealistic and impractical"],
    "spartan": ["like ancient Sparta", "austere, disciplined, and bare of luxury"],
    "stoic": ["of the painted colonnade", "enduring hardship calmly without complaint"],
    "cynical": ["dog-like in bluntness", "distrustful of others' motives"],
    "mentor": ["Odysseus's wise advisor Mentor", "a trusted guide and teacher"],
    "odyssey": ["journey of Odysseus", "a long, eventful voyage or quest"],
    "narcissism": ["self-love of Narcissus", "excessive absorption in oneself"],
    "panic": ["terror sent by the god Pan", "sudden, overwhelming fear"],
    "atlas": ["Titan holding up the sky", "a bound collection of maps"],
    "museum": ["shrine of the Muses", "a place preserving art, history, or science"],
    "virtuoso": ["full of excellence", "a masterfully skilled performer"],
    "fresco": ["painted on fresh wet plaster", "a durable wall-painting technique"],
    "chiaroscuro": ["clear-light and dark-shadow", "dramatic contrast of light and shade"],
    "facade": ["front face of a building", "an exterior front or outward show"],
    "corridor": ["running passage", "a long interior hallway"],
    "threshold": ["tread-board at the door", "a doorway or point of beginning"],
    "vestibule": ["forecourt entrance", "an entry hall just inside a door"],
    "archipelago": ["chief sea (the Aegean)", "a chain or cluster of islands"],
    "admiral": ["commander of the sea", "a fleet's highest naval officer"],
    "navigate": ["driving a ship", "steering a course across sea, land, or problems"],
    "compass": ["stepping round together", "an instrument for finding direction"],
    "quarantine": ["forty days of waiting", "isolation to prevent spreading illness"],
    "algorithm": ["method of al-Khwarizmi", "a step-by-step procedure for solving a problem"],
    "algebra": ["reunion of broken parts", "mathematics using symbols for quantities"],
    "alchemy": ["art of transmuting metals", "medieval chemistry or magical transformation"],
    "zenith": ["path directly overhead", "the highest peak or culmination"],
    "nadir": ["point directly opposite overhead", "the very lowest point"],
    "magazine": ["storehouse or depot", "a periodical publication or supply chamber"],
    "arsenal": ["house of manufacturing", "a store of weapons or resources"],
    "tariff": ["notification of fees", "a tax on imported or exported goods"],
    "checkmate": ["the king is helpless", "a decisive, inescapable defeat"],
    "hazard": ["game of dice", "a source of danger or risk"],
    "crimson": ["dye of the kermes insect", "a deep, rich red"],
    "azure": ["stone of lapis lazuli", "bright, clear sky blue"],
    "pecuniary": ["relating to cattle wealth", "concerning money"],
    "capricious": ["leaping like a goat", "impulsive and unpredictable"],
    "gregarious": ["belonging to the flock", "sociable and fond of company"],
    "pedigree": ["crane's foot chart lines", "a recorded line of ancestry"],
    "vaccine": ["derived from cows", "a substance conferring immunity to disease"],
    "porcelain": ["smooth like a cowrie shell", "delicate, translucent white ceramic"],
    "nickname": ["an eke-name (added name)", "a familiar or playful substitute name"],
    "autonomy": ["making one's own laws", "self-governance and independence"],
    "democracy": ["rule by the people", "government elected by citizens"],
    "oligarchy": ["rule by the few", "power concentrated in a small group"],
    "plutocracy": ["rule by the wealthy", "government controlled by the rich"],
    "bureaucracy": ["rule from the writing desk", "administration by official departments"],
    "cosmopolitan": ["citizen of the world", "at ease across many cultures"],
    "philosophy": ["love of wisdom", "the study of fundamental truth and values"],
    "philanthropy": ["love of humankind", "generous effort to promote human welfare"],
    "anatomy": ["cutting up apart", "the physical structure of a living body"],
    "anesthesia": ["without sensation", "induced loss of pain or feeling"],
    "chronic": ["lingering through time", "long-lasting or recurring"],
    "prognosis": ["knowing beforehand", "a forecast of how an illness will progress"],
    "symbiosis": ["living together", "mutually close life between organisms"],
    "solstice": ["sun standing still", "the longest or shortest day of the year"],
    "equinox": ["equal night and day", "twice-yearly moment of equal daylight and darkness"],
    "nocturnal": ["belonging to the night", "active during nighttime"],
    "diurnal": ["belonging to the day", "occurring daily or active by day"],
    "ambiguous": ["driving in both directions", "open to more than one meaning"],
    "prodigal": ["driving forth lavishly", "recklessly extravagant or wasteful"],
    "impulsive": ["driven forward suddenly", "acting without prior reflection"],
    "propel": ["to push forward", "to drive onward with force"],
    "compel": ["to drive together", "to force or strongly urge"],
    "dispel": ["to drive apart", "to scatter doubts, fears, or clouds"],
    "avocado": ["Nahuatl ahuacatl", "a creamy green pear-shaped fruit"],
    "chocolate": ["Nahuatl xocolatl (bitter water)", "a rich confection made from cacao"],
}

FORMULA_COMPOUND_RX = re.compile(
    r"([*\w\u00C0-\u024F\u0370-\u03FF\u1F00-\u1FFF\u1E00-\u1EFF-]+)\s*\((?:[^()“”\"']{0,36},\s*)?[“\"']([^”\"'()]{2,36})[”\"']\)\s*\+\s*"
    r"(-?[*\w\u00C0-\u024F\u0370-\u03FF\u1F00-\u1FFF\u1E00-\u1EFF-]+)\s*\((?:[^()“”\"']{0,36},\s*)?[“\"']([^”\"'()]{2,36})[”\"']\)",
    re.I,
)

FORMULA_PREFIX_STEM_RX = re.compile(
    r"\b([a-zA-Zēōāīū]{1,8}-)\s*\+\s*(?:(?:Latin|Ancient Greek|Greek|Old French)\s+)?"
    r"([*\w\u00C0-\u024F\u0370-\u03FF\u1F00-\u1FFF\u1E00-\u1EFF]{3,24})\s*\((?:[^()“”\"']{0,36},\s*)?[“\"']([^”\"'()]{2,34})[”\"']\)",
    re.I,
)

FORMULA_HIST_SINGLE_RX = re.compile(
    r"\b(?:Latin|Ancient Greek|Greek|Old French|Anglo-Norman|Old Norse|Arabic|Sanskrit|Italian|Spanish|Persian|Hebrew|Japanese|Nahuatl|Old High German|Middle Dutch|Dutch)\s+"
    r"([*\w\u00C0-\u024F\u0370-\u03FF\u1F00-\u1FFF\u1E00-\u1EFF\u0600-\u06FF\s-]{2,28}?)\s*\((?:[^()“”\"']{0,36},\s*)?[“\"']([^”\"'()]{3,38})[”\"']\)"
)

FORMULA_LITERAL_RX = re.compile(r"\bliterally\s+[“\"']([^”\"'()]{4,44})[”\"']", re.I)

CLASSICAL_PREFIX_GLOSS: dict[str, str] = {
    "ab-": "away", "abs-": "away", "ad-": "toward", "ambi-": "around",
    "amphi-": "around", "ana-": "up, again", "ante-": "before", "anti-": "against",
    "apo-": "away from", "arch-": "chief", "archi-": "chief", "astro-": "star",
    "auto-": "self", "bene-": "well", "bi-": "twice", "biblio-": "book", "bio-": "life",
    "cardio-": "heart", "cata-": "down", "chrono-": "time", "circum-": "around",
    "cis-": "this side of", "co-": "together", "col-": "together", "com-": "together",
    "con-": "together", "contra-": "against", "cor-": "together", "cosmo-": "world",
    "crypto-": "hidden", "cyto-": "cell", "de-": "down, away", "dē-": "down, away",
    "demi-": "half", "demo-": "people", "dia-": "through", "dis-": "apart",
    "dys-": "bad, hard", "e-": "out", "ē-": "out", "ec-": "out", "eco-": "house",
    "ef-": "out", "ek-": "out", "endo-": "within", "epi-": "upon", "equi-": "equal",
    "eu-": "good, well", "ex-": "out of", "exo-": "outside", "extra-": "beyond",
    "geo-": "earth", "gyro-": "ring", "hemi-": "half", "hemo-": "blood",
    "hetero-": "other", "homo-": "same", "hydro-": "water", "hyper-": "over, beyond",
    "hypo-": "under", "im-": "into", "in-": "in, into", "infra-": "below",
    "inter-": "between", "intra-": "within", "intro-": "inward", "iso-": "equal",
    "macro-": "large", "mal-": "bad, ill", "male-": "bad, ill", "mega-": "great",
    "meso-": "middle", "meta-": "beyond, change", "micro-": "small", "mis-": "wrongly",
    "mono-": "single", "morpho-": "form", "multi-": "many", "neo-": "new",
    "neuro-": "nerve", "ob-": "against", "oc-": "against", "omni-": "all",
    "ortho-": "straight", "paleo-": "ancient", "pan-": "all", "para-": "beside, beyond",
    "patho-": "feeling", "peri-": "around", "philo-": "loving", "phono-": "sound",
    "photo-": "light", "poly-": "many", "post-": "after", "pre-": "before",
    "prae-": "before", "pro-": "forward", "prō-": "forward", "proto-": "first",
    "pseudo-": "false", "psycho-": "mind, soul", "pyro-": "fire", "re-": "back, again",
    "retro-": "backward", "se-": "apart", "sē-": "apart", "semi-": "half",
    "sub-": "under", "suc-": "under", "suf-": "under", "sup-": "under",
    "super-": "above", "supra-": "above", "sur-": "over", "sym-": "together",
    "syn-": "together", "tele-": "far", "theo-": "god", "thermo-": "heat",
    "trans-": "across", "trāns-": "across", "tri-": "three", "ultra-": "beyond",
    "uni-": "one", "xeno-": "stranger",
}

FORMULA_BAD_META_WORDS = (
    "suffix", "prefix", "diminutive", "plural", "feminine", "masculine",
    "form of", "variant", "genitive", "accusative", "participle", "comparative", "superlative",
)

FORMULA_STOPWORDS = {
    "the", "and", "for", "with", "from", "that", "this", "into", "over", "under",
    "upon", "having", "being", "make", "made", "making", "used", "form", "pertaining",
    "relating", "characterized", "act", "state", "quality", "person", "thing", "one", "who", "which",
}

_CURATED_FORMULA_GLOSS_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "curated_formulas.json")
EXTRA_CURATED_LITERAL_GLOSSES: dict[str, str] = (
    json.load(open(_CURATED_FORMULA_GLOSS_PATH, "r", encoding="utf-8"))
    if os.path.exists(_CURATED_FORMULA_GLOSS_PATH)
    else {}
)

DANGLING_STOPWORDS_RX = re.compile(
    r"[,;:\s]+(?:\b(?:of|in|to|for|with|by|from|and|or|the|a|an|on|at|as|into|upon|about|that|which|whose)\b\s*)*$",
    re.I,
)


def _format_short_modern_gloss(gloss: str) -> str | None:
    gloss = (gloss or "").strip()
    if not gloss or len(gloss) < 8:
        return None
    short_modern = gloss.split(";")[0].split(".")[0].strip()
    if len(short_modern) > 74:
        cut = short_modern[:70].rsplit(" ", 1)[0]
        cut = DANGLING_STOPWORDS_RX.sub("", cut).strip()
        short_modern = cut + "…"
    else:
        short_modern = short_modern.rstrip(",;:")
    if short_modern and not (len(short_modern) > 1 and short_modern[0].isupper() and short_modern[1].isupper()):
        short_modern = short_modern[0].lower() + short_modern[1:]
    return short_modern


_WEAK_HALF_STOPWORDS = {
    "of", "at", "by", "to", "a", "an", "the", "and", "or", "as", "is", "be", "it", "that", "which",
}
_PLAIN_GRAMMATICAL_WORDS = {
    "through", "between", "behalf", "behest", "down", "into", "onto", "upon", "within", "without",
}


def _pick_compound_half_gloss(raw: str) -> str | None:
    semi = (raw or "").split(";")[0]
    candidates = [c.strip().strip("-").strip().lower() for c in semi.split(",")]
    candidates = [c for c in candidates if c]
    if not candidates:
        return None
    chosen = candidates[0]
    if chosen in _WEAK_HALF_STOPWORDS:
        for alt in candidates[1:]:
            if alt not in _WEAK_HALF_STOPWORDS and len(alt) >= 2:
                chosen = alt
                break
    if len(chosen) <= 1 or chosen in _WEAK_HALF_STOPWORDS:
        return None
    return chosen


def extract_auto_formula(word_id: str, dossier: dict[str, Any]) -> list[str] | None:
    if word_id in CURATED_FORMULAS:
        return CURATED_FORMULAS[word_id]

    senses = dossier.get("senses") or []
    short_modern = _format_short_modern_gloss(senses[0].get("gloss") or "") if senses else None

    if word_id in EXTRA_CURATED_LITERAL_GLOSSES and short_modern:
        return [EXTRA_CURATED_LITERAL_GLOSSES[word_id], short_modern]

    if word_id in _PLAIN_GRAMMATICAL_WORDS:
        return None

    etym = dossier.get("etymologyText") or ""
    if not etym or not short_modern:
        return None

    first_sent = etym.split(". ")[0]
    first_sent = re.split(r"\b(?:displaced|replacing|superseded|compare|cognate)\b", first_sent, flags=re.I)[0]
    is_clipping = bool(re.search(r"\b(?:clipping|shortening|short for|abbreviation|blend of|back-formation)\b", first_sent, re.I))

    if not is_clipping:
        m = FORMULA_COMPOUND_RX.search(first_sent)
        if m and not m.group(3).startswith("-"):
            g1 = _pick_compound_half_gloss(m.group(2))
            g2 = _pick_compound_half_gloss(m.group(4))
            if g1 and g2 and len(g1) <= 22 and len(g2) <= 22:
                if not any(b in g1 or b in g2 for b in FORMULA_BAD_META_WORDS):
                    if g1 != word_id and g2 != word_id:
                        return [f"{g1} + {g2}", short_modern]

        mp = FORMULA_PREFIX_STEM_RX.search(first_sent)
        if mp and re.match(r"^[a-z]{4,16}$", word_id) and not word_id.endswith(("ly", "ness", "ings", "ers")):
            pfx = mp.group(1).lower()
            pg = CLASSICAL_PREFIX_GLOSS.get(pfx)
            sg = _pick_compound_half_gloss(mp.group(3))
            if pg and sg and len(sg) <= 24 and not any(b in sg for b in FORMULA_BAD_META_WORDS):
                if sg[:4] != word_id[:4]:
                    return [f"{pg} + {sg}", short_modern]

    # Harvest explicit first-sentence `literally "..."` glosses
    ml = FORMULA_LITERAL_RX.search(first_sent)
    if ml and re.match(r"^[a-z]{4,16}$", word_id):
        lit = ml.group(1).strip().rstrip(".,;:").strip()
        if (
            4 <= len(lit) <= 42
            and lit.lower() != word_id.lower()
            and not lit.lower().startswith(word_id[:5].lower())
            and not short_modern.lower().startswith(lit.lower())
        ):
            if lit and not (len(lit) > 1 and lit[0].isupper() and lit[1].isupper()):
                lit = lit[0].lower() + lit[1:]
            return [lit, short_modern]

    # Harvest non-tautological concrete historical metaphor etymons ("Latin capitellum ('small head')")
    if "+" not in first_sent and not is_clipping and re.match(r"^[a-z]{4,16}$", word_id):
        if not word_id.endswith(("ly", "ness", "ings", "ers", "ed")):
            clause = re.split(r"\b(?:named after|used for|related to)\b", first_sent, flags=re.I)[0]
            matches = list(FORMULA_HIST_SINGLE_RX.finditer(clause))
            if matches:
                raw_g = matches[-1].group(2).split(";")[0].strip()
                raw_g = re.sub(r"\[[^\]]*\]", "", raw_g).strip(" ,;:-").lower()
                if 3 <= len(raw_g) <= 36 and not any(b in raw_g for b in FORMULA_BAD_META_WORDS):
                    w_stem = word_id[:4]
                    g_words = re.findall(r"[a-z]{3,}", raw_g)
                    mod_low = short_modern.lower()
                    if g_words and not any(gw.startswith(w_stem) or word_id.startswith(gw[:4]) for gw in g_words if len(gw) >= 4):
                        # Require zero content-word overlap with modern gloss so only genuine metaphorical shifts qualify
                        content_g = [gw for gw in g_words if len(gw) >= 4 and gw not in FORMULA_STOPWORDS]
                        if content_g and not any(gw in mod_low or gw[:4] in mod_low for gw in content_g):
                            return [raw_g, short_modern]

    return None


def clean_greek_diacritics(text: str) -> str:
    if not text:
        return text
    # Remove detached combining breve (U+0306) and precomposed Latin/Greek breve vowels (ŭ, ĭ, ᾰ, etc.),
    # then NFC-recompose so polytonic accents sit crisply on Greek & transliterated letters.
    out = text.translate(GREEK_LENGTH_MAP)
    out = unicodedata.normalize("NFD", out)
    out = out.replace("\u0306", "")
    # Strip combining macron on Greek letters only (keep Latin macrons like ā, ē, ī, ō, ū intact)
    out = re.sub(r"([\u0370-\u03ff\u1f00-\u1fff])\u0304", r"\1", out)
    return unicodedata.normalize("NFC", out)


def normalize_archaic_quote(text: str) -> str:
    if not text:
        return text
    # Replace archaic long-s (ſ -> s) and Early Modern double-v (vv -> w, e.g. vvhereof -> whereof, novv -> now)
    out = text.replace("ſ", "s")
    if "vv" in out or "VV" in out or "Vv" in out:
        def _rep_vv(m: re.Match[str]) -> str:
            s = m.group(0)
            return "W" if s[0].isupper() else "w"
        out = ARCHAIC_VV_RX.sub(_rep_vv, out)
    return out


def is_archaic_quote(text: str) -> bool:
    return ("ſ" in text) or bool(ARCHAIC_VV_RX.search(text))


GLUED_ETYMON_TAG_RX = re.compile(
    r"(?:(?<=[\-\)])(?:redup|back-form|deverb|slbor|ubor|lbor|influ|calq|bor|inh|der|nom|aff|cmp|vr)|(?:deverb|slbor|ubor|lbor))\.$|"
    r"(?<=[\-\)])(?:redup|back-form|deverb|slbor|ubor|lbor|influ|calq|bor|inh|der|nom|aff|cmp|vr)$|"
    r"(?:deverb|slbor|ubor|lbor)$",
    re.I,
)
DIRECT_FORM_OVERRIDES = {
    "carbōneml": "carbōnem",
    "spatiuml": "spatium",
    "acidu": "acidus",
    "stabili": "stabilis",
    "*bʰeh₂ǵosder": "*bʰeh₂ǵos",
    "baggibor": "baggi",
    "baguebor": "bague",
}
PIE_VERB_HINTS = {
    "change", "fare", "bear", "think", "turn", "beat", "grow", "bind", "stay",
    "cut", "shine", "flow", "swell", "weave", "strike", "reach", "spread",
    "bend", "move", "leap", "burn", "split", "twist", "cover", "rub", "press",
    "pour", "pierce", "love", "live", "fall", "give", "grab", "hide", "know",
}


def sanitize_root_display_form(lang: str, form: str) -> tuple[str, str]:
    """Returns (clean_form, extracted_paren_sense_if_any)."""
    f = clean_greek_diacritics(form or "").strip()
    if f in DIRECT_FORM_OVERRIDES:
        f = DIRECT_FORM_OVERRIDES[f]
    f = GLUED_ETYMON_TAG_RX.sub("", f).strip()
    paren_hint = ""
    pm = re.search(r"\s*\(([^()]{1,35})\)\s*$", f)
    if pm:
        inner = pm.group(1).strip()
        prefix_part = f[: pm.start()].strip()
        # Strip redundant Latin transliteration on non-Latin scripts (e.g. βίος (bíos) -> βίος)
        if re.search(r"[^\u0000-\u024F\u1E00-\u1EFF*()-]", prefix_part):
            f = prefix_part
        elif lang.endswith("-pro") and re.match(r"^[a-z ,/-]+$", inner):
            paren_hint = f"to {inner}" if inner in PIE_VERB_HINTS else inner
            f = prefix_part
    return f, paren_hint


def clean_root_meaning(root_id: str, lang: str, clean_form: str, meaning: str, paren_hint: str = "") -> str:
    if root_id in ROOT_MEANING_FIXES:
        return ROOT_MEANING_FIXES[root_id]
    famous = FAMOUS_ROOT_GLOSSES.get((lang, clean_form))
    if famous:
        return famous
    is_generic = (not meaning) or bool(re.search(r"\broot$", meaning.strip(), re.I))
    if is_generic and paren_hint:
        return paren_hint
    if not meaning:
        return meaning
    # Deduplicate repeated semicolon clauses like "here; here"
    parts = [p.strip() for p in meaning.split(";") if p.strip()]
    seen: set[str] = set()
    uniq: list[str] = []
    for p in parts:
        k = p.lower()
        if k not in seen:
            seen.add(k)
            uniq.append(p)
    return "; ".join(uniq)


IPA_FIX_OVERRIDES = {
    "distrain": "/dɪˈstɹeɪn/",
    "disyllable": "/daɪˈsɪləbəl/",
}

IPA_UNCONDITIONAL_OVERRIDES = {
    ("facade", "/fəˈseɪd/"): "/fəˈsɑːd/",
    ("coin", "/ˈkwaɪn/"): "/kɔɪn/",
    ("angle", "/ˈeɪŋ.ɡəl/"): "/ˈæŋ.ɡəl/",
}

# Regional Indian (ɖ, ʈ, ɳ, ɽ, ɭ) / Aus-NZ-Scot (ʉ, ɐ, æɪ, ʌʊ, æʊ) / narrow SSB (ɵ) markers
REGIONAL_IPA_RX = re.compile(r"[ɖʈɳɽɭɵʉɐɘɯɤɨ]|æɪ|ʌʊ|æʊ|ɐʉ|əʉ")

IPA_TOFU_STRIP_RX = re.compile(r"[\u0361\u035c\u032f\u031a\u031d-\u0320\u0325\u032a\u032c\u02d4]")
IPA_NORM_MAP = str.maketrans({
    "\u1d7b": "ɪ",  # ᵻ -> ɪ
    "\u1d7f": "ʊ",  # ᵿ -> ʊ
    "\u0275": "ʊ",  # ɵ -> ʊ (narrow SSB FOOT vowel -> standard RP /ʊ/)
    "\u026b": "l",  # ɫ -> l
    "\u00e4": "ɑ",  # ä -> ɑ
})


def is_clean_standard_phonemic(ipa_str: str) -> bool:
    s = (ipa_str or "").strip()
    if not (s.startswith("/") and "/" in s[1:]):
        return False
    if s.startswith("/-") or s.endswith("-/"):
        return False
    return not bool(REGIONAL_IPA_RX.search(s))


def sanitize_ipa(ipa_str: str, wid: str = "") -> str:
    if not ipa_str:
        return ipa_str
    if (wid, ipa_str) in IPA_UNCONDITIONAL_OVERRIDES:
        return IPA_UNCONDITIONAL_OVERRIDES[(wid, ipa_str)]
    if wid in IPA_FIX_OVERRIDES and re.search(r"[āēīōū]", ipa_str):
        return IPA_FIX_OVERRIDES[wid]
    out = IPA_TOFU_STRIP_RX.sub("", ipa_str)
    out = out.translate(IPA_NORM_MAP)
    return out


WIKI_LINK_RX = re.compile(r"\[\[(?:[^|\]]+\|)?([^\]]+)\]\]")
LEADING_CAPTION_TAIL_RX = re.compile(r"^[^\[\]]*\]\]\s*")
WIKI_TEMPLATE_RX = re.compile(r"\{\{([^{}|]+)(?:\|[^{}]*)?\}\}")


def clean_wiki_markup(text: str) -> str:
    if not text:
        return text
    out = text
    if "]]" in out and "[[" not in out.split("]]")[0]:
        out = LEADING_CAPTION_TAIL_RX.sub("", out)
    if "[[" in out or "]]" in out:
        out = WIKI_LINK_RX.sub(r"\1", out)
        out = out.replace("[[", "").replace("]]", "")
    if "{{" in out:
        out = WIKI_TEMPLATE_RX.sub(r"\1", out)
        out = re.sub(r"\{\{[^{}]*\}\}", "", out)
    return out.strip()


def main() -> int:
    data_dir = sys.argv[1] if len(sys.argv) > 1 else "public/data"
    shards_dir = os.path.join(data_dir, "shards")
    shard_files = sorted(glob.glob(os.path.join(shards_dir, "*.json")))
    if not shard_files:
        print(f"No shards found in {shards_dir}", file=sys.stderr)
        return 1

    attestations: dict[str, str] = {}
    cognates_by_word: dict[str, list[list[str]]] = {}
    formulas: dict[str, list[str]] = {}
    root_agg: dict[str, dict[str, list[str]]] = {}
    stripped_root_words: dict[str, set[str]] = {
        "ine-pro:*h₂el-": set(),
        "ine-pro:*h₃ed-": set(),
        "ine-pro:*lewh₁-": set(),
        "gem-pro:*leusana": set(),
    }
    promoted_primary_ipa: dict[str, str] = {}
    promoted_primary_gloss: dict[str, str] = {}
    word_lineages: dict[str, list[dict[str, Any]]] = {}
    shard_doublets_raw: dict[str, tuple[list[str], list[dict[str, Any]], bool]] = {}
    cleaned_quotes = 0

    BOGUS_ROOT_IDS = {"fro:oh"}
    INLINE_ETYM_GLOSS_RX = re.compile(
        r"([*\w\u00C0-\u024F\u0370-\u03FF\u1F00-\u1FFF\u1E00-\u1EFF\u0600-\u06FFʰʷʸʲ₁₂₃-]+)"
        r"(?:\s*\([^()“”\"']{1,36}\))?(?:,\s*[^(“\"'\n]{1,28})?\s*\((?:[^()“”\"']{0,32},\s*)?[“\"']([^”\"'()]{2,75})[”\"']\)"
    )

    BRANCH_MEANING_FIXES: dict[str, str] = {
        "*lóǵos": "word, speech, account",
        "*pʰōnā́": "voice, sound",
        "*grə́pʰō": "to carve, write",
        "*h₁n̥tér": "between, within",
        "*dʰóh₁mos": "judgment, state, domain",
        "*polh₁ús": "much, many",
        "*ml̥tós": "much, many",
        "*bʰlewH-": "to overflow, flow",
        "*h₂ewsér": "air, mist, morning",
        "*dʰeh₁k-": "to make, do, put",
        "*h₂énts": "in front, opposite",
        "*h₁éps": "work, abundance",
        "*ph₂énts": "all, whole",
        "*séks-u-s": "division, sex",
        "*trís": "thrice, three times",
        "*θakos": "making, doing",
        "*pāwər": "fire",
        "*mégas": "big, great",
        "*sal(V)wos": "whole, safe",
        "*segnom": "mark, sign",
        "*mónwos": "alone, single",
        "الزَرْنِيخ": "yellow arsenic, orpiment",
        "כוחלא": "kohl, antimony powder",
    }

    def _fold_key(s: str) -> str:
        # Strip only combining diacritics (Mn) while preserving PIE ʰʷʲ₁₂₃ and Greek/Arabic/Hebrew letters!
        nfd = unicodedata.normalize("NFD", s or "")
        stripped = "".join(ch for ch in nfd if unicodedata.category(ch) != "Mn")
        return unicodedata.normalize("NFC", stripped).lower().strip()

    def _lang_family(ln: str) -> str:
        l = (ln or "").lower()
        if "greek" in l or "hellenic" in l:
            return "grk"
        if any(k in l for k in ("germanic", "old english", "middle english", "norse", "dutch", "saxon", "frisian", "gothic")):
            return "gmc"
        if any(k in l for k in ("latin", "italic", "french", "norman", "italian", "spanish", "portuguese", "occitan")):
            return "lat"
        if "indo-european" in l:
            return "pie"
        return l

    def _stem_keys(raw_s: str) -> list[str]:
        clean_s, _ = sanitize_root_display_form("", raw_s)
        f = _fold_key(clean_s)
        keys = [f]
        nh = f.strip("-")
        if nh and nh != f:
            keys.append(nh)
        for suf in ("ος", "ον", "ης", "ας", "ις", "υς", "ω", "ειν", "μα", "ια", "η", "α", "ο"):
            if nh.endswith(suf) and len(nh) - len(suf) >= 2:
                keys.append(nh[: -len(suf)])
        for suf in (
            "eh₁yeti", "eyeti", "yeti", "eti", "ti",
            "ionem", "tionem", "tio", "arius", "orius", "abilis", "ibilis",
            "are", "ere", "ire", "ari", "eri", "iri", "atus", "itus", "tus",
            "janą", "ōną", "aną", "ana", "ona", "jana",
            "us", "um", "is", "os", "on", "ae", "em", "en", "an", "az", "iz", "uz", "a", "i", "o", "u", "s", "t",
        ):
            if nh.endswith(suf) and len(nh) - len(suf) >= 3:
                keys.append(nh[: -len(suf)])
        return [k for k in dict.fromkeys(keys) if len(k.lstrip("*")) >= 2]

    form_gloss_votes: dict[tuple[str, str], Counter[str]] = {}
    family_gloss_votes: dict[tuple[str, str], Counter[str]] = {}
    any_form_gloss_votes: dict[str, Counter[str]] = {}

    def _record_gloss(lang_name: str, form_str: str, gloss_str: str, weight: int = 1) -> None:
        g = re.split(r'[“”"]', (gloss_str or "").strip().strip("“”\"'"))[0].strip().rstrip(";:,")
        if not g or len(g) < 2 or g.startswith("-") or re.search(r"\broot$", g, re.I):
            return
        if len(g) > 68 and ";" in g:
            g = g.split(";")[0].strip()
        fam = _lang_family(lang_name)
        lk = (lang_name or "").strip().lower()
        for idx_k, k in enumerate(_stem_keys(form_str)):
            vw = weight * (3 if idx_k <= 1 else 1)
            if lk:
                form_gloss_votes.setdefault((lk, k), Counter())[g] += vw
            if fam:
                family_gloss_votes.setdefault((fam, k), Counter())[g] += vw
            if idx_k <= 1:
                any_form_gloss_votes.setdefault(k, Counter())[g] += vw

    # Seed root_agg with curated verified living cognates first
    for rid, items in CURATED_ROOT_COGNATES.items():
        root_agg[rid] = {item[0]: item for item in items}

    DEMOTE_HOMOGRAPH_TAGS = {"obsolete", "dialectal"}

    for sf in shard_files:
        with open(sf, "r", encoding="utf-8") as fh:
            shard = json.load(fh)
        shard_dirty = False

        for wid, dossier in shard.items():
            # 0. Remove bogus collision rootIds (e.g. fro:oh grouping 'oh', 'ope', 'smoko', 'rego')
            if any(b in (dossier.get("rootIds") or []) for b in BOGUS_ROOT_IDS):
                dossier["rootIds"] = [r for r in (dossier.get("rootIds") or []) if r not in BOGUS_ROOT_IDS]
                shard_dirty = True

            # 1. Strip bogus suffix pollution:
            #    - Latin -ālis (*h₂élis) polluting ine-pro:*h₂el- ("to nourish")
            #    - Latin -ōsus (*-o-h₃d-s) polluting ine-pro:*h₃ed- ("to bite")
            #    - English -less (-lēas) polluting ine-pro:*lewh₁- ("to loosen") & gem-pro:*leusana ("to lose")
            lineage = dossier.get("lineage") or []
            root_ids = list(dossier.get("rootIds") or [])

            has_bogus_h2elis = any(
                "h₂élis" in (st.get("form") or "") or "h2elis" in (st.get("form") or "").lower()
                for st in lineage
            )
            if has_bogus_h2elis:
                if "ine-pro:*h₂el-" in root_ids:
                    root_ids = [r for r in root_ids if r != "ine-pro:*h₂el-"]
                    stripped_root_words["ine-pro:*h₂el-"].add(wid)
                    shard_dirty = True
                new_lineage = [
                    st for st in lineage
                    if not (
                        (st.get("lang") == "ine-pro" and (st.get("form") or "").startswith("*h₂el"))
                        or "h₂élis" in (st.get("form") or "")
                    )
                ]
                if len(new_lineage) != len(lineage):
                    dossier["lineage"] = new_lineage
                    lineage = new_lineage
                    shard_dirty = True

            if "ine-pro:*h₃ed-" in root_ids and wid.endswith("ous") and wid not in ("odious",):
                root_ids = [r for r in root_ids if r != "ine-pro:*h₃ed-"]
                stripped_root_words["ine-pro:*h₃ed-"].add(wid)
                shard_dirty = True

            if (wid.endswith("less") or wid.endswith("lessly") or wid.endswith("lessness")) and not wid.startswith("less"):
                for lrid in ("ine-pro:*lewh₁-", "gem-pro:*leusana"):
                    if lrid in root_ids:
                        root_ids = [r for r in root_ids if r != lrid]
                        stripped_root_words[lrid].add(wid)
                        shard_dirty = True

            if root_ids != (dossier.get("rootIds") or []):
                dossier["rootIds"] = root_ids

            # 2. Clean detached Greek vrachy/breve accents in lineage forms & harvest lineage glosses
            for st in lineage:
                raw_f = st.get("form") or ""
                clean_f = clean_greek_diacritics(raw_f)
                if clean_f != raw_f:
                    st["form"] = clean_f
                    shard_dirty = True
                if st.get("meaning"):
                    _record_gloss(st.get("langName") or "", clean_f, st["meaning"], 2)
            word_lineages[wid] = lineage

            # 3. Prefer modern example quotes over archaic Early Modern quotes, normalize long-s / vv,
            #    strip stray wiki markup, deduplicate identical (pos, gloss) senses, and promote modern senses
            #    ahead of obsolete/dialectal homograph-first senses.
            raw_senses = dossier.get("senses") or []
            deduped_senses: list[dict[str, Any]] = []
            sense_key_idx: dict[tuple[str, str], int] = {}
            senses_changed = False
            for sense in raw_senses:
                gloss = clean_wiki_markup(sense.get("gloss") or "")
                if gloss != (sense.get("gloss") or ""):
                    sense["gloss"] = gloss
                    senses_changed = True
                exs = sense.get("examples")
                if exs:
                    filtered_exs = [
                        clean_wiki_markup(normalize_archaic_quote(e))
                        for e in exs
                        if e and not e.lstrip().startswith("{{quote-")
                    ]
                    filtered_exs = [e for e in filtered_exs if len(e) >= 4]
                    if len(filtered_exs) > 1:
                        modern = [e for e in filtered_exs if not is_archaic_quote(e)]
                        archaic = [e for e in filtered_exs if is_archaic_quote(e)]
                        filtered_exs = modern + archaic
                    if filtered_exs != sense.get("examples"):
                        sense["examples"] = filtered_exs
                        cleaned_quotes += 1
                        senses_changed = True

                skey = ((sense.get("pos") or "").strip().lower(), re.sub(r"\s+", " ", gloss.strip().lower()))
                if skey[1] and skey in sense_key_idx:
                    existing = deduped_senses[sense_key_idx[skey]]
                    if sense.get("examples"):
                        ex_list = existing.setdefault("examples", [])
                        for ex in sense["examples"]:
                            if ex not in ex_list:
                                ex_list.append(ex)
                    if sense.get("synonyms"):
                        syn_list = existing.setdefault("synonyms", [])
                        for syn in sense["synonyms"]:
                            if syn not in syn_list:
                                syn_list.append(syn)
                    senses_changed = True
                    continue
                if skey[1]:
                    sense_key_idx[skey] = len(deduped_senses)
                deduped_senses.append(sense)

            if len(deduped_senses) >= 2 and (set(deduped_senses[0].get("tags") or []) & DEMOTE_HOMOGRAPH_TAGS):
                live_senses = [s for s in deduped_senses if not (set(s.get("tags") or []) & DEMOTE_HOMOGRAPH_TAGS)]
                dead_senses = [s for s in deduped_senses if (set(s.get("tags") or []) & DEMOTE_HOMOGRAPH_TAGS)]
                if live_senses:
                    deduped_senses = live_senses + dead_senses
                    senses_changed = True

            if senses_changed:
                dossier["senses"] = deduped_senses
                shard_dirty = True
            if deduped_senses and deduped_senses[0].get("gloss"):
                promoted_primary_gloss[wid] = deduped_senses[0]["gloss"][:120]

            # Clean stray wiki markup in etymologyText & harvest inline historical glosses
            et_raw = dossier.get("etymologyText") or ""
            et_clean = clean_wiki_markup(et_raw)
            if et_clean != et_raw:
                dossier["etymologyText"] = et_clean
                shard_dirty = True
            if et_clean:
                for gm in INLINE_ETYM_GLOSS_RX.finditer(et_clean):
                    _record_gloss("", gm.group(1), gm.group(2), 1)

            # 4. Sanitize IPA strings across us/uk/other & promote standard GenAm/RP over untagged regional IPA
            ipa_obj = dossier.get("ipa")
            if isinstance(ipa_obj, dict):
                other_list = [x for x in (ipa_obj.get("other") or []) if isinstance(x, str)]
                for slot in ("us", "uk"):
                    val = ipa_obj.get(slot)
                    if isinstance(val, str) and val:
                        if slot == "us" and REGIONAL_IPA_RX.search(val):
                            promoted = next((c for c in other_list if is_clean_standard_phonemic(c)), None)
                            if promoted:
                                val = promoted
                                ipa_obj[slot] = val
                                shard_dirty = True
                        clean_val = sanitize_ipa(val, wid)
                        if clean_val != ipa_obj.get(slot):
                            ipa_obj[slot] = clean_val
                            shard_dirty = True
                if other_list:
                    clean_other = [sanitize_ipa(x, wid) for x in other_list]
                    if clean_other != ipa_obj.get("other"):
                        ipa_obj["other"] = clean_other
                        shard_dirty = True
                prim = ipa_obj.get("us") or ipa_obj.get("uk")
                if isinstance(prim, str) and prim:
                    promoted_primary_ipa[wid] = prim

            # 5. Re-bucket mislabeled UK (Vealhurl) & AU Wikimedia recordings cleanly and strip En-uk phrase clips ("a bottle", "to draw")
            audio = dossier.get("audio")
            if isinstance(audio, dict) and audio:
                us_url = audio.get("us")
                uk_url = audio.get("uk")
                if us_url:
                    fn = us_url.split("/")[-1]
                    is_uk_speaker = (
                        fn.startswith("En-uk-")
                        or fn.startswith("En-gb-")
                        or "Vealhurl" in fn
                        or "Tesco250" in fn
                        or "I_learned_some_phrases" in fn
                        or "Back_ache" in fn
                        or "Pvanp7" in fn
                    )
                    is_au_speaker = bool(re.match(r"^en-au[-_]", fn, re.I))
                    if is_uk_speaker:
                        if not uk_url:
                            audio["uk"] = us_url
                            uk_url = us_url
                        del audio["us"]
                        shard_dirty = True
                    elif is_au_speaker:
                        audio["au"] = us_url
                        del audio["us"]
                        shard_dirty = True
                if uk_url:
                    fn_uk = uk_url.split("/")[-1]
                    if re.match(r"^En-uk-(?:a|to|the)_", fn_uk, re.I):
                        del audio["uk"]
                        shard_dirty = True

            att = extract_attestation(wid, dossier)
            if att:
                attestations[wid] = att

            formula = extract_auto_formula(wid, dossier)
            if formula:
                formulas[wid] = formula

            dbl_list = [x.strip().lower() for x in (dossier.get("doublets") or []) if isinstance(x, str) and x.strip()]
            if dbl_list:
                aud_d = dossier.get("audio") or {}
                has_aud = bool(aud_d.get("us") or aud_d.get("uk"))
                shard_doublets_raw[wid] = (dbl_list, dossier.get("lineage") or [], has_aud)

            cogs = extract_living_cognates(dossier.get("etymologyText") or "")
            if cogs:
                cognates_by_word[wid] = cogs
                rids = dossier.get("rootIds") or []
                if len(rids) == 1:
                    rid = rids[0]
                    if rid not in CURATED_ROOT_COGNATES:
                        bucket = root_agg.setdefault(rid, {})
                        for item in cogs:
                            if item[0] not in bucket and len(bucket) < 5:
                                bucket[item[0]] = item

        if shard_dirty:
            with open(sf, "w", encoding="utf-8") as fh:
                json.dump(shard, fh, separators=(",", ":"), ensure_ascii=False)

    # Sanitize roots.json in-place (clean forms, rescue missing root & 91%+ branch meanings, strip suffix-polluted links)
    roots_path = os.path.join(data_dir, "roots.json")
    roots_by_id: dict[str, dict[str, Any]] = {}
    if os.path.exists(roots_path):
        with open(roots_path, "r", encoding="utf-8") as fh:
            roots_data = json.load(fh)
        roots_data = [r for r in roots_data if r.get("id") not in BOGUS_ROOT_IDS]

        # Pass 1: clean root forms & meanings and register all verified root meanings into stem-gloss vote tables
        for r in roots_data:
            lang = r.get("lang") or ""
            lang_name = r.get("langName") or ""
            clean_f, paren_hint = sanitize_root_display_form(lang, r.get("form") or "")
            r["form"] = clean_f
            m = clean_root_meaning(r["id"], lang, clean_f, r.get("meaning") or "", paren_hint)
            if (not m) or re.search(r"\broot$", m.strip(), re.I):
                fk = _fold_key(clean_f)
                votes = form_gloss_votes.get((lang_name.lower(), fk)) or any_form_gloss_votes.get(fk)
                if votes:
                    m = votes.most_common(1)[0][0]
            r["meaning"] = m
            if m and not re.search(r"\broot$", m.strip(), re.I):
                _record_gloss(lang_name, clean_f, m, 3)

        # Pass 2: sanitize branch forms & resolve missing intermediate branch meanings
        for r in roots_data:
            r_meaning = r.get("meaning") or ""
            r_fam = _lang_family(r.get("langName") or "")
            for b in r.get("branches") or []:
                bf = clean_greek_diacritics(b.get("form") or "")
                b_lang_name = (b.get("langName") or "").strip()
                if not re.match(r"^(?:direct|other)\b", bf, re.I):
                    has_lang_prefix = bool(b_lang_name and bf.lower().startswith(b_lang_name.lower() + " "))
                    stripped_bf = bf[len(b_lang_name):].strip() if has_lang_prefix else bf
                    clean_stripped, b_paren_hint = sanitize_root_display_form("", stripped_bf)
                    bf = f"{b_lang_name} {clean_stripped}" if (has_lang_prefix and b_lang_name) else clean_stripped
                    b["form"] = bf

                    if b.get("meaning"):
                        b["meaning"] = re.split(r'[“”"]', b["meaning"])[0].strip().rstrip(";:,")
                    else:
                        b_fam = _lang_family(b_lang_name)
                        resolved_bm = BRANCH_MEANING_FIXES.get(clean_stripped) or b_paren_hint
                        if not resolved_bm:
                            for idx_k, k in enumerate(_stem_keys(clean_stripped)):
                                bvotes = (
                                    form_gloss_votes.get((b_lang_name.lower(), k))
                                    or family_gloss_votes.get((b_fam, k))
                                    or (any_form_gloss_votes.get(k) if idx_k <= 1 else None)
                                )
                                if bvotes:
                                    resolved_bm = bvotes.most_common(1)[0][0]
                                    break
                        if not resolved_bm:
                            dv: Counter[str] = Counter()
                            for wid in b.get("wordIds") or []:
                                lin = word_lineages.get(wid) or []
                                for j, st in enumerate(lin):
                                    st_clean, _ = sanitize_root_display_form("", st.get("form") or "")
                                    if st_clean == clean_stripped:
                                        if st.get("meaning") and not re.search(r"\broot$", st["meaning"].strip(), re.I):
                                            dv[st["meaning"]] += 3
                                        elif j + 1 < len(lin) and lin[j + 1].get("meaning") and not re.search(r"\broot$", lin[j + 1]["meaning"].strip(), re.I):
                                            dv[lin[j + 1]["meaning"]] += 1
                            if dv:
                                resolved_bm = re.split(r'[“”"]', dv.most_common(1)[0][0])[0].strip()
                        if not resolved_bm and b_fam == r_fam and r_meaning and not re.search(r"\broot$", r_meaning.strip(), re.I):
                            resolved_bm = r_meaning
                        if resolved_bm:
                            b["meaning"] = resolved_bm
                else:
                    b["form"] = bf

            stripped_set = stripped_root_words.get(r["id"])
            if stripped_set:
                r["wordIds"] = [w for w in (r.get("wordIds") or []) if w not in stripped_set]
                r["totalWords"] = len(r["wordIds"])
                for b in r.get("branches") or []:
                    b["wordIds"] = [w for w in (b.get("wordIds") or []) if w not in stripped_set]
                r["branches"] = [b for b in (r.get("branches") or []) if b.get("wordIds")]
            roots_by_id[r["id"]] = r
        roots_data = [r for r in roots_data if r.get("totalWords", 0) >= 2]
        roots_data.sort(key=lambda r: r.get("totalWords", 0), reverse=True)
        with open(roots_path, "w", encoding="utf-8") as fh:
            json.dump(roots_data, fh, separators=(",", ":"), ensure_ascii=False)

    # Sanitize index.json in-place so IPA strings, shortGloss & rootIds stay 100% consistent with shards & roots.json
    index_path = os.path.join(data_dir, "index.json")
    raw_idx_rows: list[list[Any]] = []
    if os.path.exists(index_path):
        with open(index_path, "r", encoding="utf-8") as fh:
            raw_idx_rows = json.load(fh)
        idx_dirty = False
        for row in raw_idx_rows:
            wid = row[0]
            target_ipa = promoted_primary_ipa.get(wid) or (sanitize_ipa(row[3], wid) if row[3] else "")
            if target_ipa and target_ipa != row[3]:
                row[3] = target_ipa
                idx_dirty = True
            target_gloss = promoted_primary_gloss.get(wid)
            if target_gloss and target_gloss != row[7]:
                row[7] = target_gloss
                idx_dirty = True
            new_rids = [
                rid for rid in row[6]
                if rid not in BOGUS_ROOT_IDS and wid not in stripped_root_words.get(rid, set())
            ]
            if new_rids != row[6]:
                row[6] = new_rids
                idx_dirty = True
        if idx_dirty:
            with open(index_path, "w", encoding="utf-8") as fh:
                json.dump(raw_idx_rows, fh, separators=(",", ":"), ensure_ascii=False)

    # Sort cognates cleanly by language display priority
    lang_priority = {"FR": 1, "ES": 2, "IT": 3, "PT": 4, "DE": 5, "NL": 6, "EL": 7, "SV": 8, "NO": 9, "DA": 10}
    by_root: dict[str, list[list[str]]] = {}
    for rid, bucket in root_agg.items():
        if len(bucket) >= 2:
            items = sorted(bucket.values(), key=lambda x: lang_priority.get(x[0], 50))
            by_root[rid] = items[:5]

    att_path = os.path.join(data_dir, "attestations.json")
    cog_path = os.path.join(data_dir, "cognates.json")
    for_path = os.path.join(data_dir, "formulas.json")
    dbl_path = os.path.join(data_dir, "doublets.json")

    with open(att_path, "w", encoding="utf-8") as fh:
        json.dump(attestations, fh, separators=(",", ":"), ensure_ascii=False)
    with open(cog_path, "w", encoding="utf-8") as fh:
        json.dump({"byRoot": by_root, "byWord": cognates_by_word}, fh, separators=(",", ":"), ensure_ascii=False)
    with open(for_path, "w", encoding="utf-8") as fh:
        json.dump(formulas, fh, separators=(",", ":"), ensure_ascii=False)

    # Build expanded ~1,000+ pair verified etymological doublets dataset (curated + verified Wiktionary doublets)
    curated_dbl_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "curated_doublets.json")
    merged_doublets: list[dict[str, str]] = []
    seen_dbl_pairs: set[str] = set()
    word_dbl_counts: Counter[str] = Counter()
    idx_lookup = {row[0]: row for row in raw_idx_rows}

    if os.path.exists(curated_dbl_path):
        with open(curated_dbl_path, "r", encoding="utf-8") as fh:
            for item in json.load(fh):
                l_w = item["left"].lower()
                r_w = item["right"].lower()
                if l_w in idx_lookup and r_w in idx_lookup and l_w != r_w:
                    pkey = "|".join(sorted((l_w, r_w)))
                    if pkey not in seen_dbl_pairs:
                        seen_dbl_pairs.add(pkey)
                        word_dbl_counts[l_w] += 1
                        word_dbl_counts[r_w] += 1
                        merged_doublets.append(item)

    dbl_bad_word_rx = re.compile(
        r"^(?:fuck|fucker|fucking|fucked|motherfucker|shit|shitty|bullshit|cunt|cock|dick|pussy|twat|"
        r"whore|slut|bitch|asshole|arsehole|bastard|piss|wank|dildo|semen|penis|vagina|anus|rape|rapist|"
        r"nigger|nigga|negro|faggot|fag|kike|spic|wetback|chink|gook|coon|tranny|retard|retarded)$",
        re.I,
    )
    dbl_bad_gloss_rx = re.compile(
        r"\b(?:vulgar|profanity|slur|derogatory|pejorative|offensive|obsolete|archaic|dialectal|"
        r"eye dialect|misspelling|alternative form|alternative spelling|plural of|surname|given name|"
        r"acronym|initialism)\b",
        re.I,
    )
    us_uk_subs = [
        (re.compile(r"our$"), "or"),
        (re.compile(r"re$"), "er"),
        (re.compile(r"ise$"), "ize"),
        (re.compile(r"isation$"), "ization"),
        (re.compile(r"ogue$"), "og"),
        (re.compile(r"ae"), "e"),
        (re.compile(r"oe"), "e"),
        (re.compile(r"ll"), "l"),
        (re.compile(r"y$"), "ie"),
    ]

    def _is_trivial_doublet(a: str, b: str) -> bool:
        if a.startswith(b) or b.startswith(a) or a.endswith(b) or b.endswith(a):
            return True
        if a[:5] == b[:5]:
            return True
        if abs(len(a) - len(b)) <= 1 and a[:4] == b[:4]:
            return True
        for rx_s, rep_s in us_uk_subs:
            if rx_s.sub(rep_s, a) == b or rx_s.sub(rep_s, b) == a:
                return True
        return False

    def _short_dbl_gloss(g: str) -> str:
        s = re.sub(r"^\([^()]{1,28}\)\s*", "", (g or "").strip())
        s = s.split(";")[0].split(". ")[0].strip().rstrip(".,;:")
        if len(s) > 48:
            s = s[:45].rsplit(" ", 1)[0].rstrip(",;:") + "…"
        if s and not (len(s) > 1 and s[0].isupper() and s[1].isupper()):
            s = s[0].lower() + s[1:]
        return s

    harvested_dbls: list[tuple[int, dict[str, str]]] = []
    cand_seen: set[str] = set(seen_dbl_pairs)
    for wid, (dbl_targets, lin_a, aud_a) in shard_doublets_raw.items():
        row_a = idx_lookup.get(wid)
        if not row_a or not re.match(r"^[a-z]{3,14}$", wid):
            continue
        if dbl_bad_word_rx.match(wid) or dbl_bad_gloss_rx.search(row_a[7] or ""):
            continue
        tier_a = row_a[5]
        if tier_a > 2 and not (aud_a and len(wid) >= 5):
            continue

        for b in dbl_targets:
            pkey = "|".join(sorted((wid, b)))
            if wid == b or pkey in cand_seen:
                continue
            row_b = idx_lookup.get(b)
            if not row_b or not re.match(r"^[a-z]{3,14}$", b):
                continue
            if dbl_bad_word_rx.match(b) or dbl_bad_gloss_rx.search(row_b[7] or ""):
                continue
            raw_b = shard_doublets_raw.get(b)
            aud_b = raw_b[2] if raw_b else False
            tier_b = row_b[5]
            if tier_b > 2 and not (aud_b and len(b) >= 5):
                continue
            if tier_a + tier_b > 4:
                continue
            if _is_trivial_doublet(wid, b):
                continue

            if wid in ("gram", "riff", "tyre", "dahi", "case") or b in ("gram", "riff", "tyre", "dahi", "case"):
                continue

            # Require shared primary Etymology-1 rootId OR reciprocal doublet with a shared lineage step!
            shared_rids = [r for r in (row_a[6] or []) if r in (row_b[6] or [])]
            reciprocal = bool(raw_b and wid in raw_b[0])

            chosen_r = None
            for srid in shared_rids:
                robj = roots_by_id.get(srid)
                if robj and robj.get("meaning") and not re.search(r"\broot$", robj["meaning"], re.I):
                    chosen_r = robj
                    break
            if not chosen_r and reciprocal and lin_a and raw_b and raw_b[1]:
                lb_by_form = {st.get("form"): st for st in raw_b[1] if st.get("form")}
                for sta in lin_a:
                    fa = sta.get("form")
                    if fa and fa in lb_by_form:
                        stb = lb_by_form[fa]
                        lm = (sta.get("meaning") or stb.get("meaning") or "").strip()
                        if not lm:
                            fk_l = _fold_key(fa)
                            l_votes = any_form_gloss_votes.get(fk_l)
                            if l_votes:
                                lm = l_votes.most_common(1)[0][0]
                        if lm and not re.search(r"\broot$", lm, re.I):
                            chosen_r = {
                                "form": fa,
                                "meaning": lm,
                                "langName": sta.get("langName") or stb.get("langName") or "Shared root",
                            }
                            break
            if not chosen_r:
                continue

            left_w, right_w = (wid, b) if wid < b else (b, wid)
            left_row, right_row = (row_a, row_b) if wid < b else (row_b, row_a)
            lg = _short_dbl_gloss(left_row[7] or "")
            rg = _short_dbl_gloss(right_row[7] or "")
            if len(lg) < 3 or len(rg) < 3 or lg.lower() == rg.lower():
                continue

            cand_seen.add(pkey)
            sc = (
                (20 if reciprocal else 0)
                + (18 if tier_a == 1 else 10 if tier_a == 2 else 3)
                + (18 if tier_b == 1 else 10 if tier_b == 2 else 3)
                + (10 if left_w[0] != right_w[0] else 0)
                + (4 if aud_a else 0)
                + (4 if aud_b else 0)
            )
            orig_l = left_row[4] or ""
            orig_r = right_row[4] or ""
            if orig_l and orig_r and orig_l != orig_r and orig_l != "Other" and orig_r != "Other":
                note_text = (
                    f"Both descend from {chosen_r['langName']} {chosen_r['form']} (“{chosen_r['meaning']}”): "
                    f"“{left_w}” ({lg}) via {orig_l} and “{right_w}” ({rg}) via {orig_r}."
                )
            else:
                note_text = (
                    f"Etymological twins from {chosen_r['langName']} {chosen_r['form']} (“{chosen_r['meaning']}”): "
                    f"“{left_w}” ({lg}) and “{right_w}” ({rg})."
                )

            harvested_dbls.append(
                (
                    sc,
                    {
                        "left": left_w,
                        "right": right_w,
                        "source": chosen_r["form"],
                        "sourceLang": chosen_r["langName"],
                        "note": note_text,
                    },
                )
            )

    harvested_dbls.sort(key=lambda x: (-x[0], x[1]["left"], x[1]["right"]))
    for _, item in harvested_dbls:
        lw, rw = item["left"], item["right"]
        if word_dbl_counts[lw] >= 4 or word_dbl_counts[rw] >= 4:
            continue
        word_dbl_counts[lw] += 1
        word_dbl_counts[rw] += 1
        merged_doublets.append(item)
        if len(merged_doublets) >= 1050:
            break

    with open(dbl_path, "w", encoding="utf-8") as fh:
        json.dump(merged_doublets, fh, separators=(",", ":"), ensure_ascii=False)

    # Emit externalized nuances.json (400+ groups) and quotes.json (440+ primary-source quotes)
    etl_dir = os.path.dirname(os.path.abspath(__file__))
    valid_wids = {row[0] for row in raw_idx_rows} if raw_idx_rows else set()

    nuances_path = os.path.join(data_dir, "nuances.json")
    curated_nuances_path = os.path.join(etl_dir, "curated_nuances.json")
    nuances_out: list[dict[str, Any]] = []
    if os.path.exists(curated_nuances_path):
        raw_nuances = json.load(open(curated_nuances_path, "r", encoding="utf-8"))
        for grp in raw_nuances:
            wlist = [w for w in (grp.get("words") or []) if not valid_wids or w.get("word") in valid_wids]
            if len(wlist) >= 2:
                nuances_out.append({"id": grp["id"], "words": wlist})
    with open(nuances_path, "w", encoding="utf-8") as fh:
        json.dump(nuances_out, fh, separators=(",", ":"), ensure_ascii=False)

    quotes_path = os.path.join(data_dir, "quotes.json")
    curated_quotes_path = os.path.join(etl_dir, "curated_quotes.json")
    quotes_out: dict[str, dict[str, str]] = {}
    if os.path.exists(curated_quotes_path):
        raw_quotes = json.load(open(curated_quotes_path, "r", encoding="utf-8"))
        for qw, qobj in raw_quotes.items():
            if not valid_wids or qw in valid_wids:
                quotes_out[qw] = qobj
    with open(quotes_path, "w", encoding="utf-8") as fh:
        json.dump(quotes_out, fh, separators=(",", ":"), ensure_ascii=False)

    # Bidirectionally sync all 1,000+ verified doublets into shard dossier.doublets,
    # collect UK RP IPA overrides for ipa_uk.json, and compute exact Sentence-Context cloze eligibility
    import base64
    dbl_adj: dict[str, list[str]] = {}
    for dp in merged_doublets:
        lw = dp["left"].lower()
        rw = dp["right"].lower()
        dbl_adj.setdefault(lw, []).append(rw)
        dbl_adj.setdefault(rw, []).append(lw)

    ipa_uk_map: dict[str, str] = {}
    has_cloze_wids: set[str] = set()

    def _matches_cloze(text: str, target_word: str) -> bool:
        if not text or len(text.strip()) < 16:
            return False
        esc = re.escape(target_word)
        stem = re.sub(r"[ey]$", "", esc) if len(esc) >= 5 else esc
        rx = re.compile(rf"(\b(?:{esc}|{stem}(?:e?s|e?d|ing|ly|er|est|y|ies|ied))\b)", re.I)
        return bool(rx.search(text))

    for sf in shard_files:
        with open(sf, "r", encoding="utf-8") as fh:
            shard_obj = json.load(fh)
        sf_dirty = False
        for wid, dossier in shard_obj.items():
            # 1. Bidirectional doublets sync
            extra_twins = dbl_adj.get(wid)
            if extra_twins:
                existing_d = [
                    x.strip().lower()
                    for x in (dossier.get("doublets") or [])
                    if isinstance(x, str) and x.strip() and x.strip().lower() != wid and (not valid_wids or x.strip().lower() in valid_wids)
                ]
                merged_d = list(existing_d)
                for tw in extra_twins:
                    if tw != wid and tw not in merged_d and (not valid_wids or tw in valid_wids):
                        merged_d.append(tw)
                if merged_d != (dossier.get("doublets") or []):
                    dossier["doublets"] = merged_d
                    sf_dirty = True

            # 2. UK RP IPA map (only where UK transcription exists and differs from US)
            ipa_d = dossier.get("ipa") or {}
            uk_v = ipa_d.get("uk")
            us_v = ipa_d.get("us")
            if isinstance(uk_v, str) and uk_v and uk_v != us_v:
                ipa_uk_map[wid] = uk_v

            # 3. Cloze eligibility across curated quote OR any sense example
            w_display = dossier.get("word") or wid
            cq = quotes_out.get(wid)
            if cq and _matches_cloze(cq.get("text") or "", w_display):
                has_cloze_wids.add(wid)
            else:
                for s_item in dossier.get("senses") or []:
                    exs = s_item.get("examples") or []
                    if any(_matches_cloze(ex_str, w_display) for ex_str in exs if isinstance(ex_str, str)):
                        has_cloze_wids.add(wid)
                        break

        if sf_dirty:
            with open(sf, "w", encoding="utf-8") as fh:
                json.dump(shard_obj, fh, separators=(",", ":"), ensure_ascii=False)

    ipa_uk_path = os.path.join(data_dir, "ipa_uk.json")
    with open(ipa_uk_path, "w", encoding="utf-8") as fh:
        json.dump(ipa_uk_map, fh, separators=(",", ":"), ensure_ascii=False)

    # Sync curated tracks & curate a 3-year (1,096-word, including leap day) high-quality Word of the Day pool
    collections_path = os.path.join(data_dir, "collections.json")
    daily_summary = ""
    if os.path.exists(collections_path) and os.path.exists(index_path):
        with open(collections_path, "r", encoding="utf-8") as fh:
            collections_data = json.load(fh)
        with open(index_path, "r", encoding="utf-8") as fh:
            raw_index = json.load(fh)
        idx_map = {row[0]: row for row in raw_index}

        sys.path.insert(0, etl_dir)
        import curated_data as _cd
        collections_data["tracks"] = [
            {**t, "wordIds": [w for w in t["wordIds"] if w in idx_map]}
            for t in _cd.CURATED_TRACKS
        ]

        curated_track_words: set[str] = set()
        for track in collections_data.get("tracks") or []:
            curated_track_words.update(track.get("wordIds") or [])

        # Exclude overly plain/everyday concrete nouns unless they have a famous etymology in curated tracks
        plain_everyday = {
            "bottle", "table", "chair", "water", "apple", "bread", "horse", "house",
            "paper", "plate", "spoon", "knife", "shirt", "shoes", "socks", "pants",
            "floor", "grass", "stone", "stick", "clock", "brush", "broom", "bucket",
            "truck", "train", "plane", "wheel", "door", "fence", "river", "cloud",
            "storm", "rainy", "sunny", "green", "black", "white", "brown", "seven",
            "eight", "three", "first", "second", "third", "month", "today", "night",
            "light", "heavy", "small", "large", "short", "thick", "clean", "dirty",
            "happy", "angry", "sleep", "drink", "laugh", "smile", "think", "write",
            "speak", "stand", "bring", "carry", "build", "start", "close", "begin",
            "animal", "person", "people", "family", "mother", "father", "sister",
            "brother", "friend", "school", "garden", "kitchen", "bedroom", "morning",
            "evening", "summer", "winter", "spring", "autumn", "monday", "friday",
            "sunday", "number", "letter", "pencil", "pillow", "blanket", "chicken",
            "butter", "cheese", "pepper", "carrot", "potato", "tomato", "banana",
            "orange", "yellow", "purple", "silver", "golden", "wooden", "plastic",
            "cotton", "jacket", "pocket", "button", "collar", "sleeve", "finger",
            "shoulder", "stomach", "tongue", "throat", "eyebrow", "forehead",
            "general", "special", "regular", "natural", "central", "several",
            "certain", "similar", "popular", "various", "serious", "obvious",
            "curious", "nervous", "famous", "simple", "single", "double", "triple",
            "middle", "bottom", "corner", "center", "circle", "square", "around",
            "behind", "beside", "inside", "outside", "without", "between", "through",
            "because", "however", "instead", "already", "nothing", "someone",
            "another", "neither", "whether", "nothing", "anything", "everything",
        }

        wotd_bad_gloss = re.compile(
            r"\b(testicle|penis|vagina|vulgar|fuck|shit|cunt|whore|asshole|genital|anus|"
            r"scrotum|semen|dildo|erection|masturbat|clitoris|fellatio|orgasm|slut|bitch|"
            r"pussy|dick|buttock|flatulat|urina|defecat|excrement|obsolete|archaic|"
            r"dialectal|slang|derogatory|offensive|pejorative|informal|colloquial|dated|"
            r"rare|historical|alternative spelling|alternative form|plural of|past tense of|"
            r"present participle of|simple past|third-person singular|superlative of|"
            r"comparative of|diminutive of|female equivalent of|initialism|acronym|"
            r"abbreviation of|contraction of|clipping of|eye dialect|misspelling|"
            r"letter of the|chemical element|a surname|a male given name|a female given name)\b",
            re.I,
        )
        wotd_bad_etym = re.compile(
            r"(\{\{|\[\[|unknown origin|uncertain origin|of obscure origin|\($)",
            re.I,
        )

        # Gather scored candidates from freshly sanitized shards
        wotd_candidates: list[tuple[int, str, str, str]] = []
        for shard_path in shard_files:
            with open(shard_path, "r", encoding="utf-8") as fh:
                shard_data = json.load(fh)
            for wid, dossier in shard_data.items():
                row = idx_map.get(wid)
                if not row:
                    continue
                word, ipa, origin, tier, rids, gloss = row[1], row[3], row[4], row[5], row[6], row[7] or ""
                if not re.match(r"^[a-z]{5,15}$", word):
                    continue
                if word in plain_everyday and wid not in curated_track_words:
                    continue
                aud = dossier.get("audio") or {}
                if not (aud.get("us") or aud.get("uk")):
                    continue
                if not ipa or ipa.startswith("["):
                    continue
                etym = (dossier.get("etymologyText") or "").strip()
                if len(etym) < 75 or wotd_bad_etym.search(etym):
                    continue
                if len(gloss) < 20 or wotd_bad_gloss.search(gloss):
                    continue
                morphemes = dossier.get("morphemes") or []
                lineage = dossier.get("lineage") or []
                has_formula = wid in formulas
                if not (wid in curated_track_words or has_formula or len(morphemes) >= 2 or len(rids) >= 1 or len(lineage) >= 3):
                    continue

                score = 0
                if wid in curated_track_words:
                    score += 36
                if has_formula:
                    score += 24
                if len(morphemes) >= 2:
                    score += 18
                if len(rids) >= 1:
                    score += 12 + min(len(rids), 3) * 4
                if len(lineage) >= 3:
                    score += min(len(lineage), 5) * 4
                if len(dossier.get("senses") or []) >= 2:
                    score += 5
                if any((s.get("quotes") or []) for s in (dossier.get("senses") or [])):
                    score += 10
                if wid in attestations:
                    score += 6
                if tier == 1:
                    score += 9
                elif tier == 2:
                    score += 4
                if 7 <= len(word) <= 13:
                    score += 6
                if origin in ("Greek", "Arabic", "Sanskrit", "Norse"):
                    score += 7
                elif origin in ("Latin", "French"):
                    score += 2
                # Penalize routine transparent derivatives so WOTD stays evocative
                if re.search(r"(ness|ings?|ments?|ers?|ors?|ed|ly|able|ible|less|ful|ish)$", word) and wid not in curated_track_words and not has_formula:
                    score -= 18
                # Penalize near-plain 5-letter common words not in curated sets
                if len(word) <= 5 and wid not in curated_track_words and not has_formula:
                    score -= 10

                primary_root = rids[0] if rids else f"word:{wid}"
                wotd_candidates.append((score, wid, origin, primary_root))

        wotd_candidates.sort(key=lambda x: (-x[0], x[1]))

        # Select top 1,096 (3 full years + leap day) with stem deduplication & per-root diversity cap
        target_days = 1096
        selected_pool: list[tuple[int, str, str, str]] = []
        used_stems: set[str] = set()
        root_counts: dict[str, int] = {}

        for cand in wotd_candidates:
            score, wid, origin, proot = cand
            stem = wid[:5]
            if stem in used_stems and wid not in curated_track_words:
                continue
            if not proot.startswith("word:") and root_counts.get(proot, 0) >= 4:
                continue
            selected_pool.append(cand)
            used_stems.add(stem)
            root_counts[proot] = root_counts.get(proot, 0) + 1
            if len(selected_pool) >= target_days:
                break

        # Interleave deterministically so consecutive days rotate across origins & never repeat roots closely
        remaining = list(selected_pool)
        ordered_daily: list[str] = []
        recent_origins: list[str] = []
        recent_roots: list[str] = []

        buckets: list[list[tuple[int, str, str, str]]] = [[], [], [], [], [], []]
        for i, item in enumerate(remaining):
            buckets[i % len(buckets)].append(item)
        strided: list[tuple[int, str, str, str]] = []
        for b in buckets:
            strided.extend(b)

        pool_work = strided
        while pool_work:
            window = min(len(pool_work), 48)
            best_i = 0
            best_pen = 10**9
            for i in range(window):
                _, wid, origin, proot = pool_work[i]
                pen = 0
                if recent_origins and origin == recent_origins[-1]:
                    pen += 50
                elif origin in recent_origins[-2:]:
                    pen += 15
                if not proot.startswith("word:") and proot in recent_roots[-25:]:
                    pen += 80
                pen += i * 0.1
                if pen < best_pen:
                    best_pen = pen
                    best_i = i
                    if pen == 0:
                        break
            _, wid, origin, proot = pool_work.pop(best_i)
            ordered_daily.append(wid)
            recent_origins.append(origin)
            recent_roots.append(proot)

        if len(ordered_daily) >= 365:
            collections_data["dailyPool"] = ordered_daily
            daily_summary = f", dailyPool ({len(ordered_daily)} words / 3 yrs)"

        curated_practice_pool = set(collections_data.get("dailyPool") or []) | curated_track_words
        collections_data["noClozeIds"] = sorted(w for w in curated_practice_pool if w not in has_cloze_wids)
        with open(collections_path, "w", encoding="utf-8") as fh:
            json.dump(collections_data, fh, separators=(",", ":"), ensure_ascii=False)

    # Update manifest.json with compact Base64 clozeBits aligned to index.json order, and build boot.json
    manifest_path = os.path.join(data_dir, "manifest.json")
    boot_path = os.path.join(data_dir, "boot.json")
    boot_summary = ""
    if os.path.exists(manifest_path) and os.path.exists(collections_path) and os.path.exists(index_path):
        with open(manifest_path, "r", encoding="utf-8") as fh:
            manifest_data = json.load(fh)
        with open(collections_path, "r", encoding="utf-8") as fh:
            collections_data = json.load(fh)
        with open(index_path, "r", encoding="utf-8") as fh:
            raw_index = json.load(fh)

        n_idx = len(raw_index)
        bit_bytes = bytearray((n_idx + 7) // 8)
        for i, row in enumerate(raw_index):
            if row[0] in has_cloze_wids:
                bit_bytes[i >> 3] |= (1 << (i & 7))
        manifest_data["clozeBits"] = base64.b64encode(bytes(bit_bytes)).decode("ascii")
        with open(manifest_path, "w", encoding="utf-8") as fh:
            json.dump(manifest_data, fh, separators=(",", ":"), ensure_ascii=False)

        priority_ids: set[str] = set(collections_data.get("dailyPool") or [])
        for track in collections_data.get("tracks") or []:
            priority_ids.update(track.get("wordIds") or [])
        for puzzle in collections_data.get("kinshipPuzzles") or []:
            priority_ids.update(puzzle.get("kinWords") or [])
            priority_ids.update(puzzle.get("decoys") or [])

        boot_index = []
        extra_t1 = 0
        for row in raw_index:
            wid = row[0]
            tier = row[5]
            if wid in priority_ids:
                boot_index.append(row)
            elif tier == 1 and extra_t1 < 150:
                boot_index.append(row)
                extra_t1 += 1

        boot_manifest = {k: v for k, v in manifest_data.items() if k != "clozeBits"}
        with open(boot_path, "w", encoding="utf-8") as fh:
            json.dump(
                {
                    "manifest": boot_manifest,
                    "collections": collections_data,
                    "index": boot_index,
                },
                fh,
                separators=(",", ":"),
                ensure_ascii=False,
            )
        boot_summary = f", boot.json ({len(boot_index)} words, {os.path.getsize(boot_path):,} B)"

    total_stripped = sum(len(v) for v in stripped_root_words.values())
    print(
        f"Built enrichments & sanitized data: {len(attestations)} attestations ({os.path.getsize(att_path):,} B), "
        f"{len(by_root)} root cognate sets + {len(cognates_by_word)} word cognate sets ({os.path.getsize(cog_path):,} B), "
        f"{len(formulas)} word formulas ({os.path.getsize(for_path):,} B), "
        f"{len(merged_doublets)} doublet pairs ({os.path.getsize(dbl_path):,} B), "
        f"{len(nuances_out)} nuance groups ({os.path.getsize(nuances_path):,} B), "
        f"{len(quotes_out)} literary quotes ({os.path.getsize(quotes_path):,} B), "
        f"{len(ipa_uk_map)} UK RP IPA entries ({os.path.getsize(ipa_uk_path):,} B), "
        f"{len(has_cloze_wids)} cloze-ready words, "
        f"stripped {total_stripped} bogus suffix-root links, normalized {cleaned_quotes} quote lists{daily_summary}{boot_summary}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())

