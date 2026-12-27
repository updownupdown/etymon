import type React from 'react';
import {
  AudioLines,
  Clock,
  Earth,
  Grid2X2,
  Hammer,
  Layers,
  Link2,
  Quote,
  Sparkles,
} from 'lucide-react';

export type GameId =
  | 'kinship'
  | 'forge'
  | 'connections'
  | 'cognates'
  | 'century'
  | 'doublets'
  | 'ipa'
  | 'registers'
  | 'literal';

export interface GameMeta {
  id: GameId;
  title: string;
  tagline: string;
  accent: string;
  soft: string;
  icon: React.ComponentType<{ size?: number }>;
  /** Kept out of the lists and off Home; its address shows a short notice instead. */
  paused?: boolean;
}

export const GAMES_CATALOG: GameMeta[] = [
  {
    id: 'kinship',
    title: 'Root Kinship',
    tagline: 'Spot the 3 English cousins descended from a single ancient root.',
    accent: 'var(--root-accent)',
    soft: 'var(--root-soft)',
    icon: Sparkles,
    paused: true,
  },
  {
    id: 'forge',
    title: 'Word Forge',
    tagline: 'Snap prefixes, roots, and suffixes together to forge the word behind a clue.',
    accent: 'var(--accent)',
    soft: 'var(--accent-soft)',
    icon: Hammer,
  },
  {
    id: 'connections',
    title: 'Root Connections',
    tagline: 'Group a 4×4 grid of 16 words into 4 hidden ancient root families.',
    accent: 'var(--origin-pie)',
    soft: 'var(--origin-pie-soft)',
    icon: Grid2X2,
  },
  {
    id: 'cognates',
    title: 'Cognate Detective',
    tagline: 'Catch the false friend: it looks like the English word, but means something else.',
    accent: 'var(--origin-greek)',
    soft: 'var(--origin-greek-soft)',
    icon: Earth,
  },
  {
    id: 'century',
    title: 'Century Sorter',
    tagline: 'Order four words from earliest to newest entry into the English language.',
    accent: 'var(--set-accent)',
    soft: 'var(--set-soft)',
    icon: Clock,
    paused: true,
  },
  {
    id: 'doublets',
    title: 'Doublet Matchmaker',
    tagline: 'Pair etymological twins that took wildly different roads from one source.',
    accent: 'var(--origin-latin)',
    soft: 'var(--origin-latin-soft)',
    icon: Link2,
  },
  {
    id: 'registers',
    title: 'Register Ladder',
    tagline: 'Sort three words for one idea by their road into English: Germanic, through French, or straight from Latin.',
    accent: 'var(--origin-french)',
    soft: 'var(--origin-french-soft)',
    icon: Layers,
  },
  {
    id: 'literal',
    title: 'Literal Match',
    tagline: 'Connect vivid literal root meanings back to the modern words they became.',
    accent: 'var(--accent)',
    soft: 'var(--accent-soft)',
    icon: Quote,
  },
  {
    id: 'ipa',
    title: 'IPA Sound Sprint',
    tagline: 'Read or listen to an IPA transcription and spot the matching word fast.',
    accent: 'var(--ipa-accent)',
    soft: 'var(--ipa-soft)',
    icon: AudioLines,
  },
];

/** Games on offer. Paused ones stay in the catalog so their addresses still work. */
export const PLAYABLE_GAMES: GameMeta[] = GAMES_CATALOG.filter((g) => !g.paused);
