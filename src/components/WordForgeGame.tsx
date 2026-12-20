import React, { useMemo, useState } from 'react';
import { ArrowRight, Hammer, RefreshCw, Volume2 } from 'lucide-react';
import { loadWordDossier, type LexiconCore } from '../lib/lexiconStore';
import { playWordPronunciation } from '../lib/ipaData';
import type { GameStageStatus } from '../lib/gameControls';
import { useGameAdvance } from '../lib/useSwipe';

type ForgeRole = 'prefix' | 'root' | 'suffix';

interface ForgePiece {
  id: string;
  text: string;
  meaning: string;
  kind: ForgeRole;
}

interface ForgeChallenge {
  word: string;
  clue: string;
  literal: string;
  // Every challenge strictly has unique roles (no duplicate prefix/root/suffix) so tiles auto-slot in any tap order!
  solution: ForgePiece[];
  decoys: ForgePiece[];
}

const FORGE_CHALLENGES: ForgeChallenge[] = [
  {
    word: 'perspicacious',
    clue: 'Keenly perceptive and quick to understand',
    literal: 'seeing right through',
    solution: [
      { id: 'per', text: 'per', meaning: 'through', kind: 'prefix' },
      { id: 'spic', text: 'spic', meaning: 'to look', kind: 'root' },
      { id: 'acious', text: 'acious', meaning: 'inclined to', kind: 'suffix' },
    ],
    decoys: [
      { id: 'circum', text: 'circum', meaning: 'around', kind: 'prefix' },
      { id: 'loqu', text: 'loqu', meaning: 'to speak', kind: 'root' },
      { id: 'less', text: 'less', meaning: 'without', kind: 'suffix' },
    ],
  },
  {
    word: 'circumspect',
    clue: 'Cautious and watchful before taking action',
    literal: 'looking all around',
    solution: [
      { id: 'circum', text: 'circum', meaning: 'around', kind: 'prefix' },
      { id: 'spect', text: 'spect', meaning: 'to look, watch', kind: 'root' },
    ],
    decoys: [
      { id: 'retro', text: 'retro', meaning: 'backward', kind: 'prefix' },
      { id: 'trans', text: 'trans', meaning: 'across', kind: 'prefix' },
      { id: 'dict', text: 'dict', meaning: 'to speak', kind: 'root' },
      { id: 'fer', text: 'fer', meaning: 'to carry', kind: 'root' },
    ],
  },
  {
    word: 'mellifluous',
    clue: 'Sweet, smooth, and musical to hear',
    literal: 'flowing like honey',
    solution: [
      { id: 'melli', text: 'melli', meaning: 'honey', kind: 'prefix' },
      { id: 'flu', text: 'flu', meaning: 'to flow', kind: 'root' },
      { id: 'ous', text: 'ous', meaning: 'full of', kind: 'suffix' },
    ],
    decoys: [
      { id: 'bene', text: 'bene', meaning: 'well, good', kind: 'prefix' },
      { id: 'luc', text: 'luc', meaning: 'light', kind: 'root' },
      { id: 'ism', text: 'ism', meaning: 'doctrine', kind: 'suffix' },
    ],
  },
  {
    word: 'anachronism',
    clue: 'Something belonging to a different historical era',
    literal: 'placed backward in time',
    solution: [
      { id: 'ana', text: 'ana', meaning: 'back, against', kind: 'prefix' },
      { id: 'chron', text: 'chron', meaning: 'time', kind: 'root' },
      { id: 'ism', text: 'ism', meaning: 'state or instance', kind: 'suffix' },
    ],
    decoys: [
      { id: 'syn', text: 'syn', meaning: 'together', kind: 'prefix' },
      { id: 'path', text: 'path', meaning: 'feeling', kind: 'root' },
      { id: 'al', text: 'al', meaning: 'relating to', kind: 'suffix' },
    ],
  },
  {
    word: 'benediction',
    clue: 'A spoken blessing or expression of goodwill',
    literal: 'speaking well',
    solution: [
      { id: 'bene', text: 'bene', meaning: 'well, good', kind: 'prefix' },
      { id: 'dict', text: 'dict', meaning: 'to say, speak', kind: 'root' },
      { id: 'ion', text: 'ion', meaning: 'act of', kind: 'suffix' },
    ],
    decoys: [
      { id: 'male', text: 'male', meaning: 'badly, ill', kind: 'prefix' },
      { id: 'fer', text: 'fer', meaning: 'to carry', kind: 'root' },
      { id: 'ous', text: 'ous', meaning: 'full of', kind: 'suffix' },
    ],
  },
  {
    word: 'malediction',
    clue: 'A spoken curse or harsh condemnation',
    literal: 'speaking ill',
    solution: [
      { id: 'male', text: 'male', meaning: 'badly, ill', kind: 'prefix' },
      { id: 'dict', text: 'dict', meaning: 'to say, speak', kind: 'root' },
      { id: 'ion', text: 'ion', meaning: 'act of', kind: 'suffix' },
    ],
    decoys: [
      { id: 'bene', text: 'bene', meaning: 'well, good', kind: 'prefix' },
      { id: 'voc', text: 'voc', meaning: 'voice', kind: 'root' },
      { id: 'ary', text: 'ary', meaning: 'place for', kind: 'suffix' },
    ],
  },
  {
    word: 'ephemeral',
    clue: 'Fleeting and lasting for a very short time',
    literal: 'lasting a single day',
    solution: [
      { id: 'ep', text: 'ep', meaning: 'upon, for (epi-)', kind: 'prefix' },
      { id: 'hemer', text: 'hemer', meaning: 'day (Greek hēmera)', kind: 'root' },
      { id: 'al', text: 'al', meaning: 'pertaining to', kind: 'suffix' },
    ],
    decoys: [
      { id: 'peri', text: 'peri', meaning: 'around', kind: 'prefix' },
      { id: 'chron', text: 'chron', meaning: 'time', kind: 'root' },
      { id: 'ist', text: 'ist', meaning: 'one who', kind: 'suffix' },
    ],
  },
  {
    word: 'soliloquy',
    clue: 'Voicing one’s inner thoughts aloud while alone',
    literal: 'speaking alone',
    solution: [
      { id: 'soli', text: 'soli', meaning: 'alone', kind: 'prefix' },
      { id: 'loqu', text: 'loqu', meaning: 'to speak', kind: 'root' },
      { id: 'y', text: 'y', meaning: 'act of', kind: 'suffix' },
    ],
    decoys: [
      { id: 'col', text: 'col', meaning: 'together', kind: 'prefix' },
      { id: 'vid', text: 'vid', meaning: 'to see', kind: 'root' },
      { id: 'ment', text: 'ment', meaning: 'result', kind: 'suffix' },
    ],
  },
  {
    word: 'verisimilitude',
    clue: 'The convincing appearance of being true or real',
    literal: 'likeness to truth',
    solution: [
      { id: 'veri', text: 'veri', meaning: 'true', kind: 'prefix' },
      { id: 'simil', text: 'simil', meaning: 'like, similar', kind: 'root' },
      { id: 'itude', text: 'itude', meaning: 'quality or state', kind: 'suffix' },
    ],
    decoys: [
      { id: 'equi', text: 'equi', meaning: 'equal', kind: 'prefix' },
      { id: 'lumin', text: 'lumin', meaning: 'light', kind: 'root' },
      { id: 'able', text: 'able', meaning: 'capable of', kind: 'suffix' },
    ],
  },
  {
    word: 'metaphor',
    clue: 'Describing one thing in terms of another',
    literal: 'carrying meaning across',
    solution: [
      { id: 'meta', text: 'meta', meaning: 'across, over', kind: 'prefix' },
      { id: 'phor', text: 'phor', meaning: 'to carry', kind: 'root' },
    ],
    decoys: [
      { id: 'para', text: 'para', meaning: 'beside', kind: 'prefix' },
      { id: 'dia', text: 'dia', meaning: 'through', kind: 'prefix' },
      { id: 'gnos', text: 'gnos', meaning: 'knowledge', kind: 'root' },
      { id: 'trop', text: 'trop', meaning: 'turn', kind: 'root' },
    ],
  },
  {
    word: 'euphoria',
    clue: 'Intense elation and buoyant well-being',
    literal: 'bearing well',
    solution: [
      { id: 'eu', text: 'eu', meaning: 'well, good', kind: 'prefix' },
      { id: 'phor', text: 'phor', meaning: 'to bear, carry', kind: 'root' },
      { id: 'ia', text: 'ia', meaning: 'state or condition', kind: 'suffix' },
    ],
    decoys: [
      { id: 'dys', text: 'dys', meaning: 'bad, difficult', kind: 'prefix' },
      { id: 'path', text: 'path', meaning: 'feeling', kind: 'root' },
      { id: 'ure', text: 'ure', meaning: 'process or result', kind: 'suffix' },
    ],
  },
  {
    word: 'equivocate',
    clue: 'To use ambiguous wording to avoid committing',
    literal: 'calling with equal voice',
    solution: [
      { id: 'equi', text: 'equi', meaning: 'equal', kind: 'prefix' },
      { id: 'voc', text: 'voc', meaning: 'voice, call', kind: 'root' },
      { id: 'ate', text: 'ate', meaning: 'to make or use', kind: 'suffix' },
    ],
    decoys: [
      { id: 'uni', text: 'uni', meaning: 'one, single', kind: 'prefix' },
      { id: 'dict', text: 'dict', meaning: 'to say', kind: 'root' },
      { id: 'ous', text: 'ous', meaning: 'full of', kind: 'suffix' },
    ],
  },
  {
    word: 'evanescent',
    clue: 'Fading swiftly out of sight, memory, or existence',
    literal: 'beginning to vanish away',
    solution: [
      { id: 'e', text: 'e', meaning: 'out, away', kind: 'prefix' },
      { id: 'van', text: 'van', meaning: 'empty, vanish', kind: 'root' },
      { id: 'escent', text: 'escent', meaning: 'beginning to become', kind: 'suffix' },
    ],
    decoys: [
      { id: 're', text: 're', meaning: 'again, back', kind: 'prefix' },
      { id: 'splend', text: 'splend', meaning: 'to shine', kind: 'root' },
      { id: 'ive', text: 'ive', meaning: 'tending to', kind: 'suffix' },
    ],
  },
  {
    word: 'diagnosis',
    clue: 'Identifying an illness or cause by examining signs',
    literal: 'knowing thoroughly apart',
    solution: [
      { id: 'dia', text: 'dia', meaning: 'apart, through', kind: 'prefix' },
      { id: 'gnos', text: 'gnos', meaning: 'knowledge', kind: 'root' },
      { id: 'is', text: 'is', meaning: 'process or state', kind: 'suffix' },
    ],
    decoys: [
      { id: 'pro', text: 'pro', meaning: 'beforehand', kind: 'prefix' },
      { id: 'ly', text: 'ly', meaning: 'to loosen', kind: 'root' },
      { id: 'al', text: 'al', meaning: 'relating to', kind: 'suffix' },
    ],
  },
  {
    word: 'pellucid',
    clue: 'Translucently clear in light, style, or meaning',
    literal: 'shining right through',
    solution: [
      { id: 'pel', text: 'pel', meaning: 'through (per-)', kind: 'prefix' },
      { id: 'luc', text: 'luc', meaning: 'light, clear', kind: 'root' },
      { id: 'id', text: 'id', meaning: 'adjective quality', kind: 'suffix' },
    ],
    decoys: [
      { id: 'ob', text: 'ob', meaning: 'against', kind: 'prefix' },
      { id: 'frag', text: 'frag', meaning: 'to break', kind: 'root' },
      { id: 'ary', text: 'ary', meaning: 'pertaining to', kind: 'suffix' },
    ],
  },
  {
    word: 'incisive',
    clue: 'Sharp, clear, and penetrating in thought or speech',
    literal: 'cutting cleanly into',
    solution: [
      { id: 'in', text: 'in', meaning: 'into', kind: 'prefix' },
      { id: 'cis', text: 'cis', meaning: 'to cut', kind: 'root' },
      { id: 'ive', text: 'ive', meaning: 'tending to', kind: 'suffix' },
    ],
    decoys: [
      { id: 'ex', text: 'ex', meaning: 'out of', kind: 'prefix' },
      { id: 'flu', text: 'flu', meaning: 'to flow', kind: 'root' },
      { id: 'less', text: 'less', meaning: 'without', kind: 'suffix' },
    ],
  },
  {
    word: 'panacea',
    clue: 'A universal cure or remedy for all difficulties',
    literal: 'cure for everything',
    solution: [
      { id: 'pan', text: 'pan', meaning: 'all, every', kind: 'prefix' },
      { id: 'ace', text: 'ace', meaning: 'cure, remedy', kind: 'root' },
      { id: 'a', text: 'a', meaning: 'noun ending', kind: 'suffix' },
    ],
    decoys: [
      { id: 'mono', text: 'mono', meaning: 'single, one', kind: 'prefix' },
      { id: 'trop', text: 'trop', meaning: 'turn', kind: 'root' },
      { id: 'ist', text: 'ist', meaning: 'specialist', kind: 'suffix' },
    ],
  },
  {
    word: 'disaster',
    clue: 'A sudden catastrophe or grave misfortune',
    literal: 'an ill-starred event',
    solution: [
      { id: 'dis', text: 'dis', meaning: 'bad, ill, apart', kind: 'prefix' },
      { id: 'aster', text: 'aster', meaning: 'star', kind: 'root' },
    ],
    decoys: [
      { id: 'con', text: 'con', meaning: 'together', kind: 'prefix' },
      { id: 'cata', text: 'cata', meaning: 'down', kind: 'prefix' },
      { id: 'sider', text: 'sider', meaning: 'constellation', kind: 'root' },
      { id: 'chron', text: 'chron', meaning: 'time', kind: 'root' },
    ],
  },
  {
    word: 'companion',
    clue: 'A close comrade, partner, or fellow traveler',
    literal: 'one who breaks bread with you',
    solution: [
      { id: 'com', text: 'com', meaning: 'with, together', kind: 'prefix' },
      { id: 'pan', text: 'pan', meaning: 'bread (Latin pānis)', kind: 'root' },
      { id: 'ion', text: 'ion', meaning: 'one who shares', kind: 'suffix' },
    ],
    decoys: [
      { id: 'sym', text: 'sym', meaning: 'with', kind: 'prefix' },
      { id: 'vi', text: 'vi', meaning: 'road, way', kind: 'root' },
      { id: 'ary', text: 'ary', meaning: 'place for', kind: 'suffix' },
    ],
  },
  {
    word: 'trivial',
    clue: 'Ordinary, commonplace, or of little importance',
    literal: 'found at the three-way crossroads',
    solution: [
      { id: 'tri', text: 'tri', meaning: 'three', kind: 'prefix' },
      { id: 'vi', text: 'vi', meaning: 'road, way', kind: 'root' },
      { id: 'al', text: 'al', meaning: 'pertaining to', kind: 'suffix' },
    ],
    decoys: [
      { id: 'bi', text: 'bi', meaning: 'two', kind: 'prefix' },
      { id: 'limin', text: 'limin', meaning: 'threshold', kind: 'root' },
      { id: 'ous', text: 'ous', meaning: 'full of', kind: 'suffix' },
    ],
  },
  {
    word: 'introspection',
    clue: 'Examining one’s own thoughts and inner motives',
    literal: 'looking inward',
    solution: [
      { id: 'intro', text: 'intro', meaning: 'inward, within', kind: 'prefix' },
      { id: 'spect', text: 'spect', meaning: 'to look', kind: 'root' },
      { id: 'ion', text: 'ion', meaning: 'act or process', kind: 'suffix' },
    ],
    decoys: [
      { id: 'retro', text: 'retro', meaning: 'backward', kind: 'prefix' },
      { id: 'dict', text: 'dict', meaning: 'to speak', kind: 'root' },
      { id: 'ure', text: 'ure', meaning: 'process or result', kind: 'suffix' },
    ],
  },
  {
    word: 'entropy',
    clue: 'Gradual drift from order into randomness and disorder',
    literal: 'turning inward',
    solution: [
      { id: 'en', text: 'en', meaning: 'in, inside', kind: 'prefix' },
      { id: 'trop', text: 'trop', meaning: 'turn, transformation', kind: 'root' },
      { id: 'y', text: 'y', meaning: 'state or measure', kind: 'suffix' },
    ],
    decoys: [
      { id: 'exo', text: 'exo', meaning: 'outside', kind: 'prefix' },
      { id: 'chron', text: 'chron', meaning: 'time', kind: 'root' },
      { id: 'al', text: 'al', meaning: 'relating to', kind: 'suffix' },
    ],
  },
  {
    word: 'verdict',
    clue: 'A formal decision or finding reached in court',
    literal: 'a true saying',
    solution: [
      { id: 'ver', text: 'ver', meaning: 'true', kind: 'prefix' },
      { id: 'dict', text: 'dict', meaning: 'saying, speech', kind: 'root' },
    ],
    decoys: [
      { id: 'pre', text: 'pre', meaning: 'before', kind: 'prefix' },
      { id: 'contra', text: 'contra', meaning: 'against', kind: 'prefix' },
      { id: 'loqu', text: 'loqu', meaning: 'to talk', kind: 'root' },
      { id: 'spect', text: 'spect', meaning: 'to look', kind: 'root' },
    ],
  },
  {
    word: 'catalyst',
    clue: 'Something that sparks swift change or reaction',
    literal: 'loosening down completely',
    solution: [
      { id: 'cata', text: 'cata', meaning: 'down, completely', kind: 'prefix' },
      { id: 'ly', text: 'ly', meaning: 'to loosen, dissolve', kind: 'root' },
      { id: 'st', text: 'st', meaning: 'agent noun', kind: 'suffix' },
    ],
    decoys: [
      { id: 'ana', text: 'ana', meaning: 'up, back', kind: 'prefix' },
      { id: 'trop', text: 'trop', meaning: 'turn', kind: 'root' },
      { id: 'ic', text: 'ic', meaning: 'pertaining to', kind: 'suffix' },
    ],
  },
  {
    word: 'resplendent',
    clue: 'Dazzlingly rich, radiant, and impressive in appearance',
    literal: 'shining back brightly',
    solution: [
      { id: 're', text: 're', meaning: 'back, intensively', kind: 'prefix' },
      { id: 'splend', text: 'splend', meaning: 'to shine, glitter', kind: 'root' },
      { id: 'ent', text: 'ent', meaning: 'having the quality of', kind: 'suffix' },
    ],
    decoys: [
      { id: 'de', text: 'de', meaning: 'down, away', kind: 'prefix' },
      { id: 'van', text: 'van', meaning: 'empty, vanish', kind: 'root' },
      { id: 'al', text: 'al', meaning: 'relating to', kind: 'suffix' },
    ],
  },
  {
    word: 'omnipotent',
    clue: 'Having unlimited power and authority',
    literal: 'all-powerful',
    solution: [
      { id: 'omni', text: 'omni', meaning: 'all, every', kind: 'prefix' },
      { id: 'pot', text: 'pot', meaning: 'powerful, able', kind: 'root' },
      { id: 'ent', text: 'ent', meaning: 'being, having', kind: 'suffix' },
    ],
    decoys: [{ id: 'sci', text: 'sci', meaning: 'to know', kind: 'root' }],
  },
  {
    word: 'omniscient',
    clue: 'Knowing everything at once',
    literal: 'all-knowing',
    solution: [
      { id: 'omni', text: 'omni', meaning: 'all, every', kind: 'prefix' },
      { id: 'sci', text: 'sci', meaning: 'to know', kind: 'root' },
      { id: 'ent', text: 'ent', meaning: 'being, having', kind: 'suffix' },
    ],
    decoys: [{ id: 'vor', text: 'vor', meaning: 'to devour', kind: 'root' }],
  },
  {
    word: 'omnivorous',
    clue: 'Eating all kinds of food — or eagerly taking in everything',
    literal: 'devouring everything',
    solution: [
      { id: 'omni', text: 'omni', meaning: 'all, every', kind: 'prefix' },
      { id: 'vor', text: 'vor', meaning: 'to devour, swallow', kind: 'root' },
      { id: 'ous', text: 'ous', meaning: 'characterized by', kind: 'suffix' },
    ],
    decoys: [{ id: 'pot', text: 'pot', meaning: 'powerful', kind: 'root' }],
  },
  {
    word: 'benevolent',
    clue: 'Kind-hearted, generous, and wishing good for others',
    literal: 'wishing well',
    solution: [
      { id: 'bene', text: 'bene', meaning: 'well, good', kind: 'prefix' },
      { id: 'vol', text: 'vol', meaning: 'to wish, will', kind: 'root' },
      { id: 'ent', text: 'ent', meaning: 'inclined to', kind: 'suffix' },
    ],
    decoys: [{ id: 'male', text: 'male', meaning: 'badly, ill', kind: 'prefix' }],
  },
  {
    word: 'malevolent',
    clue: 'Harboring ill will or wishing harm to others',
    literal: 'wishing ill',
    solution: [
      { id: 'male', text: 'male', meaning: 'badly, ill', kind: 'prefix' },
      { id: 'vol', text: 'vol', meaning: 'to wish, will', kind: 'root' },
      { id: 'ent', text: 'ent', meaning: 'inclined to', kind: 'suffix' },
    ],
    decoys: [{ id: 'bene', text: 'bene', meaning: 'well, good', kind: 'prefix' }],
  },
  {
    word: 'magnanimous',
    clue: 'Generous and forgiving, especially toward a rival',
    literal: 'great-souled',
    solution: [
      { id: 'magn', text: 'magn', meaning: 'great, large', kind: 'prefix' },
      { id: 'anim', text: 'anim', meaning: 'spirit, soul, mind', kind: 'root' },
      { id: 'ous', text: 'ous', meaning: 'full of', kind: 'suffix' },
    ],
    decoys: [{ id: 'pusill', text: 'pusill', meaning: 'tiny, petty', kind: 'prefix' }],
  },
  {
    word: 'pusillanimous',
    clue: 'Timid, cowardly, and lacking courage of spirit',
    literal: 'tiny-souled',
    solution: [
      { id: 'pusill', text: 'pusill', meaning: 'very small, petty', kind: 'prefix' },
      { id: 'anim', text: 'anim', meaning: 'spirit, courage', kind: 'root' },
      { id: 'ous', text: 'ous', meaning: 'characterized by', kind: 'suffix' },
    ],
    decoys: [{ id: 'magn', text: 'magn', meaning: 'great', kind: 'prefix' }],
  },
  {
    word: 'unanimous',
    clue: 'In complete agreement without a single dissent',
    literal: 'of one mind',
    solution: [
      { id: 'un', text: 'un', meaning: 'one (Latin ūnus)', kind: 'prefix' },
      { id: 'anim', text: 'anim', meaning: 'mind, spirit', kind: 'root' },
      { id: 'ous', text: 'ous', meaning: 'sharing', kind: 'suffix' },
    ],
    decoys: [{ id: 'bi', text: 'bi', meaning: 'two', kind: 'prefix' }],
  },
  {
    word: 'circumference',
    clue: 'The outer boundary distance around a circle',
    literal: 'carrying around',
    solution: [
      { id: 'circum', text: 'circum', meaning: 'around', kind: 'prefix' },
      { id: 'fer', text: 'fer', meaning: 'to carry, bear', kind: 'root' },
      { id: 'ence', text: 'ence', meaning: 'state or measure', kind: 'suffix' },
    ],
    decoys: [{ id: 'loqu', text: 'loqu', meaning: 'to speak', kind: 'root' }],
  },
  {
    word: 'circumlocution',
    clue: 'Talking around a point using many indirect words',
    literal: 'speaking around',
    solution: [
      { id: 'circum', text: 'circum', meaning: 'around', kind: 'prefix' },
      { id: 'locut', text: 'locut', meaning: 'to speak', kind: 'root' },
      { id: 'ion', text: 'ion', meaning: 'act of', kind: 'suffix' },
    ],
    decoys: [{ id: 'navig', text: 'navig', meaning: 'to steer a ship', kind: 'root' }],
  },
  {
    word: 'circumnavigate',
    clue: 'To sail or travel completely around the globe',
    literal: 'steering a ship around',
    solution: [
      { id: 'circum', text: 'circum', meaning: 'around', kind: 'prefix' },
      { id: 'navig', text: 'navig', meaning: 'to sail, steer a ship', kind: 'root' },
      { id: 'ate', text: 'ate', meaning: 'to perform', kind: 'suffix' },
    ],
    decoys: [{ id: 'scrib', text: 'scrib', meaning: 'to draw, write', kind: 'root' }],
  },
  {
    word: 'subterranean',
    clue: 'Existing or occurring beneath the earth’s surface',
    literal: 'under the earth',
    solution: [
      { id: 'sub', text: 'sub', meaning: 'under, beneath', kind: 'prefix' },
      { id: 'terr', text: 'terr', meaning: 'earth, land', kind: 'root' },
      { id: 'anean', text: 'anean', meaning: 'belonging to', kind: 'suffix' },
    ],
    decoys: [{ id: 'super', text: 'super', meaning: 'above', kind: 'prefix' }],
  },
  {
    word: 'extraterrestrial',
    clue: 'Originating beyond the planet Earth',
    literal: 'outside the earth',
    solution: [
      { id: 'extra', text: 'extra', meaning: 'outside, beyond', kind: 'prefix' },
      { id: 'terrestr', text: 'terrestr', meaning: 'earthly, of Earth', kind: 'root' },
      { id: 'ial', text: 'ial', meaning: 'relating to', kind: 'suffix' },
    ],
    decoys: [{ id: 'intra', text: 'intra', meaning: 'within', kind: 'prefix' }],
  },
  {
    word: 'transcribe',
    clue: 'To put spoken thoughts or sounds into written form',
    literal: 'writing across',
    solution: [
      { id: 'tran', text: 'tran', meaning: 'across, over', kind: 'prefix' },
      { id: 'scribe', text: 'scribe', meaning: 'to write', kind: 'root' },
    ],
    decoys: [{ id: 'pro', text: 'pro', meaning: 'publicly before', kind: 'prefix' }],
  },
  {
    word: 'proscribe',
    clue: 'To officially forbid, outlaw, or condemn',
    literal: 'writing up publicly on a tablet',
    solution: [
      { id: 'pro', text: 'pro', meaning: 'in front, publicly', kind: 'prefix' },
      { id: 'scribe', text: 'scribe', meaning: 'to write', kind: 'root' },
    ],
    decoys: [{ id: 'circum', text: 'circum', meaning: 'around', kind: 'prefix' }],
  },
  {
    word: 'circumscribe',
    clue: 'To draw a boundary around and strictly limit',
    literal: 'drawing a line around',
    solution: [
      { id: 'circum', text: 'circum', meaning: 'around', kind: 'prefix' },
      { id: 'scribe', text: 'scribe', meaning: 'to draw, write', kind: 'root' },
    ],
    decoys: [{ id: 'con', text: 'con', meaning: 'together', kind: 'prefix' }],
  },
  {
    word: 'manuscript',
    clue: 'A book or document written before printing',
    literal: 'written by hand',
    solution: [
      { id: 'manu', text: 'manu', meaning: 'by hand', kind: 'prefix' },
      { id: 'script', text: 'script', meaning: 'written', kind: 'root' },
    ],
    decoys: [{ id: 'post', text: 'post', meaning: 'after', kind: 'prefix' }],
  },
  {
    word: 'postscript',
    clue: 'An extra note added at the end of a letter (P.S.)',
    literal: 'written afterward',
    solution: [
      { id: 'post', text: 'post', meaning: 'after, behind', kind: 'prefix' },
      { id: 'script', text: 'script', meaning: 'written', kind: 'root' },
    ],
    decoys: [{ id: 'pre', text: 'pre', meaning: 'before', kind: 'prefix' }],
  },
  {
    word: 'contradiction',
    clue: 'A statement asserting the exact opposite',
    literal: 'speaking against',
    solution: [
      { id: 'contra', text: 'contra', meaning: 'against, opposite', kind: 'prefix' },
      { id: 'dict', text: 'dict', meaning: 'to say, speak', kind: 'root' },
      { id: 'ion', text: 'ion', meaning: 'act or state', kind: 'suffix' },
    ],
    decoys: [{ id: 'pre', text: 'pre', meaning: 'beforehand', kind: 'prefix' }],
  },
  {
    word: 'prediction',
    clue: 'A statement about what will happen in the future',
    literal: 'saying beforehand',
    solution: [
      { id: 'pre', text: 'pre', meaning: 'beforehand', kind: 'prefix' },
      { id: 'dict', text: 'dict', meaning: 'to say, declare', kind: 'root' },
      { id: 'ion', text: 'ion', meaning: 'act of', kind: 'suffix' },
    ],
    decoys: [{ id: 'inter', text: 'inter', meaning: 'between', kind: 'prefix' }],
  },
  {
    word: 'jurisdiction',
    clue: 'Official authority to interpret and apply the law',
    literal: 'speaking the law',
    solution: [
      { id: 'juris', text: 'juris', meaning: 'of law, right', kind: 'prefix' },
      { id: 'dict', text: 'dict', meaning: 'speaking, declaring', kind: 'root' },
      { id: 'ion', text: 'ion', meaning: 'authority', kind: 'suffix' },
    ],
    decoys: [{ id: 'vale', text: 'vale', meaning: 'farewell', kind: 'prefix' }],
  },
  {
    word: 'valediction',
    clue: 'A formal farewell speech at graduation or parting',
    literal: 'saying farewell',
    solution: [
      { id: 'vale', text: 'vale', meaning: 'be well, farewell', kind: 'prefix' },
      { id: 'dict', text: 'dict', meaning: 'saying', kind: 'root' },
      { id: 'ion', text: 'ion', meaning: 'act of', kind: 'suffix' },
    ],
    decoys: [{ id: 'bene', text: 'bene', meaning: 'well, good', kind: 'prefix' }],
  },
  {
    word: 'retrospect',
    clue: 'A review or contemplation of past events',
    literal: 'looking backward',
    solution: [
      { id: 'retro', text: 'retro', meaning: 'backward, behind', kind: 'prefix' },
      { id: 'spect', text: 'spect', meaning: 'to look', kind: 'root' },
    ],
    decoys: [{ id: 'pro', text: 'pro', meaning: 'forward', kind: 'prefix' }],
  },
  {
    word: 'conspicuous',
    clue: 'Standing out clearly and immediately attracting notice',
    literal: 'openly in sight',
    solution: [
      { id: 'con', text: 'con', meaning: 'intensively, wholly', kind: 'prefix' },
      { id: 'spicu', text: 'spicu', meaning: 'open to view, seen', kind: 'root' },
      { id: 'ous', text: 'ous', meaning: 'characterized by', kind: 'suffix' },
    ],
    decoys: [{ id: 'au', text: 'au', meaning: 'bird (avis)', kind: 'prefix' }],
  },
  {
    word: 'auspicious',
    clue: 'Conducive to success; favorable and promising',
    literal: 'watching birds for good omens',
    solution: [
      { id: 'au', text: 'au', meaning: 'bird (Latin avis)', kind: 'prefix' },
      { id: 'spic', text: 'spic', meaning: 'to watch, observe', kind: 'root' },
      { id: 'ious', text: 'ious', meaning: 'marked by', kind: 'suffix' },
    ],
    decoys: [{ id: 'per', text: 'per', meaning: 'through', kind: 'prefix' }],
  },
  {
    word: 'sympathy',
    clue: 'Shared sorrow or compassion for another’s hardship',
    literal: 'feeling together with',
    solution: [
      { id: 'sym', text: 'sym', meaning: 'together, with', kind: 'prefix' },
      { id: 'path', text: 'path', meaning: 'feeling, suffering', kind: 'root' },
      { id: 'y', text: 'y', meaning: 'state of', kind: 'suffix' },
    ],
    decoys: [{ id: 'anti', text: 'anti', meaning: 'against', kind: 'prefix' }],
  },
  {
    word: 'empathy',
    clue: 'Stepping imaginatively inside another person’s feelings',
    literal: 'feeling inside',
    solution: [
      { id: 'em', text: 'em', meaning: 'in, into', kind: 'prefix' },
      { id: 'path', text: 'path', meaning: 'feeling, emotion', kind: 'root' },
      { id: 'y', text: 'y', meaning: 'capacity', kind: 'suffix' },
    ],
    decoys: [{ id: 'a', text: 'a', meaning: 'without', kind: 'prefix' }],
  },
  {
    word: 'apathy',
    clue: 'Complete lack of interest, emotion, or concern',
    literal: 'without feeling',
    solution: [
      { id: 'a', text: 'a', meaning: 'without, not', kind: 'prefix' },
      { id: 'path', text: 'path', meaning: 'feeling, passion', kind: 'root' },
      { id: 'y', text: 'y', meaning: 'condition', kind: 'suffix' },
    ],
    decoys: [{ id: 'sym', text: 'sym', meaning: 'together', kind: 'prefix' }],
  },
  {
    word: 'antipathy',
    clue: 'A deep-seated, instinctive dislike or aversion',
    literal: 'feeling against',
    solution: [
      { id: 'anti', text: 'anti', meaning: 'against, opposite', kind: 'prefix' },
      { id: 'path', text: 'path', meaning: 'feeling', kind: 'root' },
      { id: 'y', text: 'y', meaning: 'state of', kind: 'suffix' },
    ],
    decoys: [{ id: 'em', text: 'em', meaning: 'within', kind: 'prefix' }],
  },
  {
    word: 'synchronize',
    clue: 'To cause events or clocks to happen at the exact same time',
    literal: 'making same-timed',
    solution: [
      { id: 'syn', text: 'syn', meaning: 'together, same', kind: 'prefix' },
      { id: 'chron', text: 'chron', meaning: 'time', kind: 'root' },
      { id: 'ize', text: 'ize', meaning: 'to make', kind: 'suffix' },
    ],
    decoys: [{ id: 'ana', text: 'ana', meaning: 'backward', kind: 'prefix' }],
  },
  {
    word: 'monochrome',
    clue: 'Rendered in shades of a single color',
    literal: 'single color',
    solution: [
      { id: 'mono', text: 'mono', meaning: 'one, single', kind: 'prefix' },
      { id: 'chrome', text: 'chrome', meaning: 'color', kind: 'root' },
    ],
    decoys: [{ id: 'poly', text: 'poly', meaning: 'many', kind: 'prefix' }],
  },
  {
    word: 'autonomy',
    clue: 'Freedom to govern oneself independently',
    literal: 'making one’s own laws',
    solution: [
      { id: 'auto', text: 'auto', meaning: 'self, own', kind: 'prefix' },
      { id: 'nom', text: 'nom', meaning: 'law, custom', kind: 'root' },
      { id: 'y', text: 'y', meaning: 'state of', kind: 'suffix' },
    ],
    decoys: [{ id: 'astro', text: 'astro', meaning: 'star', kind: 'prefix' }],
  },
  {
    word: 'astronomy',
    clue: 'Scientific study of stars, planets, and outer space',
    literal: 'arranging the laws of the stars',
    solution: [
      { id: 'astro', text: 'astro', meaning: 'star, celestial body', kind: 'prefix' },
      { id: 'nom', text: 'nom', meaning: 'law, arrangement', kind: 'root' },
      { id: 'y', text: 'y', meaning: 'study of', kind: 'suffix' },
    ],
    decoys: [{ id: 'gastro', text: 'gastro', meaning: 'stomach', kind: 'prefix' }],
  },
  {
    word: 'gastronomy',
    clue: 'The art and science of fine cooking and eating',
    literal: 'laws of the stomach',
    solution: [
      { id: 'gastro', text: 'gastro', meaning: 'stomach, belly', kind: 'prefix' },
      { id: 'nom', text: 'nom', meaning: 'law, custom', kind: 'root' },
      { id: 'y', text: 'y', meaning: 'art of', kind: 'suffix' },
    ],
    decoys: [{ id: 'agro', text: 'agro', meaning: 'field, soil', kind: 'prefix' }],
  },
  {
    word: 'democracy',
    clue: 'Government in which supreme power rests with citizens',
    literal: 'rule by the people',
    solution: [
      { id: 'demo', text: 'demo', meaning: 'the people', kind: 'prefix' },
      { id: 'cracy', text: 'cracy', meaning: 'rule, power', kind: 'root' },
    ],
    decoys: [{ id: 'pluto', text: 'pluto', meaning: 'wealth', kind: 'prefix' }],
  },
  {
    word: 'plutocracy',
    clue: 'Society governed or dominated by the ultra-wealthy',
    literal: 'rule by wealth',
    solution: [
      { id: 'pluto', text: 'pluto', meaning: 'wealth, riches', kind: 'prefix' },
      { id: 'cracy', text: 'cracy', meaning: 'rule, power', kind: 'root' },
    ],
    decoys: [{ id: 'aristo', text: 'aristo', meaning: 'best, noblest', kind: 'prefix' }],
  },
  {
    word: 'aristocracy',
    clue: 'Hereditary ruling class of nobles',
    literal: 'rule of the best-born',
    solution: [
      { id: 'aristo', text: 'aristo', meaning: 'best, noblest', kind: 'prefix' },
      { id: 'cracy', text: 'cracy', meaning: 'rule, government', kind: 'root' },
    ],
    decoys: [{ id: 'auto', text: 'auto', meaning: 'self alone', kind: 'prefix' }],
  },
  {
    word: 'oligarchy',
    clue: 'Power concentrated in the hands of a small clique',
    literal: 'rule by the few',
    solution: [
      { id: 'olig', text: 'olig', meaning: 'few, small group', kind: 'prefix' },
      { id: 'archy', text: 'archy', meaning: 'rule, leadership', kind: 'root' },
    ],
    decoys: [{ id: 'mon', text: 'mon', meaning: 'single, one', kind: 'prefix' }],
  },
  {
    word: 'anarchy',
    clue: 'Absence of government or overarching authority',
    literal: 'without a ruler',
    solution: [
      { id: 'an', text: 'an', meaning: 'without, not', kind: 'prefix' },
      { id: 'arch', text: 'arch', meaning: 'ruler, chief', kind: 'root' },
      { id: 'y', text: 'y', meaning: 'condition', kind: 'suffix' },
    ],
    decoys: [{ id: 'hier', text: 'hier', meaning: 'sacred', kind: 'prefix' }],
  },
  {
    word: 'calligraphy',
    clue: 'Decorative, artistic handwriting with brush or pen',
    literal: 'beautiful writing',
    solution: [
      { id: 'calli', text: 'calli', meaning: 'beautiful', kind: 'prefix' },
      { id: 'graph', text: 'graph', meaning: 'writing, drawing', kind: 'root' },
      { id: 'y', text: 'y', meaning: 'art of', kind: 'suffix' },
    ],
    decoys: [{ id: 'ortho', text: 'ortho', meaning: 'straight, correct', kind: 'prefix' }],
  },
  {
    word: 'orthography',
    clue: 'The conventional spelling system of a language',
    literal: 'correct writing',
    solution: [
      { id: 'ortho', text: 'ortho', meaning: 'straight, correct', kind: 'prefix' },
      { id: 'graph', text: 'graph', meaning: 'writing', kind: 'root' },
      { id: 'y', text: 'y', meaning: 'system of', kind: 'suffix' },
    ],
    decoys: [{ id: 'choreo', text: 'choreo', meaning: 'dance', kind: 'prefix' }],
  },
  {
    word: 'choreography',
    clue: 'Designing sequences of movements and steps for dance',
    literal: 'writing a dance',
    solution: [
      { id: 'choreo', text: 'choreo', meaning: 'choral dance', kind: 'prefix' },
      { id: 'graph', text: 'graph', meaning: 'writing, notation', kind: 'root' },
      { id: 'y', text: 'y', meaning: 'art of', kind: 'suffix' },
    ],
    decoys: [{ id: 'bio', text: 'bio', meaning: 'life', kind: 'prefix' }],
  },
  {
    word: 'cacophony',
    clue: 'A harsh, jarring clash of discordant sounds',
    literal: 'bad sound',
    solution: [
      { id: 'caco', text: 'caco', meaning: 'bad, harsh, ugly', kind: 'prefix' },
      { id: 'phon', text: 'phon', meaning: 'sound, voice', kind: 'root' },
      { id: 'y', text: 'y', meaning: 'state of', kind: 'suffix' },
    ],
    decoys: [{ id: 'eu', text: 'eu', meaning: 'pleasant, good', kind: 'prefix' }],
  },
  {
    word: 'euphony',
    clue: 'Pleasing, harmonious smoothness of sound in words',
    literal: 'sweet sound',
    solution: [
      { id: 'eu', text: 'eu', meaning: 'good, pleasing', kind: 'prefix' },
      { id: 'phon', text: 'phon', meaning: 'sound, voice', kind: 'root' },
      { id: 'y', text: 'y', meaning: 'quality of', kind: 'suffix' },
    ],
    decoys: [{ id: 'caco', text: 'caco', meaning: 'harsh, bad', kind: 'prefix' }],
  },
  {
    word: 'symphony',
    clue: 'An elaborate orchestral work blending many instruments',
    literal: 'sounding together in harmony',
    solution: [
      { id: 'sym', text: 'sym', meaning: 'together', kind: 'prefix' },
      { id: 'phon', text: 'phon', meaning: 'sound, voice', kind: 'root' },
      { id: 'y', text: 'y', meaning: 'composition', kind: 'suffix' },
    ],
    decoys: [{ id: 'poly', text: 'poly', meaning: 'many', kind: 'prefix' }],
  },
  {
    word: 'telescope',
    clue: 'Optical instrument making distant stars appear near',
    literal: 'far-watcher',
    solution: [
      { id: 'tele', text: 'tele', meaning: 'far off, distant', kind: 'prefix' },
      { id: 'scope', text: 'scope', meaning: 'to look, observe', kind: 'root' },
    ],
    decoys: [{ id: 'micro', text: 'micro', meaning: 'tiny', kind: 'prefix' }],
  },
  {
    word: 'microscope',
    clue: 'Optical instrument revealing tiny cells invisible to the eye',
    literal: 'small-watcher',
    solution: [
      { id: 'micro', text: 'micro', meaning: 'very small', kind: 'prefix' },
      { id: 'scope', text: 'scope', meaning: 'to look, examine', kind: 'root' },
    ],
    decoys: [{ id: 'stetho', text: 'stetho', meaning: 'chest', kind: 'prefix' }],
  },
  {
    word: 'stethoscope',
    clue: 'Doctor’s instrument for listening to heart and lungs',
    literal: 'chest-inspector',
    solution: [
      { id: 'stetho', text: 'stetho', meaning: 'chest, breast', kind: 'prefix' },
      { id: 'scope', text: 'scope', meaning: 'to examine', kind: 'root' },
    ],
    decoys: [{ id: 'horo', text: 'horo', meaning: 'hour, season', kind: 'prefix' }],
  },
  {
    word: 'metamorphosis',
    clue: 'A dramatic transformation in form or character',
    literal: 'changing beyond form',
    solution: [
      { id: 'meta', text: 'meta', meaning: 'across, change', kind: 'prefix' },
      { id: 'morph', text: 'morph', meaning: 'form, shape', kind: 'root' },
      { id: 'osis', text: 'osis', meaning: 'process of', kind: 'suffix' },
    ],
    decoys: [{ id: 'iso', text: 'iso', meaning: 'equal', kind: 'prefix' }],
  },
  {
    word: 'amorphous',
    clue: 'Shapeless and lacking a clear structure or boundary',
    literal: 'without form',
    solution: [
      { id: 'a', text: 'a', meaning: 'without, lacking', kind: 'prefix' },
      { id: 'morph', text: 'morph', meaning: 'form, shape', kind: 'root' },
      { id: 'ous', text: 'ous', meaning: 'having', kind: 'suffix' },
    ],
    decoys: [{ id: 'iso', text: 'iso', meaning: 'equal, same', kind: 'prefix' }],
  },
  {
    word: 'anthropomorphic',
    clue: 'Attributing human traits or emotions to non-human things',
    literal: 'human-shaped',
    solution: [
      { id: 'anthropo', text: 'anthropo', meaning: 'human', kind: 'prefix' },
      { id: 'morph', text: 'morph', meaning: 'form, shape', kind: 'root' },
      { id: 'ic', text: 'ic', meaning: 'pertaining to', kind: 'suffix' },
    ],
    decoys: [{ id: 'iso', text: 'iso', meaning: 'equal', kind: 'prefix' }],
  },
  {
    word: 'philanthropy',
    clue: 'Generous effort to promote human welfare',
    literal: 'love of humankind',
    solution: [
      { id: 'phil', text: 'phil', meaning: 'loving, fond of', kind: 'prefix' },
      { id: 'anthrop', text: 'anthrop', meaning: 'humankind', kind: 'root' },
      { id: 'y', text: 'y', meaning: 'practice of', kind: 'suffix' },
    ],
    decoys: [{ id: 'bibli', text: 'bibli', meaning: 'book', kind: 'root' }],
  },
  {
    word: 'philosophy',
    clue: 'Pursuit of fundamental questions about knowledge and life',
    literal: 'love of wisdom',
    solution: [
      { id: 'philo', text: 'philo', meaning: 'loving', kind: 'prefix' },
      { id: 'soph', text: 'soph', meaning: 'wisdom', kind: 'root' },
      { id: 'y', text: 'y', meaning: 'pursuit of', kind: 'suffix' },
    ],
    decoys: [{ id: 'xeno', text: 'xeno', meaning: 'stranger', kind: 'prefix' }],
  },
  {
    word: 'bibliophile',
    clue: 'Someone who collects and deeply loves books',
    literal: 'book-lover',
    solution: [
      { id: 'biblio', text: 'biblio', meaning: 'book', kind: 'prefix' },
      { id: 'phile', text: 'phile', meaning: 'lover of', kind: 'root' },
    ],
    decoys: [{ id: 'xeno', text: 'xeno', meaning: 'foreign', kind: 'prefix' }],
  },
  {
    word: 'xenophobia',
    clue: 'Fear or hostility toward strangers or foreigners',
    literal: 'fear of strangers',
    solution: [
      { id: 'xeno', text: 'xeno', meaning: 'stranger, guest', kind: 'prefix' },
      { id: 'phob', text: 'phob', meaning: 'fear, dread', kind: 'root' },
      { id: 'ia', text: 'ia', meaning: 'condition', kind: 'suffix' },
    ],
    decoys: [{ id: 'agora', text: 'agora', meaning: 'open marketplace', kind: 'prefix' }],
  },
  {
    word: 'agoraphobia',
    clue: 'Anxiety triggered by open or crowded public spaces',
    literal: 'dread of the open marketplace',
    solution: [
      { id: 'agora', text: 'agora', meaning: 'public marketplace', kind: 'prefix' },
      { id: 'phob', text: 'phob', meaning: 'fear, dread', kind: 'root' },
      { id: 'ia', text: 'ia', meaning: 'condition', kind: 'suffix' },
    ],
    decoys: [{ id: 'claustro', text: 'claustro', meaning: 'closed bolt', kind: 'prefix' }],
  },
  {
    word: 'claustrophobia',
    clue: 'Intense fear of confined or locked spaces',
    literal: 'dread of bolted enclosures',
    solution: [
      { id: 'claustro', text: 'claustro', meaning: 'closed space, bolt', kind: 'prefix' },
      { id: 'phob', text: 'phob', meaning: 'fear, dread', kind: 'root' },
      { id: 'ia', text: 'ia', meaning: 'condition', kind: 'suffix' },
    ],
    decoys: [{ id: 'hydro', text: 'hydro', meaning: 'water', kind: 'prefix' }],
  },
  {
    word: 'aqueduct',
    clue: 'A bridged channel built to carry flowing water',
    literal: 'water-conduit',
    solution: [
      { id: 'aque', text: 'aque', meaning: 'water', kind: 'prefix' },
      { id: 'duct', text: 'duct', meaning: 'leading, channel', kind: 'root' },
    ],
    decoys: [{ id: 'via', text: 'via', meaning: 'road', kind: 'prefix' }],
  },
  {
    word: 'viaduct',
    clue: 'A long multi-arched bridge carrying a road or railway',
    literal: 'road-carrier',
    solution: [
      { id: 'via', text: 'via', meaning: 'road, way', kind: 'prefix' },
      { id: 'duct', text: 'duct', meaning: 'leading, span', kind: 'root' },
    ],
    decoys: [{ id: 'aque', text: 'aque', meaning: 'water', kind: 'prefix' }],
  },
  {
    word: 'circumvent',
    clue: 'To find a clever way around an obstacle or rule',
    literal: 'coming around',
    solution: [
      { id: 'circum', text: 'circum', meaning: 'around', kind: 'prefix' },
      { id: 'vent', text: 'vent', meaning: 'to come', kind: 'root' },
    ],
    decoys: [{ id: 'inter', text: 'inter', meaning: 'between', kind: 'prefix' }],
  },
  {
    word: 'intervene',
    clue: 'To step in between parties to prevent or alter an outcome',
    literal: 'coming between',
    solution: [
      { id: 'inter', text: 'inter', meaning: 'between', kind: 'prefix' },
      { id: 'vene', text: 'vene', meaning: 'to come', kind: 'root' },
    ],
    decoys: [{ id: 'contra', text: 'contra', meaning: 'against', kind: 'prefix' }],
  },
  {
    word: 'contravene',
    clue: 'To violate or act directly against a law or treaty',
    literal: 'coming against',
    solution: [
      { id: 'contra', text: 'contra', meaning: 'against', kind: 'prefix' },
      { id: 'vene', text: 'vene', meaning: 'to come, go', kind: 'root' },
    ],
    decoys: [{ id: 'con', text: 'con', meaning: 'together', kind: 'prefix' }],
  },
  {
    word: 'digress',
    clue: 'To wander temporarily away from the main topic',
    literal: 'stepping aside',
    solution: [
      { id: 'di', text: 'di', meaning: 'apart, aside', kind: 'prefix' },
      { id: 'gress', text: 'gress', meaning: 'to step, walk', kind: 'root' },
    ],
    decoys: [{ id: 'trans', text: 'trans', meaning: 'across', kind: 'prefix' }],
  },
  {
    word: 'transgress',
    clue: 'To cross beyond moral or legal boundaries',
    literal: 'stepping across',
    solution: [
      { id: 'trans', text: 'trans', meaning: 'across, beyond', kind: 'prefix' },
      { id: 'gress', text: 'gress', meaning: 'to step', kind: 'root' },
    ],
    decoys: [{ id: 're', text: 're', meaning: 'backward', kind: 'prefix' }],
  },
  {
    word: 'dispel',
    clue: 'To scatter doubts, gloom, or myths until they vanish',
    literal: 'driving apart',
    solution: [
      { id: 'dis', text: 'dis', meaning: 'apart, away', kind: 'prefix' },
      { id: 'pel', text: 'pel', meaning: 'to drive, push', kind: 'root' },
    ],
    decoys: [{ id: 'com', text: 'com', meaning: 'together', kind: 'prefix' }],
  },
  {
    word: 'compel',
    clue: 'To force or irresistibly urge someone to act',
    literal: 'driving together',
    solution: [
      { id: 'com', text: 'com', meaning: 'together, forcefully', kind: 'prefix' },
      { id: 'pel', text: 'pel', meaning: 'to drive', kind: 'root' },
    ],
    decoys: [{ id: 'ex', text: 'ex', meaning: 'out', kind: 'prefix' }],
  },
  {
    word: 'protract',
    clue: 'To draw out or prolong in time',
    literal: 'dragging forward',
    solution: [
      { id: 'pro', text: 'pro', meaning: 'forward, forth', kind: 'prefix' },
      { id: 'tract', text: 'tract', meaning: 'to pull, draw', kind: 'root' },
    ],
    decoys: [{ id: 're', text: 're', meaning: 'back', kind: 'prefix' }],
  },
  {
    word: 'retract',
    clue: 'To pull back or formally withdraw a statement',
    literal: 'drawing back',
    solution: [
      { id: 're', text: 're', meaning: 'back', kind: 'prefix' },
      { id: 'tract', text: 'tract', meaning: 'to pull, draw', kind: 'root' },
    ],
    decoys: [{ id: 'ex', text: 'ex', meaning: 'out of', kind: 'prefix' }],
  },
  {
    word: 'interrupt',
    clue: 'To break into an ongoing speech or process',
    literal: 'breaking between',
    solution: [
      { id: 'inter', text: 'inter', meaning: 'between', kind: 'prefix' },
      { id: 'rupt', text: 'rupt', meaning: 'to break, burst', kind: 'root' },
    ],
    decoys: [{ id: 'e', text: 'e', meaning: 'out', kind: 'prefix' }],
  },
  {
    word: 'bankrupt',
    clue: 'Insolvent and unable to pay one’s debts',
    literal: 'broken moneylender’s bench',
    solution: [
      { id: 'bank', text: 'bank', meaning: 'moneychanger’s bench', kind: 'prefix' },
      { id: 'rupt', text: 'rupt', meaning: 'broken', kind: 'root' },
    ],
    decoys: [{ id: 'ab', text: 'ab', meaning: 'off, away', kind: 'prefix' }],
  },
  {
    word: 'belligerent',
    clue: 'Hostile, aggressive, and eager to fight',
    literal: 'waging war',
    solution: [
      { id: 'belli', text: 'belli', meaning: 'war (Latin bellum)', kind: 'prefix' },
      { id: 'ger', text: 'ger', meaning: 'to wage, carry on', kind: 'root' },
      { id: 'ent', text: 'ent', meaning: 'acting as', kind: 'suffix' },
    ],
    decoys: [{ id: 'paci', text: 'paci', meaning: 'peace', kind: 'prefix' }],
  },
  {
    word: 'antebellum',
    clue: 'Belonging to the period before a war',
    literal: 'before the war',
    solution: [
      { id: 'ante', text: 'ante', meaning: 'before', kind: 'prefix' },
      { id: 'bell', text: 'bell', meaning: 'war', kind: 'root' },
      { id: 'um', text: 'um', meaning: 'Latin neuter ending', kind: 'suffix' },
    ],
    decoys: [{ id: 'post', text: 'post', meaning: 'after', kind: 'prefix' }],
  },
  {
    word: 'convivial',
    clue: 'Warm, festive, and fond of good company and feasting',
    literal: 'living and feasting together',
    solution: [
      { id: 'con', text: 'con', meaning: 'together, with', kind: 'prefix' },
      { id: 'viv', text: 'viv', meaning: 'to live', kind: 'root' },
      { id: 'ial', text: 'ial', meaning: 'pertaining to', kind: 'suffix' },
    ],
    decoys: [{ id: 'sur', text: 'sur', meaning: 'over, beyond', kind: 'prefix' }],
  },
  {
    word: 'immortal',
    clue: 'Living forever and exempt from death',
    literal: 'not subject to death',
    solution: [
      { id: 'im', text: 'im', meaning: 'not', kind: 'prefix' },
      { id: 'mort', text: 'mort', meaning: 'death', kind: 'root' },
      { id: 'al', text: 'al', meaning: 'subject to', kind: 'suffix' },
    ],
    decoys: [{ id: 'viv', text: 'viv', meaning: 'life', kind: 'root' }],
  },
  {
    word: 'translucent',
    clue: 'Allowing light to shine diffusely through',
    literal: 'shining across',
    solution: [
      { id: 'trans', text: 'trans', meaning: 'across, through', kind: 'prefix' },
      { id: 'luc', text: 'luc', meaning: 'to shine, light', kind: 'root' },
      { id: 'ent', text: 'ent', meaning: 'allowing', kind: 'suffix' },
    ],
    decoys: [{ id: 'e', text: 'e', meaning: 'out', kind: 'prefix' }],
  },
  {
    word: 'elucidate',
    clue: 'To make a complex idea clear and easy to grasp',
    literal: 'bringing out into the light',
    solution: [
      { id: 'e', text: 'e', meaning: 'out, forth', kind: 'prefix' },
      { id: 'lucid', text: 'lucid', meaning: 'bright, clear', kind: 'root' },
      { id: 'ate', text: 'ate', meaning: 'to make', kind: 'suffix' },
    ],
    decoys: [{ id: 'ob', text: 'ob', meaning: 'over, dark', kind: 'prefix' }],
  },
  {
    word: 'dissonance',
    clue: 'Clashing lack of harmony among sounds or ideas',
    literal: 'sounding apart',
    solution: [
      { id: 'dis', text: 'dis', meaning: 'apart, clashing', kind: 'prefix' },
      { id: 'son', text: 'son', meaning: 'sound', kind: 'root' },
      { id: 'ance', text: 'ance', meaning: 'state of', kind: 'suffix' },
    ],
    decoys: [{ id: 'con', text: 'con', meaning: 'together', kind: 'prefix' }],
  },
  {
    word: 'resonant',
    clue: 'Deep, clear, and continuing to ring or echo',
    literal: 'sounding back again',
    solution: [
      { id: 're', text: 're', meaning: 'back, again', kind: 'prefix' },
      { id: 'son', text: 'son', meaning: 'to sound', kind: 'root' },
      { id: 'ant', text: 'ant', meaning: 'being', kind: 'suffix' },
    ],
    decoys: [{ id: 'uni', text: 'uni', meaning: 'one', kind: 'prefix' }],
  },
  {
    word: 'incredulous',
    clue: 'Unwilling or unable to believe something',
    literal: 'not believing',
    solution: [
      { id: 'in', text: 'in', meaning: 'not', kind: 'prefix' },
      { id: 'credul', text: 'credul', meaning: 'believing, trusting', kind: 'root' },
      { id: 'ous', text: 'ous', meaning: 'inclined to', kind: 'suffix' },
    ],
    decoys: [{ id: 'mut', text: 'mut', meaning: 'to change', kind: 'root' }],
  },
  {
    word: 'immutable',
    clue: 'Unchanging over time and impossible to alter',
    literal: 'unable to be changed',
    solution: [
      { id: 'im', text: 'im', meaning: 'not', kind: 'prefix' },
      { id: 'mut', text: 'mut', meaning: 'to change', kind: 'root' },
      { id: 'able', text: 'able', meaning: 'capable of being', kind: 'suffix' },
    ],
    decoys: [{ id: 'trans', text: 'trans', meaning: 'across', kind: 'prefix' }],
  },
  {
    word: 'invincible',
    clue: 'Too powerful to be defeated or overcome',
    literal: 'unable to be conquered',
    solution: [
      { id: 'in', text: 'in', meaning: 'not', kind: 'prefix' },
      { id: 'vinc', text: 'vinc', meaning: 'to conquer', kind: 'root' },
      { id: 'ible', text: 'ible', meaning: 'capable of being', kind: 'suffix' },
    ],
    decoys: [{ id: 'fall', text: 'fall', meaning: 'to deceive, err', kind: 'root' }],
  },
  {
    word: 'infallible',
    clue: 'Incapable of making mistakes or being wrong',
    literal: 'unable to be deceived',
    solution: [
      { id: 'in', text: 'in', meaning: 'not', kind: 'prefix' },
      { id: 'fall', text: 'fall', meaning: 'to err, deceive', kind: 'root' },
      { id: 'ible', text: 'ible', meaning: 'liable to', kind: 'suffix' },
    ],
    decoys: [{ id: 'vinc', text: 'vinc', meaning: 'to conquer', kind: 'root' }],
  },
  {
    word: 'insomnia',
    clue: 'Habitual inability to fall or stay asleep',
    literal: 'sleeplessness',
    solution: [
      { id: 'in', text: 'in', meaning: 'without, not', kind: 'prefix' },
      { id: 'somn', text: 'somn', meaning: 'sleep', kind: 'root' },
      { id: 'ia', text: 'ia', meaning: 'state of', kind: 'suffix' },
    ],
    decoys: [{ id: 'ambul', text: 'ambul', meaning: 'to walk', kind: 'root' }],
  },
  {
    word: 'somnambulist',
    clue: 'Someone who walks about while asleep',
    literal: 'sleep-walker',
    solution: [
      { id: 'somn', text: 'somn', meaning: 'sleep', kind: 'prefix' },
      { id: 'ambul', text: 'ambul', meaning: 'to walk', kind: 'root' },
      { id: 'ist', text: 'ist', meaning: 'one who', kind: 'suffix' },
    ],
    decoys: [{ id: 'noct', text: 'noct', meaning: 'night', kind: 'prefix' }],
  },
  {
    word: 'preamble',
    clue: 'An introductory statement before a constitution or statute',
    literal: 'walking in front',
    solution: [
      { id: 'pre', text: 'pre', meaning: 'before, in front', kind: 'prefix' },
      { id: 'amble', text: 'amble', meaning: 'to walk', kind: 'root' },
    ],
    decoys: [{ id: 'post', text: 'post', meaning: 'after', kind: 'prefix' }],
  },
  {
    word: 'ambiguous',
    clue: 'Open to more than one interpretation; unclear',
    literal: 'driving in both directions',
    solution: [
      { id: 'ambi', text: 'ambi', meaning: 'both ways', kind: 'prefix' },
      { id: 'gu', text: 'gu', meaning: 'to drive, lead (agere)', kind: 'root' },
      { id: 'ous', text: 'ous', meaning: 'tending to', kind: 'suffix' },
    ],
    decoys: [{ id: 'prod', text: 'prod', meaning: 'forth', kind: 'prefix' }],
  },
  {
    word: 'prodigal',
    clue: 'Recklessly wasteful and extravagant with resources',
    literal: 'driving forth lavishly',
    solution: [
      { id: 'prod', text: 'prod', meaning: 'forth, away', kind: 'prefix' },
      { id: 'ig', text: 'ig', meaning: 'to drive (agere)', kind: 'root' },
      { id: 'al', text: 'al', meaning: 'inclined to', kind: 'suffix' },
    ],
    decoys: [{ id: 'co', text: 'co', meaning: 'together', kind: 'prefix' }],
  },
  {
    word: 'superfluous',
    clue: 'More than enough; unnecessary and excessive',
    literal: 'overflowing the brim',
    solution: [
      { id: 'super', text: 'super', meaning: 'over, above', kind: 'prefix' },
      { id: 'flu', text: 'flu', meaning: 'to flow', kind: 'root' },
      { id: 'ous', text: 'ous', meaning: 'full of', kind: 'suffix' },
    ],
    decoys: [{ id: 'con', text: 'con', meaning: 'together', kind: 'prefix' }],
  },
  {
    word: 'confluence',
    clue: 'A flowing together of rivers, ideas, or crowds',
    literal: 'flowing together',
    solution: [
      { id: 'con', text: 'con', meaning: 'together', kind: 'prefix' },
      { id: 'flu', text: 'flu', meaning: 'to flow', kind: 'root' },
      { id: 'ence', text: 'ence', meaning: 'act or place of', kind: 'suffix' },
    ],
    decoys: [{ id: 'af', text: 'af', meaning: 'toward', kind: 'prefix' }],
  },
  {
    word: 'incoherent',
    clue: 'Disjointed, muddled, and failing to hold together logically',
    literal: 'not sticking together',
    solution: [
      { id: 'in', text: 'in', meaning: 'not', kind: 'prefix' },
      { id: 'coher', text: 'coher', meaning: 'to cling together', kind: 'root' },
      { id: 'ent', text: 'ent', meaning: 'being', kind: 'suffix' },
    ],
    decoys: [{ id: 'ad', text: 'ad', meaning: 'toward', kind: 'prefix' }],
  },
  {
    word: 'transcend',
    clue: 'To rise above or go beyond ordinary limits',
    literal: 'climbing across',
    solution: [
      { id: 'tran', text: 'tran', meaning: 'across, beyond', kind: 'prefix' },
      { id: 'scend', text: 'scend', meaning: 'to climb', kind: 'root' },
    ],
    decoys: [{ id: 'de', text: 'de', meaning: 'down', kind: 'prefix' }],
  },
  {
    word: 'precocious',
    clue: 'Developing abilities or maturity unusually early',
    literal: 'ripened beforehand in the sun',
    solution: [
      { id: 'pre', text: 'pre', meaning: 'before, early', kind: 'prefix' },
      { id: 'coc', text: 'coc', meaning: 'to cook, ripen', kind: 'root' },
      { id: 'ious', text: 'ious', meaning: 'characterized by', kind: 'suffix' },
    ],
    decoys: [{ id: 'con', text: 'con', meaning: 'together', kind: 'prefix' }],
  },
  {
    word: 'interlude',
    clue: 'An intervening pause or performance between acts',
    literal: 'play between',
    solution: [
      { id: 'inter', text: 'inter', meaning: 'between', kind: 'prefix' },
      { id: 'lude', text: 'lude', meaning: 'play, game (lūdus)', kind: 'root' },
    ],
    decoys: [{ id: 'pre', text: 'pre', meaning: 'before', kind: 'prefix' }],
  },
  {
    word: 'prelude',
    clue: 'An introductory piece or event leading to something larger',
    literal: 'playing beforehand',
    solution: [
      { id: 'pre', text: 'pre', meaning: 'beforehand', kind: 'prefix' },
      { id: 'lude', text: 'lude', meaning: 'to play', kind: 'root' },
    ],
    decoys: [{ id: 'de', text: 'de', meaning: 'deceptively', kind: 'prefix' }],
  },
  {
    word: 'neologism',
    clue: 'A newly coined word or expression entering a language',
    literal: 'new word-expression',
    solution: [
      { id: 'neo', text: 'neo', meaning: 'new', kind: 'prefix' },
      { id: 'log', text: 'log', meaning: 'word, speech', kind: 'root' },
      { id: 'ism', text: 'ism', meaning: 'usage or coinage', kind: 'suffix' },
    ],
    decoys: [{ id: 'epi', text: 'epi', meaning: 'after, upon', kind: 'prefix' }],
  },
  {
    word: 'eulogy',
    clue: 'A speech praising someone who has recently died',
    literal: 'speaking well of',
    solution: [
      { id: 'eu', text: 'eu', meaning: 'well, good', kind: 'prefix' },
      { id: 'log', text: 'log', meaning: 'speech, words', kind: 'root' },
      { id: 'y', text: 'y', meaning: 'act of', kind: 'suffix' },
    ],
    decoys: [{ id: 'apo', text: 'apo', meaning: 'away from', kind: 'prefix' }],
  },
  {
    word: 'protagonist',
    clue: 'The central character driving a drama or story',
    literal: 'first actor in the contest',
    solution: [
      { id: 'prot', text: 'prot', meaning: 'first, chief', kind: 'prefix' },
      { id: 'agon', text: 'agon', meaning: 'contest, struggle', kind: 'root' },
      { id: 'ist', text: 'ist', meaning: 'combatant, actor', kind: 'suffix' },
    ],
    decoys: [{ id: 'ant', text: 'ant', meaning: 'against', kind: 'prefix' }],
  },
  {
    word: 'antagonist',
    clue: 'An active adversary or opponent in a conflict',
    literal: 'one struggling against',
    solution: [
      { id: 'ant', text: 'ant', meaning: 'against', kind: 'prefix' },
      { id: 'agon', text: 'agon', meaning: 'contest, struggle', kind: 'root' },
      { id: 'ist', text: 'ist', meaning: 'one who', kind: 'suffix' },
    ],
    decoys: [{ id: 'prot', text: 'prot', meaning: 'first', kind: 'prefix' }],
  },
  {
    word: 'pseudonym',
    clue: 'A fictitious pen name adopted by an author',
    literal: 'false name',
    solution: [
      { id: 'pseud', text: 'pseud', meaning: 'false, feigned', kind: 'prefix' },
      { id: 'onym', text: 'onym', meaning: 'name', kind: 'root' },
    ],
    decoys: [{ id: 'syn', text: 'syn', meaning: 'same, together', kind: 'prefix' }],
  },
  {
    word: 'anonymous',
    clue: 'Bearing no name or unacknowledged in authorship',
    literal: 'without a name',
    solution: [
      { id: 'an', text: 'an', meaning: 'without, not', kind: 'prefix' },
      { id: 'onym', text: 'onym', meaning: 'name', kind: 'root' },
      { id: 'ous', text: 'ous', meaning: 'having', kind: 'suffix' },
    ],
    decoys: [{ id: 'syn', text: 'syn', meaning: 'together', kind: 'prefix' }],
  },
  {
    word: 'paradox',
    clue: 'A statement that seems self-contradictory yet reveals a truth',
    literal: 'contrary to expectation',
    solution: [
      { id: 'para', text: 'para', meaning: 'contrary to, beyond', kind: 'prefix' },
      { id: 'dox', text: 'dox', meaning: 'opinion, belief', kind: 'root' },
    ],
    decoys: [{ id: 'ortho', text: 'ortho', meaning: 'straight, right', kind: 'prefix' }],
  },
  {
    word: 'orthodox',
    clue: 'Adhering to traditional, established doctrine',
    literal: 'straight opinion',
    solution: [
      { id: 'ortho', text: 'ortho', meaning: 'straight, true', kind: 'prefix' },
      { id: 'dox', text: 'dox', meaning: 'opinion, belief', kind: 'root' },
    ],
    decoys: [{ id: 'hetero', text: 'hetero', meaning: 'other, different', kind: 'prefix' }],
  },
  {
    word: 'heterodox',
    clue: 'Departing from accepted standards or orthodox beliefs',
    literal: 'other opinion',
    solution: [
      { id: 'hetero', text: 'hetero', meaning: 'other, different', kind: 'prefix' },
      { id: 'dox', text: 'dox', meaning: 'opinion, teaching', kind: 'root' },
    ],
    decoys: [{ id: 'ortho', text: 'ortho', meaning: 'straight, right', kind: 'prefix' }],
  },
  {
    word: 'pandemic',
    clue: 'An outbreak prevalent across a whole country or the world',
    literal: 'affecting all the people',
    solution: [
      { id: 'pan', text: 'pan', meaning: 'all, every', kind: 'prefix' },
      { id: 'dem', text: 'dem', meaning: 'people', kind: 'root' },
      { id: 'ic', text: 'ic', meaning: 'pertaining to', kind: 'suffix' },
    ],
    decoys: [{ id: 'epi', text: 'epi', meaning: 'upon, among', kind: 'prefix' }],
  },
  {
    word: 'pandemonium',
    clue: 'Wild, noisy uproar and utter chaos',
    literal: 'palace of all the demons',
    solution: [
      { id: 'pan', text: 'pan', meaning: 'all', kind: 'prefix' },
      { id: 'demon', text: 'demon', meaning: 'spirit, demon', kind: 'root' },
      { id: 'ium', text: 'ium', meaning: 'place or hall', kind: 'suffix' },
    ],
    decoys: [{ id: 'mono', text: 'mono', meaning: 'one', kind: 'prefix' }],
  },
  {
    word: 'euphemism',
    clue: 'A mild expression substituted for something blunt or harsh',
    literal: 'speaking with fair words',
    solution: [
      { id: 'eu', text: 'eu', meaning: 'good, auspicious', kind: 'prefix' },
      { id: 'phem', text: 'phem', meaning: 'to speak', kind: 'root' },
      { id: 'ism', text: 'ism', meaning: 'expression', kind: 'suffix' },
    ],
    decoys: [{ id: 'blas', text: 'blas', meaning: 'injurious', kind: 'prefix' }],
  },
  {
    word: 'synergy',
    clue: 'Combined action yielding a greater effect than separate efforts',
    literal: 'working together',
    solution: [
      { id: 'syn', text: 'syn', meaning: 'together', kind: 'prefix' },
      { id: 'erg', text: 'erg', meaning: 'work, action', kind: 'root' },
      { id: 'y', text: 'y', meaning: 'process', kind: 'suffix' },
    ],
    decoys: [{ id: 'leth', text: 'leth', meaning: 'forgetfulness', kind: 'prefix' }],
  },
  {
    word: 'antithesis',
    clue: 'The direct opposite or rhetorical contrast of ideas',
    literal: 'placing against',
    solution: [
      { id: 'anti', text: 'anti', meaning: 'against, opposite', kind: 'prefix' },
      { id: 'thes', text: 'thes', meaning: 'placing, proposition', kind: 'root' },
      { id: 'is', text: 'is', meaning: 'act or state', kind: 'suffix' },
    ],
    decoys: [{ id: 'hypo', text: 'hypo', meaning: 'under', kind: 'prefix' }],
  },
  {
    word: 'hypothesis',
    clue: 'A proposed starting explanation to be tested by evidence',
    literal: 'placing underneath as a foundation',
    solution: [
      { id: 'hypo', text: 'hypo', meaning: 'under, beneath', kind: 'prefix' },
      { id: 'thes', text: 'thes', meaning: 'placing', kind: 'root' },
      { id: 'is', text: 'is', meaning: 'foundation', kind: 'suffix' },
    ],
    decoys: [{ id: 'syn', text: 'syn', meaning: 'together', kind: 'prefix' }],
  },
  {
    word: 'synthesis',
    clue: 'Combining separate elements into a coherent whole',
    literal: 'putting together',
    solution: [
      { id: 'syn', text: 'syn', meaning: 'together', kind: 'prefix' },
      { id: 'thes', text: 'thes', meaning: 'placing, putting', kind: 'root' },
      { id: 'is', text: 'is', meaning: 'process', kind: 'suffix' },
    ],
    decoys: [{ id: 'anti', text: 'anti', meaning: 'against', kind: 'prefix' }],
  },
  {
    word: 'perimeter',
    clue: 'The continuous outer boundary length of a shape',
    literal: 'measuring around',
    solution: [
      { id: 'peri', text: 'peri', meaning: 'around', kind: 'prefix' },
      { id: 'meter', text: 'meter', meaning: 'measure', kind: 'root' },
    ],
    decoys: [{ id: 'baro', text: 'baro', meaning: 'weight, pressure', kind: 'prefix' }],
  },
  {
    word: 'barometer',
    clue: 'Instrument measuring atmospheric pressure to forecast weather',
    literal: 'weight-measurer',
    solution: [
      { id: 'baro', text: 'baro', meaning: 'weight, pressure', kind: 'prefix' },
      { id: 'meter', text: 'meter', meaning: 'measure', kind: 'root' },
    ],
    decoys: [{ id: 'thermo', text: 'thermo', meaning: 'heat', kind: 'prefix' }],
  },
  {
    word: 'symmetry',
    clue: 'Balanced, harmonious proportion between halves',
    literal: 'measuring together',
    solution: [
      { id: 'sym', text: 'sym', meaning: 'together, alike', kind: 'prefix' },
      { id: 'metr', text: 'metr', meaning: 'measure', kind: 'root' },
      { id: 'y', text: 'y', meaning: 'quality of', kind: 'suffix' },
    ],
    decoys: [{ id: 'peri', text: 'peri', meaning: 'around', kind: 'prefix' }],
  },
  {
    word: 'epidermis',
    clue: 'The protective outer cellular layer of skin',
    literal: 'upon the skin',
    solution: [
      { id: 'epi', text: 'epi', meaning: 'upon, outer', kind: 'prefix' },
      { id: 'derm', text: 'derm', meaning: 'skin, hide', kind: 'root' },
      { id: 'is', text: 'is', meaning: 'layer', kind: 'suffix' },
    ],
    decoys: [{ id: 'hypo', text: 'hypo', meaning: 'under', kind: 'prefix' }],
  },
  {
    word: 'pachyderm',
    clue: 'A thick-skinned mammal such as an elephant or rhinoceros',
    literal: 'thick-skinned',
    solution: [
      { id: 'pachy', text: 'pachy', meaning: 'thick', kind: 'prefix' },
      { id: 'derm', text: 'derm', meaning: 'skin, hide', kind: 'root' },
    ],
    decoys: [{ id: 'epi', text: 'epi', meaning: 'upon', kind: 'prefix' }],
  },
  {
    word: 'taxidermy',
    clue: 'Preparing and mounting animal skins in lifelike form',
    literal: 'arranging skin',
    solution: [
      { id: 'taxi', text: 'taxi', meaning: 'arrangement, order', kind: 'prefix' },
      { id: 'derm', text: 'derm', meaning: 'skin', kind: 'root' },
      { id: 'y', text: 'y', meaning: 'craft of', kind: 'suffix' },
    ],
    decoys: [{ id: 'nom', text: 'nom', meaning: 'law', kind: 'root' }],
  },
];

const ROLE_TONE: Record<ForgeRole, { bg: string; color: string; label: string }> = {
  prefix: { bg: 'var(--morph-prefix-bg)', color: 'var(--morph-prefix-ink)', label: 'PREFIX' },
  root: { bg: 'var(--morph-root-bg)', color: 'var(--morph-root-ink)', label: 'ROOT' },
  suffix: { bg: 'var(--morph-suffix-bg)', color: 'var(--morph-suffix-ink)', label: 'SUFFIX' },
};

const EXTRA_DECOY_POOL: Record<ForgeRole, ForgePiece[]> = {
  prefix: [
    { id: 'xp-anti', text: 'anti', meaning: 'against, opposite', kind: 'prefix' },
    { id: 'xp-circum', text: 'circum', meaning: 'around', kind: 'prefix' },
    { id: 'xp-contra', text: 'contra', meaning: 'against, counter', kind: 'prefix' },
    { id: 'xp-epi', text: 'epi', meaning: 'upon, over', kind: 'prefix' },
    { id: 'xp-hyper', text: 'hyper', meaning: 'over, beyond', kind: 'prefix' },
    { id: 'xp-hypo', text: 'hypo', meaning: 'under, beneath', kind: 'prefix' },
    { id: 'xp-inter', text: 'inter', meaning: 'between, among', kind: 'prefix' },
    { id: 'xp-peri', text: 'peri', meaning: 'around, near', kind: 'prefix' },
    { id: 'xp-proto', text: 'proto', meaning: 'first, original', kind: 'prefix' },
    { id: 'xp-retro', text: 'retro', meaning: 'backward', kind: 'prefix' },
    { id: 'xp-sub', text: 'sub', meaning: 'under, below', kind: 'prefix' },
    { id: 'xp-trans', text: 'trans', meaning: 'across, beyond', kind: 'prefix' },
    { id: 'xp-ambi', text: 'ambi', meaning: 'both, around', kind: 'prefix' },
    { id: 'xp-omni', text: 'omni', meaning: 'all, every', kind: 'prefix' },
    { id: 'xp-tele', text: 'tele', meaning: 'far, distant', kind: 'prefix' },
  ],
  root: [
    { id: 'xr-morph', text: 'morph', meaning: 'form, shape', kind: 'root' },
    { id: 'xr-graph', text: 'graph', meaning: 'to write, draw', kind: 'root' },
    { id: 'xr-phon', text: 'phon', meaning: 'sound, voice', kind: 'root' },
    { id: 'xr-lum', text: 'lum', meaning: 'light', kind: 'root' },
    { id: 'xr-cred', text: 'cred', meaning: 'to believe, trust', kind: 'root' },
    { id: 'xr-duc', text: 'duc', meaning: 'to lead, draw', kind: 'root' },
    { id: 'xr-fer', text: 'fer', meaning: 'to bear, carry', kind: 'root' },
    { id: 'xr-grad', text: 'grad', meaning: 'step, degree', kind: 'root' },
    { id: 'xr-man', text: 'man', meaning: 'hand', kind: 'root' },
    { id: 'xr-mit', text: 'mit', meaning: 'to send', kind: 'root' },
    { id: 'xr-port', text: 'port', meaning: 'to carry', kind: 'root' },
    { id: 'xr-scrib', text: 'scrib', meaning: 'to write', kind: 'root' },
    { id: 'xr-sent', text: 'sent', meaning: 'to feel, sense', kind: 'root' },
    { id: 'xr-vid', text: 'vid', meaning: 'to see', kind: 'root' },
    { id: 'xr-voc', text: 'voc', meaning: 'voice, call', kind: 'root' },
    { id: 'xr-log', text: 'log', meaning: 'word, reason', kind: 'root' },
  ],
  suffix: [
    { id: 'xs-able', text: 'able', meaning: 'capable of', kind: 'suffix' },
    { id: 'xs-ance', text: 'ance', meaning: 'state or quality', kind: 'suffix' },
    { id: 'xs-ary', text: 'ary', meaning: 'relating to', kind: 'suffix' },
    { id: 'xs-ate', text: 'ate', meaning: 'to make or act', kind: 'suffix' },
    { id: 'xs-fy', text: 'fy', meaning: 'to make, cause', kind: 'suffix' },
    { id: 'xs-ic', text: 'ic', meaning: 'pertaining to', kind: 'suffix' },
    { id: 'xs-ish', text: 'ish', meaning: 'somewhat like', kind: 'suffix' },
    { id: 'xs-ist', text: 'ist', meaning: 'practitioner of', kind: 'suffix' },
    { id: 'xs-ity', text: 'ity', meaning: 'quality or state', kind: 'suffix' },
    { id: 'xs-ive', text: 'ive', meaning: 'tending to', kind: 'suffix' },
    { id: 'xs-ment', text: 'ment', meaning: 'result of action', kind: 'suffix' },
    { id: 'xs-ory', text: 'ory', meaning: 'place or function', kind: 'suffix' },
    { id: 'xs-ous', text: 'ous', meaning: 'full of', kind: 'suffix' },
  ],
};

function seededShuffle<T>(items: T[], seed: string): T[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    h = (Math.imul(h ^ (h >>> 15), 2246822507) + 1013904223) >>> 0;
    const j = h % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildShuffledIndices(n: number): number[] {
  const arr = Array.from({ length: n }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const SAME_STEM_POS_SIBLINGS = new Set([
  'euphoric',
  'introspective',
  'magnanimity',
  'unanimity',
  'contradictory',
  'predictive',
  'valedictory',
  'empathic',
  'synchronous',
  'autonomic',
  'autonomous',
  'anarchic',
  'anarchist',
  'symphonic',
  'metamorphic',
  'philanthropic',
  'philosophic',
  'agoraphobic',
  'resonance',
  'resonate',
  'incredulity',
  'ambiguity',
  'superfluity',
  'precocity',
  'anonymity',
  'symmetric',
]);

interface WordForgeGameProps {
  core?: LexiconCore;
  onSelectWord: (wordId: string) => void;
  onOpenGames?: () => void;
  hideHeader?: boolean;
  stickyFooter?: boolean;
  resetSignal?: number;
  clearSignal?: number;
  revealSignal?: number;
  onStatusChange?: (status: GameStageStatus) => void;
}

export const WordForgeGame: React.FC<WordForgeGameProps> = ({
  core,
  onSelectWord,
  onOpenGames,
  hideHeader = false,
  stickyFooter = false,
  resetSignal = 0,
  clearSignal = 0,
  revealSignal = 0,
  onStatusChange,
}) => {
  const deckRef = React.useRef<number[]>(buildShuffledIndices(FORGE_CHALLENGES.length));
  const [index, setIndex] = useState<number>(() => deckRef.current.pop() ?? 0);
  const [slots, setSlots] = useState<Partial<Record<ForgeRole, ForgePiece>>>({});
  const [solved, setSolved] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [litPeeked, setLitPeeked] = useState(false);
  const [solvedIpa, setSolvedIpa] = useState<string | null>(null);
  const [solvedAudioUrl, setSolvedAudioUrl] = useState<string | undefined>(undefined);
  const [speaking, setSpeaking] = useState(false);
  const lastResetRef = React.useRef(resetSignal);
  const lastClearRef = React.useRef(clearSignal);
  const lastRevealRef = React.useRef(revealSignal);

  const challenge = FORGE_CHALLENGES[index % FORGE_CHALLENGES.length];
  const columns = useMemo<ForgeRole[]>(() => challenge.solution.map((s) => s.kind), [challenge]);
  const filledCount = columns.filter((r) => Boolean(slots[r])).length;

  React.useEffect(() => {
    setLitPeeked(false);
    setSolvedIpa(null);
    setSolvedAudioUrl(undefined);
  }, [challenge.word, index]);

  React.useEffect(() => {
    if (!solved || !core) return;
    let cancelled = false;
    loadWordDossier(core, challenge.word.toLowerCase())
      .then((d) => {
        if (cancelled || !d) return;
        setSolvedIpa(d.ipa.us || d.ipa.uk || null);
        setSolvedAudioUrl(d.audio?.us || d.audio?.uk);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [solved, core, challenge.word]);

  const handleSpeakSolved = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (speaking) return;
    setSpeaking(true);
    try {
      await playWordPronunciation(challenge.word, solvedAudioUrl, 'us');
    } finally {
      setSpeaking(false);
    }
  };

  const handleNext = React.useCallback(() => {
    setIndex((cur) => {
      if (deckRef.current.length === 0) {
        deckRef.current = buildShuffledIndices(FORGE_CHALLENGES.length);
      }
      let next = deckRef.current.pop() ?? 0;
      if (next === cur && FORGE_CHALLENGES.length > 1) {
        if (deckRef.current.length === 0) {
          deckRef.current = buildShuffledIndices(FORGE_CHALLENGES.length);
        }
        next = deckRef.current.pop() ?? ((cur + 1) % FORGE_CHALLENGES.length);
      }
      return next;
    });
    setSlots({});
    setSolved(false);
    setRevealed(false);
    setLitPeeked(false);
  }, []);

  const handleReveal = React.useCallback(() => {
    const solvedSlots: Partial<Record<ForgeRole, ForgePiece>> = {};
    for (const p of challenge.solution) solvedSlots[p.kind] = p;
    setSlots(solvedSlots);
    setSolved(true);
    setRevealed(true);
  }, [challenge]);

  React.useEffect(() => {
    if (resetSignal !== lastResetRef.current) {
      lastResetRef.current = resetSignal;
      handleNext();
    }
  }, [resetSignal, handleNext]);

  React.useEffect(() => {
    if (clearSignal !== lastClearRef.current) {
      lastClearRef.current = clearSignal;
      if (!solved) setSlots({});
    }
  }, [clearSignal, solved]);

  React.useEffect(() => {
    if (revealSignal !== lastRevealRef.current) {
      lastRevealRef.current = revealSignal;
      if (!solved) handleReveal();
    }
  }, [revealSignal, solved, handleReveal]);

  React.useEffect(() => {
    onStatusChange?.({
      canClear: !solved && filledCount > 0,
      canReveal: !solved,
      solved,
      onNext: handleNext,
    });
  }, [onStatusChange, solved, filledCount, handleNext]);

  const columnTiles = useMemo(() => {
    const map: Record<ForgeRole, ForgePiece[]> = { prefix: [], root: [], suffix: [] };
    for (const p of [...challenge.solution, ...challenge.decoys]) {
      map[p.kind].push(p);
    }
    const solPrefix = challenge.solution.find((p) => p.kind === 'prefix')?.text || '';
    const solRoot = challenge.solution.find((p) => p.kind === 'root')?.text || '';
    const targetPerColumn = 4;
    for (const role of columns) {
      const existingTexts = new Set(map[role].map((p) => p.text.toLowerCase()));
      const existingMeanings = new Set(map[role].map((p) => p.meaning.toLowerCase()));
      const extraCandidates = seededShuffle(EXTRA_DECOY_POOL[role], `pool:${challenge.word}:${role}:${index}`);
      for (const cand of extraCandidates) {
        if (map[role].length >= targetPerColumn) break;
        if (existingTexts.has(cand.text.toLowerCase()) || existingMeanings.has(cand.meaning.toLowerCase())) continue;
        if (role === 'suffix') {
          const siblingWord = `${solPrefix}${solRoot}${cand.text}`.toLowerCase();
          if (SAME_STEM_POS_SIBLINGS.has(siblingWord) || core?.indexMap.has(siblingWord)) {
            continue;
          }
        }
        map[role].push(cand);
        existingTexts.add(cand.text.toLowerCase());
        existingMeanings.add(cand.meaning.toLowerCase());
      }
      map[role] = seededShuffle(map[role], `${challenge.word}:${role}:${index}`);
    }
    return map;
  }, [challenge, columns, index, core]);

  const forgedWord = columns.map((r) => slots[r]?.text || '').join('');
  const isWrongFull = !solved && filledCount === columns.length && forgedWord !== challenge.word;
  const isForgedRealWord = Boolean(isWrongFull && core?.indexMap.has(forgedWord.toLowerCase()));

  const handleTogglePiece = (piece: ForgePiece) => {
    if (solved) return;
    setSlots((prev) => {
      const next = { ...prev };
      if (next[piece.kind]?.id === piece.id) {
        delete next[piece.kind];
      } else {
        next[piece.kind] = piece;
      }

      const allFilled = columns.every((r) => Boolean(next[r]));
      if (allFilled) {
        const candidate = columns.map((r) => next[r]!.text).join('');
        if (candidate === challenge.word) {
          setSolved(true);
        }
      }
      return next;
    });
  };

  const handleClearSlot = (role: ForgeRole) => {
    if (solved) return;
    setSlots((prev) => {
      const next = { ...prev };
      delete next[role];
      return next;
    });
  };

  const advanceSwipe = useGameAdvance(solved, handleNext);

  return (
    <div
      className="card"
      {...advanceSwipe.bindings}
      style={{
        padding: '1.45rem 1.55rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.9rem',
        transform: advanceSwipe.offsetX ? `translateX(${advanceSwipe.offsetX}px)` : undefined,
        transition: advanceSwipe.isDragging ? 'none' : 'transform 180ms var(--ease-smooth)',
      }}
    >
      {!hideHeader && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
            <Hammer size={15} style={{ color: 'var(--accent)' }} />
            <span className="eyebrow" style={{ color: 'var(--accent)' }}>
              Word Forge
            </span>
          </div>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            {onOpenGames && (
              <button
                onClick={onOpenGames}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  color: 'var(--accent)',
                }}
              >
                All games <ArrowRight size={14} />
              </button>
            )}
            <button
              className="bare-icon-btn"
              onClick={handleNext}
              aria-label="New word forge"
              title="New random word"
              style={{ padding: '0.32rem' }}
            >
              <RefreshCw size={17} />
            </button>
          </div>
        </div>
      )}

      {/* Definition & Progressive 5s Unblurring LIT. Clue Banner */}
      <div
        style={{
          padding: '0.72rem 0.95rem',
          borderRadius: 'var(--radius-md)',
          background: 'var(--bg-subtle)',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.26rem',
        }}
      >
        <div style={{ fontSize: 'clamp(1.02rem, 3.2vw, 1.15rem)', fontWeight: 600, color: 'var(--ink-primary)', lineHeight: 1.35 }}>
          “{challenge.clue}”
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.6rem',
            flexWrap: 'wrap',
            fontSize: '0.94rem',
            color: 'var(--ink-secondary)',
            lineHeight: 1.35,
          }}
        >
          <div style={{ minWidth: 0 }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.08em', color: 'var(--accent)', marginRight: '0.4rem' }}>
              LIT.
            </span>
            <span
              key={`${index}-${challenge.word}`}
              role={!solved ? 'button' : undefined}
              tabIndex={!solved ? 0 : undefined}
              aria-label={!solved && !litPeeked ? 'Tap to peek literal meaning' : undefined}
              title={!solved && !litPeeked ? 'Tap to peek' : undefined}
              onClick={!solved ? () => setLitPeeked((v) => !v) : undefined}
              onKeyDown={
                !solved
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setLitPeeked((v) => !v);
                      }
                    }
                  : undefined
              }
              className={`word-specimen ${solved || litPeeked ? '' : 'lit-unblur'}`}
              style={{
                fontStyle: 'italic',
                cursor: !solved ? 'pointer' : 'default',
              }}
            >
              “{challenge.literal}”
            </span>
          </div>

          {solved && (solvedIpa || solvedAudioUrl || core) && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.32rem', flexShrink: 0 }}>
              {solvedIpa && (
                <span className="mono-ipa" style={{ fontSize: '0.95rem', fontWeight: 500, color: 'var(--ipa-accent)' }}>
                  {solvedIpa}
                </span>
              )}
              <button
                type="button"
                className="bare-icon-btn"
                onClick={handleSpeakSolved}
                aria-label={`Pronounce ${challenge.word}`}
                title={`Hear ${challenge.word}`}
                style={{ padding: '0.18rem', color: speaking ? 'var(--ipa-accent)' : 'var(--ink-secondary)' }}
              >
                <Volume2 size={16} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Column Headers + Fixed-Height Anvil Row (merges smoothly into one combined word with ZERO height shift!) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.42rem' }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))`,
            gap: '0.5rem',
            opacity: solved ? 0.45 : 1,
            transition: 'opacity 240ms ease',
          }}
        >
          {columns.map((role) => (
            <div
              key={role}
              style={{
                fontSize: '0.68rem',
                fontWeight: 700,
                letterSpacing: '0.08em',
                color: ROLE_TONE[role].color,
                textAlign: 'center',
              }}
            >
              {ROLE_TONE[role].label}
            </div>
          ))}
        </div>

        <div className="wf-anvil-shell">
          {/* Playing slots */}
          <div
            className={`wf-anvil-slots ${solved ? 'merged' : ''}`}
            style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}
          >
            {columns.map((role) => {
              const tone = ROLE_TONE[role];
              const slotted = slots[role];
              return (
                <button
                  key={role}
                  type="button"
                  disabled={!slotted || solved}
                  onClick={() => slotted && handleClearSlot(role)}
                  style={{
                    width: '100%',
                    minHeight: '48px',
                    padding: '0.38rem 0.45rem',
                    borderRadius: 'var(--radius-md)',
                    border: `1.5px ${slotted ? 'solid' : 'dashed'} ${
                      isWrongFull ? 'var(--accent-amber)' : slotted ? tone.color : 'var(--border-strong)'
                    }`,
                    background: isWrongFull
                      ? 'var(--accent-amber-soft)'
                      : slotted
                        ? 'var(--bg-surface)'
                        : 'var(--bg-canvas)',
                    color: isWrongFull ? 'var(--accent-amber)' : slotted ? tone.color : 'var(--ink-muted)',
                    fontFamily: slotted ? 'var(--font-serif)' : 'var(--font-sans)',
                    fontSize: slotted ? '1.16rem' : '0.82rem',
                    fontWeight: 500,
                    cursor: slotted && !solved ? 'pointer' : 'default',
                    transition: 'all 140ms ease',
                  }}
                  title={slotted ? `Remove ${slotted.text}` : undefined}
                >
                  {slotted
                    ? role === 'prefix'
                      ? `${slotted.text}-`
                      : role === 'suffix'
                        ? `-${slotted.text}`
                        : slotted.text
                    : '—'}
                </button>
              );
            })}
          </div>

          {/* Merged combined word overlay (exact same height — zero page shift, zero checkmark!) */}
          <button
            type="button"
            tabIndex={solved ? 0 : -1}
            onClick={() => solved && onSelectWord(challenge.word)}
            className={`wf-anvil-merged ${solved ? 'visible' : ''} ${solved && !revealed ? 'win-glow' : ''}`}
            aria-label={`Open ${challenge.word}`}
            title={`Explore “${challenge.word}”`}
            style={{
              borderColor: revealed ? 'var(--border-strong)' : 'var(--accent-sage)',
              background: revealed ? 'var(--bg-surface)' : 'var(--accent-sage-soft)',
            }}
          >
            <span className="display-word" style={{ fontSize: 'clamp(1.5rem, 4.8vw, 1.85rem)', letterSpacing: '-0.015em' }}>
              {challenge.solution.map((p, idx) => (
                <span key={`${p.id}-${idx}`} style={{ color: ROLE_TONE[p.kind].color }}>
                  {p.text}
                </span>
              ))}
            </span>
          </button>
        </div>

        {/* Fragment Columns — remain in place and softly grey out on solve so layout height never shifts */}
        <div
          className={`wf-columns-wrap ${solved ? 'dimmed' : ''}`}
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))`,
            gap: '0.5rem',
          }}
        >
          {columns.map((role) => {
            const tone = ROLE_TONE[role];
            const slotted = slots[role];
            const tiles = columnTiles[role];
            return (
              <div key={role} style={{ display: 'flex', flexDirection: 'column', gap: '0.38rem', minWidth: 0 }}>
                {tiles.map((tile) => {
                  const isPicked = slotted?.id === tile.id;
                  return (
                    <button
                      key={tile.id}
                      type="button"
                      tabIndex={solved ? -1 : 0}
                      onClick={() => handleTogglePiece(tile)}
                      style={{
                        width: '100%',
                        minHeight: '56px',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'flex-start',
                        justifyContent: 'center',
                        gap: '0.12rem',
                        padding: '0.44rem 0.62rem',
                        borderRadius: 'var(--radius-md)',
                        background: isPicked ? 'var(--bg-inset)' : tone.bg,
                        border: `1.5px solid ${isPicked ? tone.color : 'transparent'}`,
                        opacity: isPicked && !solved ? 0.55 : 1,
                        textAlign: 'left',
                        transition: 'opacity 140ms ease, border-color 140ms ease',
                      }}
                    >
                      <span className="word-specimen" style={{ fontSize: '1.08rem', fontWeight: 500, color: tone.color, lineHeight: 1.15 }}>
                        {role === 'prefix' ? `${tile.text}-` : role === 'suffix' ? `-${tile.text}` : tile.text}
                      </span>
                      <span style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', lineHeight: 1.24 }}>
                        {tile.meaning}
                      </span>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {isWrongFull && (
        <div style={{ fontSize: '0.88rem', fontWeight: 500, color: 'var(--accent-amber)' }}>
          {isForgedRealWord
            ? `“${forgedWord}” is a real word, but doesn’t match the clue above — swap a piece!`
            : `“${forgedWord}” isn’t quite right — swap any piece above`}
        </div>
      )}

      {solved && !stickyFooter && (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button className="btn btn-primary game-next-btn" onClick={handleNext}>
            Next
          </button>
        </div>
      )}
    </div>
  );
};
