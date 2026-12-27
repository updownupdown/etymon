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
  formCount?: number;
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
  /** Which separate origin this meaning belongs to: 1 is the first of `others`; absent is the main one. */
  o?: number;
}

/** One stage in a word's history, oldest first. Every field is read from the word's own note. */
export interface LineageStep {
  lang: string;
  langName: string;
  form: string;
  translit?: string;
  meaning?: string;
  literal?: string;
  /** How the next, younger form relates to this one, such as "past participle of". */
  relation?: string;
  /** The note says "possibly", "perhaps" and so on about this step. */
  uncertain?: boolean;
  /** A second form the note names at the same stage. */
  also?: { langName: string; form: string; join: 'and' | 'or' };
}

export interface WordPart {
  form: string;
  /** Language, when it isn't English. */
  lang?: string;
  translit?: string;
  meaning?: string;
}

export interface WordParts {
  kind: 'formed' | 'surface' | 'blend';
  items: WordPart[];
  /** The older form these parts belong to, when they don't make up today's word. */
  of?: string;
  uncertain?: boolean;
}

/** What one origin note says. A spelling with several origins has one of these for each. */
export interface WordOrigin {
  etymologyText: string;
  lineage: LineageStep[];
  parts?: WordParts;
  /** Today's parts, when `parts` belong to an older form. */
  today?: WordPart[];
  doubt?: boolean;
  mixed?: boolean;
  end?: 'unknown' | 'disputed';
  about?: string;
  /** English word this one was built from, when the note leaves no doubt which. */
  base?: string;
  literal?: [string, string];
  since?: string;
}

export interface OtherOrigin extends WordOrigin {
  pos?: string[];
}

export interface WordDossier extends WordOrigin {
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
  /** Number of separate origins, when there is more than one. */
  origins?: number;
  others?: OtherOrigin[];
  /** Set when this spelling is also a form of another word: "saw" is a past form of see. */
  formOf?: [string, string];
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
  translit?: string;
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
