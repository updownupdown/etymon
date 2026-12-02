import type { Sourced } from "./sources";

/**
 * Content model for the generated data bundle. Field names are stable;
 * expect new optional fields as the data pipeline matures.
 */

/** Reviewed content counts toward progress; unreviewed content is labelled in the UI. */
export type Review = "reviewed" | "unreviewed";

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
  review: Review;
}

export interface Sense {
  partOfSpeech: string;
  definition: Sourced<string>;
  examples: Sourced<string>[];
}

export interface WordEntry {
  /** Headword, lower case unless a proper noun. Doubles as the id. */
  id: string;
  ipa?: Sourced<string>;
  parts?: Sourced<WordPart[]>;
  /** Literal reading of the parts, e.g. "speaking around". */
  literal?: string;
  senses: Sense[];
  /** Oldest step first, ending in English. */
  etymology?: Sourced<EtymologyStep[]>;
  related?: string[];
  /** Zipf frequency (0–8), for ordering and difficulty. */
  zipf?: number;
  review: Review;
}

export interface Bundle {
  version: number;
  generated: string;
  /** True for the hand-written development sample, shown with a banner. */
  sample?: boolean;
  roots: Root[];
  words: WordEntry[];
}
