import type { Bundle } from "./model";
import { overview, type RootProgress } from "./progress";
import { isDue } from "./scheduler";
import { isWordCard, type CardRecord } from "./storage";

/**
 * Builds today's session: reviews that are due (oldest first), plus a few
 * new words from the suggested root. Words you captured or added while
 * exploring are already cards, so they arrive as reviews.
 */

export interface SessionPlan {
  reviews: string[];
  newWords: string[];
  suggestedRoot?: RootProgress;
}

export interface SessionOptions {
  now?: Date;
  newLimit?: number;
  reviewLimit?: number;
  /** Starred words; new words come from these first. */
  favourites?: Set<string>;
  /** Words the learner reported; never suggested. */
  hidden?: Set<string>;
}

export function suggestRoot(
  bundle: Bundle,
  cards: Map<string, CardRecord>,
  hidden: Set<string> = new Set(),
): RootProgress | undefined {
  const { roots } = overview(bundle, cards, hidden);
  const open = roots.filter((r) => r.state !== "complete" && r.total > 0);
  // Finish what's under way first (closest to complete), then follow bundle order.
  const underway = open
    .filter((r) => r.state !== "not-yet")
    .sort((a, b) => b.known / b.target - a.known / a.target);
  return underway[0] ?? open[0];
}

export function buildSession(
  bundle: Bundle,
  cards: Map<string, CardRecord>,
  {
    now = new Date(),
    newLimit = 3,
    reviewLimit = 40,
    favourites = new Set(),
    hidden = new Set(),
  }: SessionOptions = {},
): SessionPlan {
  const reviews = [...cards.values()]
    .filter((c) => isWordCard(c) && isDue(c.card, now))
    .sort((a, b) => a.card.due.getTime() - b.card.due.getTime())
    .slice(0, reviewLimit)
    .map((c) => c.wordId);

  const suggestedRoot = suggestRoot(bundle, cards, hidden);
  const words = new Map(bundle.words.map((w) => [w.id, w]));
  const fresh = (id: string) => !cards.has(id) && !hidden.has(id) && words.has(id);
  const starred = [...favourites].filter(fresh);
  const fromRoot = (suggestedRoot?.root.family ?? []).filter(
    (id) => fresh(id) && words.get(id)?.tier === "core" && !favourites.has(id),
  );
  const newWords = [...starred, ...fromRoot].slice(0, newLimit);

  return { reviews, newWords, suggestedRoot };
}
