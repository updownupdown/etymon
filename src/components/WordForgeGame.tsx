import React, { useMemo, useState } from 'react';
import { ArrowRight, Hammer, RefreshCw } from 'lucide-react';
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
      { id: 'ic', text: 'ic', meaning: 'pertaining to', kind: 'suffix' },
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
      { id: 'ive', text: 'ive', meaning: 'tending to', kind: 'suffix' },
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

interface WordForgeGameProps {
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
  onSelectWord,
  onOpenGames,
  hideHeader = false,
  stickyFooter = false,
  resetSignal = 0,
  clearSignal = 0,
  revealSignal = 0,
  onStatusChange,
}) => {
  const [index, setIndex] = useState(() => Math.floor(Math.random() * FORGE_CHALLENGES.length));
  const [slots, setSlots] = useState<Partial<Record<ForgeRole, ForgePiece>>>({});
  const [solved, setSolved] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const lastResetRef = React.useRef(resetSignal);
  const lastClearRef = React.useRef(clearSignal);
  const lastRevealRef = React.useRef(revealSignal);

  const challenge = FORGE_CHALLENGES[index % FORGE_CHALLENGES.length];
  const columns = useMemo<ForgeRole[]>(() => challenge.solution.map((s) => s.kind), [challenge]);
  const filledCount = columns.filter((r) => Boolean(slots[r])).length;

  const handleNext = React.useCallback(() => {
    setIndex((cur) => {
      if (FORGE_CHALLENGES.length <= 1) return 0;
      let next = Math.floor(Math.random() * FORGE_CHALLENGES.length);
      if (next === cur) next = (cur + 1) % FORGE_CHALLENGES.length;
      return next;
    });
    setSlots({});
    setSolved(false);
    setRevealed(false);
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
    const targetPerColumn = 4;
    for (const role of columns) {
      const existingTexts = new Set(map[role].map((p) => p.text.toLowerCase()));
      const existingMeanings = new Set(map[role].map((p) => p.meaning.toLowerCase()));
      const extraCandidates = seededShuffle(EXTRA_DECOY_POOL[role], `pool:${challenge.word}:${role}:${index}`);
      for (const cand of extraCandidates) {
        if (map[role].length >= targetPerColumn) break;
        if (existingTexts.has(cand.text.toLowerCase()) || existingMeanings.has(cand.meaning.toLowerCase())) continue;
        map[role].push(cand);
        existingTexts.add(cand.text.toLowerCase());
        existingMeanings.add(cand.meaning.toLowerCase());
      }
      map[role] = seededShuffle(map[role], `${challenge.word}:${role}:${index}`);
    }
    return map;
  }, [challenge, columns, index]);

  const forgedWord = columns.map((r) => slots[r]?.text || '').join('');
  const isWrongFull = !solved && filledCount === columns.length && forgedWord !== challenge.word;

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
        <div style={{ fontSize: '0.94rem', color: 'var(--ink-secondary)', lineHeight: 1.35 }}>
          <span style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.08em', color: 'var(--accent)', marginRight: '0.4rem' }}>
            LIT.
          </span>
          <span
            key={`${index}-${challenge.word}`}
            className={`word-specimen ${solved ? '' : 'lit-unblur'}`}
            style={{ fontStyle: 'italic' }}
          >
            “{challenge.literal}”
          </span>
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
          “{forgedWord}” isn’t quite right — swap any piece above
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
