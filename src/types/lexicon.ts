export type OriginBucket =
  | 'Latin'
  | 'Greek'
  | 'Germanic'
  | 'French'
  | 'Norse'
  | 'Arabic'
  | 'Sanskrit'
  | 'Other';

export interface LexiconManifest {
  version: string;
  mode: string;
  builtAt: string;
  source: string;
  license: string;
  wordCount: number;
  rootCount: number;
  puzzleCount: number;
  shardCount: number;
  shards: string[];
  totalBytes: number;
  clozeBits?: string;
}

/** Compact tuple in index.json: [id, word, primaryPos, ipa, origin, tier, rootIds, shortGloss, shard] */
export type RawIndexTuple = [
  string,
  string,
  string,
  string,
  OriginBucket,
  1 | 2 | 3,
  string[],
  string,
  string
];

export interface IndexEntry {
  id: string;
  word: string;
  pos: string;
  ipa: string;
  origin: OriginBucket;
  tier: 1 | 2 | 3;
  rootIds: string[];
  shortGloss: string;
  shard: string;
}

export interface SenseItem {
  pos: string;
  gloss: string;
  examples?: string[];
  tags?: string[];
  synonyms?: string[];
  antonyms?: string[];
}

export interface LineageStep {
  lang: string;
  langName: string;
  form: string;
  meaning?: string;
  relation?: string;
}

export interface WordDossier {
  id: string;
  word: string;
  pos: string[];
  primaryPos: string;
  origin: OriginBucket;
  tier: 1 | 2 | 3;
  ipa: {
    us?: string;
    uk?: string;
    other?: string[];
  };
  audio?: {
    us?: string;
    uk?: string;
  };
  senses: SenseItem[];
  etymologyText: string;
  lineage: LineageStep[];
  morphemes?: string[];
  rootIds: string[];
  doublets?: string[];
  related?: string[];
  derived?: string[];
}

export interface RootBranch {
  id: string;
  form: string;
  langName: string;
  meaning?: string;
  wordIds: string[];
}

export interface RootEntry {
  id: string;
  form: string;
  lang: string;
  langName: string;
  meaning: string;
  wordIds: string[];
  totalWords: number;
  branches: RootBranch[];
}

export interface CuratedTrack {
  id: string;
  title: string;
  subtitle: string;
  tag: string;
  wordIds: string[];
}

export interface KinshipPuzzle {
  id: string;
  rootForm: string;
  rootLang: string;
  rootMeaning: string;
  explanation: string;
  kinWords: string[];
  decoys: string[];
}

export interface CollectionsData {
  tracks: CuratedTrack[];
  dailyPool: string[];
  kinshipPuzzles: KinshipPuzzle[];
  noClozeIds?: string[];
}
