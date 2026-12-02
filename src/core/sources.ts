/**
 * Every word, definition, etymology and example shown in the app records
 * where it came from. Wiktionary text is CC BY-SA 4.0 and must be credited.
 */

export type SourceId = "wiktionary" | "wordnet" | "etymon" | "user";

export interface SourceInfo {
  id: SourceId;
  name: string;
  url: string;
  licence: string;
  licenceUrl?: string;
}

export const SOURCES: Record<SourceId, SourceInfo> = {
  wiktionary: {
    id: "wiktionary",
    name: "Wiktionary",
    url: "https://en.wiktionary.org/",
    licence: "CC BY-SA 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  wordnet: {
    id: "wordnet",
    name: "WordNet",
    url: "https://wordnet.princeton.edu/",
    licence: "WordNet License",
    licenceUrl: "https://wordnet.princeton.edu/license-and-commercial-use",
  },
  etymon: {
    id: "etymon",
    name: "Etymon (reviewed by hand)",
    url: "https://github.com/updownupdown/etymon",
    licence: "CC BY-SA 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  user: {
    id: "user",
    name: "Your own capture",
    url: "",
    licence: "Yours",
  },
};

/** Where one piece of content came from. */
export interface Source {
  source: SourceId;
  /** Page the content was taken from, e.g. the Wiktionary entry URL. */
  url?: string;
  /** Revision or dump date, so a value can be traced back. */
  retrieved?: string;
  /** For user captures: the book and page the sentence came from. */
  citation?: string;
}

/** A value plus its source. Content without a source must not be shown. */
export interface Sourced<T> {
  value: T;
  from: Source;
}

export function wiktionaryUrl(word: string): string {
  return `https://en.wiktionary.org/wiki/${encodeURIComponent(word.replace(/ /g, "_"))}#English`;
}

/** Etymonline is copyrighted: link to it, never copy its text. */
export function etymonlineUrl(word: string): string {
  return `https://www.etymonline.com/word/${encodeURIComponent(word)}`;
}
