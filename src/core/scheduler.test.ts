import { describe, expect, it } from "vitest";
import { isDue, isKnown, newCard, Rating, review, State } from "./scheduler";

const day = 24 * 60 * 60 * 1000;

describe("scheduler", () => {
  it("makes a new card due now and not yet known", () => {
    const now = new Date("2026-01-01T09:00:00Z");
    const card = newCard(now);
    expect(isDue(card, now)).toBe(true);
    expect(isKnown(card)).toBe(false);
  });

  it("pushes the next review later after a correct answer", () => {
    const now = new Date("2026-01-01T09:00:00Z");
    const card = review(newCard(now), Rating.Good, now);
    expect(card.due.getTime()).toBeGreaterThan(now.getTime());
    expect(isDue(card, now)).toBe(false);
  });

  it("counts a word as known after a run of spaced correct answers", () => {
    let now = new Date("2026-01-01T09:00:00Z");
    let card = newCard(now);
    for (let i = 0; i < 8 && !isKnown(card); i++) {
      card = review(card, Rating.Good, now);
      now = new Date(card.due.getTime() + day / 2);
    }
    expect(card.state).toBe(State.Review);
    expect(isKnown(card)).toBe(true);
  });

  it("brings a forgotten card back soon", () => {
    let now = new Date("2026-01-01T09:00:00Z");
    let card = review(newCard(now), Rating.Good, now);
    now = card.due;
    card = review(card, Rating.Again, now);
    expect(card.due.getTime() - now.getTime()).toBeLessThan(day);
  });
});
