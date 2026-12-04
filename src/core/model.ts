import type { Sourced } from "./sources";

/**
 * Content model for the generated data bundle. Field names are stable;
 * expect new optional fields as the data pipeline matures.
 */

/**
 * Quality tier, computed per word by rule in the pipeline (no hand review):
 * - core: the root is visible in the word, it is among the root's most
 *   frequent members, every part has a gloss and the definition is clean.
 *   Only core words count toward root completion.
 * - extra: a correct family member that fails one of those tests.
 * - hidden: opaque (duke, spite) or flagged; listed only under "also from
 *   this root".
 */
export type Tier = "core" | "extra" | "hidden";

/** Accent labels the pipeline normalises Wiktionary's `a=` values to. */
export type Accent = "CA" | "US" | "UK" | "AU" | "other";

export interface Pronunciation {
  /** Missing when the source didn't say which accent. */
  accent?: Accent;
  /** IPA with its slashes or brackets, e.g. "/ˈɛləkwənt/". */
  value: string;
}

export type Origin = "latin" | "greek" | "old-english" | "other";

export type PartKind = "prefix" | "root" | "suffix" | "other";

export interface WordPart {
  /** Spelling as it appears in this word, e.g. "locut". */
  text: string;
  kind: PartKind;
  /** Short gloss, e.g. "speak". */
  gloss: string;
  /** Root id when this part is a root in the table. */
  rootId?: string;
}

export interface EtymologyStep {
  /** Language name as written by the source, e.g. "Latin". */
  language: string;
  form: string;
  gloss?: string;
  note?: string;
}

export interface Root {
  /** Stable slug, e.g. "loqu". */
  id: string;
  /** All spellings, e.g. ["loqu", "locut"]. */
  forms: string[];
  meaning: string;
  origin: Origin;
  kind: PartKind;
  /** Short note on the spellings or the source word, e.g. "from loquī, past participle locūtus". */
  note?: Sourced<string>;
  /** Word ids in teaching order (most frequent first). */
  family: string[];
  /** How many family members must be known for the root to count as complete. */
  completeAt: number;
  /** Rule score used to pick and order the root table (higher first). */
  score?: number;
}

export interface Sense {
  partOfSpeech: string;
  definition: Sourced<string>;
  examples: Sourced<string>[];
}

export interface WordEntry {
  /** Headword, lower case unless a proper noun. Doubles as the id. */
  id: string;
  /** Every accent the source gives, in source order. */
  ipa?: Sourced<Pronunciation[]>;
  parts?: Sourced<WordPart[]>;
  /** Literal reading of the parts, e.g. "speaking around". */
  literal?: string;
  senses: Sense[];
  /** Oldest step first, ending in English. */
  etymology?: Sourced<EtymologyStep[]>;
  related?: string[];
  /** Zipf frequency (0–8), for ordering and difficulty. */
  zipf?: number;
  tier: Tier;
  /** Split data: the word file that holds the full entry. */
  chunk?: string;
  /** True for an index summary (first definition only, no etymology). */
  partial?: boolean;
  /** Why the word isn't core, e.g. "opaque", "rare", "parts incomplete". */
  tierReason?: string;
}

export interface Bundle {
  version: number;
  generated: string;
  /** True for the hand-written development sample, shown with a banner. */
  sample?: boolean;
  roots: Root[];
  words: WordEntry[];
}
