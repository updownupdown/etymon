export interface CuratedQuote {
  text: string;
  author: string;
}

/**
 * Runtime-hydrated map of 440+ strictly verified verbatim primary-source quotations
 * loaded from `public/data/quotes.json`. Words outside this set fall back cleanly
 * to Wiktionary's genuine usage examples.
 */
let LITERARY_QUOTES: Record<string, CuratedQuote> = Object.create(null);

export function hydrateLiteraryQuotes(quotes: Record<string, CuratedQuote>): void {
  if (!quotes || typeof quotes !== 'object') return;
  LITERARY_QUOTES = Object.assign(Object.create(null) as Record<string, CuratedQuote>, quotes);
}

export function pickBestQuote(
  word: string,
  wiktionaryExample?: string
): { text: string; author?: string } | null {
  const curated = LITERARY_QUOTES[word.toLowerCase()];
  if (curated) return curated;
  if (wiktionaryExample && wiktionaryExample.trim().length > 0) {
    return { text: wiktionaryExample.trim() };
  }
  return null;
}
