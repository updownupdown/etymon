import type { Bundle, Root, WordEntry } from "./model";
import { isKnown } from "./scheduler";
import type { CardRecord } from "./storage";

/**
 * Progress rules (brief, "Decisions so far"):
 * - a word is known once its memory holds for three weeks or more AND it has
 *   been answered correctly in a "meaning from parts" question (words with
 *   no parts skip that second test);
 * - a root is complete once `completeAt` of its core family members are known;
 * - only core words (quality tier set by rule) count toward the root table.
 */

export type WordStatus = "not-yet" | "learning" | "known";
export type RootState = "complete" | "most" | "started" | "not-yet";

export function wordStatus(record: CardRecord | undefined, word?: WordEntry): WordStatus {
  if (!record) return "not-yet";
  const needsParts = Boolean(word?.parts?.value.length);
  if (isKnown(record.card) && (!needsParts || record.partsPassed)) return "known";
  return "learning";
}

export interface RootProgress {
  root: Root;
  known: number;
  learning: number;
  /** Core family members, the ones that count. */
  total: number;
  /** Known words needed to complete, never more than `total`. */
  target: number;
  state: RootState;
}

export function rootProgress(
  root: Root,
  words: Map<string, WordEntry>,
  cards: Map<string, CardRecord>,
  /** Words the learner reported: they stop counting for that learner. */
  hidden: Set<string> = new Set(),
): RootProgress {
  let known = 0;
  let learning = 0;
  let total = 0;
  for (const id of root.family) {
    const word = words.get(id);
    if (!word || word.tier !== "core" || hidden.has(id)) continue;
    total++;
    const status = wordStatus(cards.get(id), word);
    if (status === "known") known++;
    else if (status === "learning") learning++;
  }
  const target = Math.min(root.completeAt, total);
  let state: RootState = "not-yet";
  if (target > 0 && known >= target) state = "complete";
  else if (target > 0 && known >= Math.ceil(target / 2)) state = "most";
  else if (known + learning > 0) state = "started";
  return { root, known, learning, total, target, state };
}

export interface Overview {
  roots: RootProgress[];
  rootsComplete: number;
  rootsCounted: number;
  wordsKnown: number;
}

export function overview(
  bundle: Bundle,
  cards: Map<string, CardRecord>,
  hidden: Set<string> = new Set(),
): Overview {
  const words = new Map(bundle.words.map((w) => [w.id, w]));
  const roots = bundle.roots.map((r) => rootProgress(r, words, cards, hidden));
  let wordsKnown = 0;
  for (const [id, record] of cards) {
    const word = words.get(id);
    if (word?.tier === "core" && wordStatus(record, word) === "known") wordsKnown++;
  }
  return {
    roots,
    rootsComplete: roots.filter((r) => r.state === "complete").length,
    rootsCounted: roots.length,
    wordsKnown,
  };
}
