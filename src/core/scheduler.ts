import {
  createEmptyCard,
  fsrs,
  generatorParameters,
  Rating,
  State,
  type Card,
  type Grade,
} from "ts-fsrs";

/**
 * Spaced-repetition scheduling (FSRS). Each card is one word; practice
 * types share the card, so any correct answer counts as a review.
 */

export type { Card } from "ts-fsrs";
export { Rating, State };

const scheduler = fsrs(generatorParameters({ enable_fuzz: true, request_retention: 0.9 }));

export function newCard(now: Date = new Date()): Card {
  return createEmptyCard(now);
}

export function review(card: Card, grade: Grade, now: Date = new Date()): Card {
  return scheduler.next(card, now, grade).card;
}

export function isDue(card: Card, now: Date = new Date()): boolean {
  return card.due.getTime() <= now.getTime();
}

/** Days between the last two reviews, or 0 for a card never reviewed twice. */
export function lastInterval(card: Card): number {
  return card.scheduled_days;
}

/** Proposed: a word is "known" once its memory holds for three weeks or more. */
export const KNOWN_STABILITY_DAYS = 21;

export function isKnown(card: Card): boolean {
  return card.state === State.Review && card.stability >= KNOWN_STABILITY_DAYS;
}
