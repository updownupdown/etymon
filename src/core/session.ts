import type { Bundle } from "./model";
import { overview, type RootProgress } from "./progress";
import { isDue } from "./scheduler";
import type { CardRecord } from "./storage";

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
}

export function suggestRoot(
  bundle: Bundle,
  cards: Map<string, CardRecord>,
): RootProgress | undefined {
  const { roots } = overview(bundle, cards);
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
  { now = new Date(), newLimit = 3, reviewLimit = 40 }: SessionOptions = {},
): SessionPlan {
  const reviews = [...cards.values()]
    .filter((c) => isDue(c.card, now))
    .sort((a, b) => a.card.due.getTime() - b.card.due.getTime())
    .slice(0, reviewLimit)
    .map((c) => c.wordId);

  const suggestedRoot = suggestRoot(bundle, cards);
  const words = new Map(bundle.words.map((w) => [w.id, w]));
  const newWords = (suggestedRoot?.root.family ?? [])
    .filter((id) => !cards.has(id) && words.get(id)?.review === "reviewed")
    .slice(0, newLimit);

  return { reviews, newWords, suggestedRoot };
}
