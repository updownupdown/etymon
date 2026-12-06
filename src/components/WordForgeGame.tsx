import React, { useMemo, useState } from 'react';
import { ArrowRight, ArrowUpRight, Check, Flame, Hammer, RefreshCw, RotateCcw } from 'lucide-react';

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
      { id: 'eph', text: 'eph', meaning: 'upon, for', kind: 'prefix' },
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
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    const j = Math.abs(h) % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

interface WordForgeGameProps {
  onSelectWord: (wordId: string) => void;
  onOpenGames?: () => void;
  hideHeader?: boolean;
  resetSignal?: number;
  onStreakChange?: (streak: number) => void;
}

export const WordForgeGame: React.FC<WordForgeGameProps> = ({
  onSelectWord,
  onOpenGames,
  hideHeader = false,
  resetSignal = 0,
  onStreakChange,
}) => {
  const [index, setIndex] = useState(() => Math.floor(Math.random() * FORGE_CHALLENGES.length));
  const [slots, setSlots] = useState<Partial<Record<ForgeRole, ForgePiece>>>({});
  const [solved, setSolved] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [streak, setStreak] = useState(0);

  React.useEffect(() => {
    if (resetSignal === 0) return;
    setIndex((cur) => {
      if (FORGE_CHALLENGES.length <= 1) return 0;
      let next = Math.floor(Math.random() * FORGE_CHALLENGES.length);
      if (next === cur) next = (cur + 1) % FORGE_CHALLENGES.length;
      return next;
    });
    setSlots({});
    setSolved(false);
    setRevealed(false);
  }, [resetSignal]);

  React.useEffect(() => {
    onStreakChange?.(streak);
  }, [streak, onStreakChange]);

  const challenge = FORGE_CHALLENGES[index % FORGE_CHALLENGES.length];
  const columns = useMemo<ForgeRole[]>(() => challenge.solution.map((s) => s.kind), [challenge]);

  const columnTiles = useMemo(() => {
    const map: Record<ForgeRole, ForgePiece[]> = { prefix: [], root: [], suffix: [] };
    for (const p of [...challenge.solution, ...challenge.decoys]) {
      map[p.kind].push(p);
    }
    // Give 4 options per column (3-5 range) by adding distinct role-matched decoys
    const targetPerColumn = columns.length === 2 ? 4 : 4;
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

  const filledCount = columns.filter((r) => Boolean(slots[r])).length;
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
          setStreak((s) => s + 1);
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

  const handleNext = () => {
    setIndex((cur) => {
      if (FORGE_CHALLENGES.length <= 1) return 0;
      let next = Math.floor(Math.random() * FORGE_CHALLENGES.length);
      if (next === cur) next = (cur + 1) % FORGE_CHALLENGES.length;
      return next;
    });
    setSlots({});
    setSolved(false);
    setRevealed(false);
  };

  const handleReveal = () => {
    const solvedSlots: Partial<Record<ForgeRole, ForgePiece>> = {};
    for (const p of challenge.solution) solvedSlots[p.kind] = p;
    setSlots(solvedSlots);
    setSolved(true);
    setRevealed(true);
    setStreak(0);
  };

  return (
    <div
      className="card"
      style={{
        padding: '1.45rem 1.55rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '1.05rem',
      }}
    >
      {!hideHeader && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
            <Hammer size={15} style={{ color: 'var(--accent)' }} />
            <span className="eyebrow" style={{ color: 'var(--accent)' }}>
              Word Forge
            </span>
            {streak > 0 && (
              <span
                className="chip"
                style={{
                  background: 'var(--accent-amber-soft)',
                  color: 'var(--accent-amber)',
                  borderColor: 'transparent',
                  padding: '0.1rem 0.52rem',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                }}
              >
                <Flame size={12} /> {streak}
              </span>
            )}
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

      {/* Larger Definition & LIT. Clue Banner (no redundant prompt heading) */}
      <div
        style={{
          padding: '0.9rem 1.05rem',
          borderRadius: 'var(--radius-md)',
          background: 'var(--bg-subtle)',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.32rem',
        }}
      >
        <div style={{ fontSize: '1.18rem', fontWeight: 600, color: 'var(--ink-primary)', lineHeight: 1.4 }}>
          “{challenge.clue}”
        </div>
        <div style={{ fontSize: '0.98rem', color: 'var(--ink-secondary)', lineHeight: 1.4 }}>
          <span style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.08em', color: 'var(--accent)', marginRight: '0.4rem' }}>
            LIT.
          </span>
          <span className="word-specimen" style={{ fontStyle: 'italic' }}>
            “{challenge.literal}”
          </span>
        </div>
      </div>

      {/* Solved Banner OR Column-Aligned Anvil Slots + Role Columns */}
      {solved ? (
        <div
          className={!revealed ? 'win-glow' : undefined}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.55rem',
            padding: '0.95rem 1.1rem',
            borderRadius: 'var(--radius-md)',
            border: '1.5px solid var(--accent-sage)',
            background: 'var(--accent-sage-soft)',
          }}
        >
          <Check size={20} style={{ color: 'var(--accent-sage)' }} />
          <span className="display-word" style={{ fontSize: 'clamp(1.75rem, 5.2vw, 2.2rem)', letterSpacing: '-0.015em' }}>
            {challenge.solution.map((p, idx) => (
              <span key={`${p.id}-${idx}`} style={{ color: ROLE_TONE[p.kind].color }}>
                {p.text}
              </span>
            ))}
          </span>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))`,
            gap: '0.6rem',
          }}
        >
          {columns.map((role) => {
            const tone = ROLE_TONE[role];
            const slotted = slots[role];
            const tiles = columnTiles[role];

            return (
              <div key={role} style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', minWidth: 0 }}>
                {/* Column Header Label */}
                <div
                  style={{
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    letterSpacing: '0.08em',
                    color: tone.color,
                    textAlign: 'center',
                  }}
                >
                  {tone.label}
                </div>

                {/* Dashed Anvil Drop Slot — Exact Same Width as Column Below */}
                <button
                  type="button"
                  disabled={!slotted}
                  onClick={() => slotted && handleClearSlot(role)}
                  style={{
                    width: '100%',
                    minHeight: '46px',
                    padding: '0.45rem 0.5rem',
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
                    fontSize: slotted ? '1.18rem' : '0.82rem',
                    fontWeight: 700,
                    cursor: slotted ? 'pointer' : 'default',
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

                {/* Column Fragment Cards (no redundant PREFIX/ROOT/SUFFIX micro-label inside cards) */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                  {tiles.map((tile) => {
                    const isPicked = slotted?.id === tile.id;
                    return (
                      <button
                        key={tile.id}
                        type="button"
                        onClick={() => handleTogglePiece(tile)}
                        style={{
                          width: '100%',
                          minHeight: '68px',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'flex-start',
                          justifyContent: 'center',
                          gap: '0.16rem',
                          padding: '0.58rem 0.72rem',
                          borderRadius: 'var(--radius-md)',
                          background: isPicked ? 'var(--bg-inset)' : tone.bg,
                          border: `1.5px solid ${isPicked ? tone.color : 'transparent'}`,
                          opacity: isPicked ? 0.55 : 1,
                          textAlign: 'left',
                          transition: 'opacity 140ms ease, border-color 140ms ease',
                        }}
                      >
                        <span className="word-specimen" style={{ fontSize: '1.12rem', fontWeight: 700, color: tone.color, lineHeight: 1.15 }}>
                          {role === 'prefix' ? `${tile.text}-` : role === 'suffix' ? `-${tile.text}` : tile.text}
                        </span>
                        <span style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', lineHeight: 1.28 }}>
                          {tile.meaning}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Footer Actions */}
      {!solved ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', minHeight: '24px' }}>
          {isWrongFull ? (
            <span style={{ fontSize: '0.9rem', fontWeight: 500, color: 'var(--accent-amber)' }}>
              “{forgedWord}” isn’t quite right — swap any piece above
            </span>
          ) : (
            <span />
          )}
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.75rem' }}>
            {filledCount > 0 && (
              <button
                type="button"
                onClick={() => setSlots({})}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.28rem', fontSize: '0.84rem', fontWeight: 600, color: 'var(--ink-secondary)' }}
              >
                <RotateCcw size={13} /> Clear
              </button>
            )}
            <button
              type="button"
              onClick={handleReveal}
              style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--ink-muted)' }}
            >
              Reveal
            </button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.65rem' }}>
          <button className="btn btn-secondary btn-sm" onClick={() => onSelectWord(challenge.word)}>
            <ArrowUpRight size={15} /> Open Word
          </button>
          <button className="btn btn-primary btn-sm" onClick={handleNext}>
            Next Forge →
          </button>
        </div>
      )}
    </div>
  );
};
