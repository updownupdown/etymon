import type { SenseItem } from '../types/lexicon';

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

export function buildClozeTargetRegex(targetWord: string): RegExp {
  const escaped = targetWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const stem = escaped.length >= 5 ? escaped.replace(/[ey]$/, '') : escaped;
  return new RegExp(`(\\b(?:${escaped}|${stem}(?:e?s|e?d|ing|ly|er|est|y|ies|ied))\\b)`, 'gi');
}

export function matchesClozeTarget(text: string | undefined, targetWord: string): boolean {
  if (!text || text.trim().length < 16) return false;
  return buildClozeTargetRegex(targetWord).test(text);
}

export function pickBestQuote(
  word: string,
  wiktionaryExample?: string,
  senses?: SenseItem[]
): { text: string; author?: string } | null {
  const curated = LITERARY_QUOTES[word.toLowerCase()];
  if (curated) return curated;
  if (wiktionaryExample && wiktionaryExample.trim().length > 0) {
    return { text: wiktionaryExample.trim() };
  }
  if (senses) {
    for (const s of senses) {
      if (!s.examples) continue;
      for (const ex of s.examples) {
        if (ex && ex.trim().length > 0) {
          return { text: ex.trim() };
        }
      }
    }
  }
  return null;
}

/**
 * Scans curated literary quotes first, then all `senses[*].examples[*]` to find a
 * genuine usage sentence (>= 16 chars) containing `word` or its common inflections.
 */
export function pickBestClozeQuote(
  word: string,
  senses?: SenseItem[]
): { text: string; author?: string } | null {
  const curated = LITERARY_QUOTES[word.toLowerCase()];
  if (curated && matchesClozeTarget(curated.text, word)) {
    return curated;
  }
  if (senses) {
    for (const s of senses) {
      if (!s.examples) continue;
      for (const ex of s.examples) {
        if (ex && matchesClozeTarget(ex, word)) {
          return { text: ex.trim() };
        }
      }
    }
  }
  return null;
}
