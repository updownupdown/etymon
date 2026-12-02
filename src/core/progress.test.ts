import { describe, expect, it } from "vitest";
import type { Bundle, Root, WordEntry } from "./model";
import { overview, rootProgress, wordStatus } from "./progress";
import { newCard, Rating, review, type Card } from "./scheduler";
import { buildSession } from "./session";
import type { CardRecord } from "./storage";

const day = 86_400_000;
const src = { source: "etymon" as const };

function entry(id: string, review: WordEntry["review"] = "reviewed"): WordEntry {
  return {
    id,
    senses: [{ partOfSpeech: "noun", definition: { value: id, from: src }, examples: [] }],
    parts: { value: [{ text: id, kind: "root", gloss: id }], from: src },
    review,
  };
}

function knownCard(): Card {
  let now = new Date("2026-01-01T00:00:00Z");
  let card = newCard(now);
  for (let i = 0; i < 10; i++) {
    card = review(card, Rating.Good, now);
    now = new Date(card.due.getTime() + day);
  }
  return card;
}

function rec(wordId: string, card: Card, partsPassed = true): CardRecord {
  return { wordId, card, addedAt: "2026-01-01", via: "explore", partsPassed };
}

const root: Root = {
  id: "r",
  forms: ["r"],
  meaning: "m",
  origin: "latin",
  kind: "root",
  family: ["a", "b", "c", "d"],
  completeAt: 2,
  review: "reviewed",
};
const words = new Map(["a", "b", "c", "d"].map((id) => [id, entry(id)]));

describe("progress", () => {
  it("needs both a long interval and a parts answer to count as known", () => {
    const card = knownCard();
    expect(wordStatus(undefined)).toBe("not-yet");
    expect(wordStatus(rec("a", newCard()), words.get("a"))).toBe("learning");
    expect(wordStatus(rec("a", card, false), words.get("a"))).toBe("learning");
    expect(wordStatus(rec("a", card, true), words.get("a"))).toBe("known");
  });

  it("moves a root from not yet to started, most and complete", () => {
    const cards = new Map<string, CardRecord>();
    expect(rootProgress(root, words, cards).state).toBe("not-yet");
    cards.set("a", rec("a", newCard()));
    expect(rootProgress(root, words, cards).state).toBe("started");
    cards.set("a", rec("a", knownCard()));
    expect(rootProgress(root, words, cards).state).toBe("most");
    cards.set("b", rec("b", knownCard()));
    expect(rootProgress(root, words, cards)).toMatchObject({
      state: "complete",
      known: 2,
      target: 2,
    });
  });

  it("never counts unreviewed words", () => {
    const mixed = new Map(words);
    mixed.set("a", entry("a", "unreviewed"));
    const cards = new Map([["a", rec("a", knownCard())]]);
    expect(rootProgress(root, mixed, cards)).toMatchObject({ known: 0, total: 3 });
  });
});

describe("session", () => {
  const bundle: Bundle = {
    version: 1,
    generated: "test",
    roots: [root, { ...root, id: "s", family: ["d"], completeAt: 1 }],
    words: [...words.values()],
  };

  it("suggests the first root and offers its unlearned words", () => {
    const plan = buildSession(bundle, new Map(), { newLimit: 3 });
    expect(plan.suggestedRoot?.root.id).toBe("r");
    expect(plan.newWords).toEqual(["a", "b", "c"]);
    expect(plan.reviews).toEqual([]);
  });

  it("puts due cards in reviews, oldest first, and skips words already added", () => {
    const now = new Date("2026-03-01T00:00:00Z");
    const older = newCard(new Date("2026-01-01T00:00:00Z"));
    const newer = newCard(new Date("2026-02-01T00:00:00Z"));
    const cards = new Map([
      ["b", rec("b", newer)],
      ["a", rec("a", older)],
    ]);
    const plan = buildSession(bundle, cards, { now });
    expect(plan.reviews).toEqual(["a", "b"]);
    expect(plan.newWords).toEqual(["c", "d"]);
  });

  it("summarises totals", () => {
    const cards = new Map([["a", rec("a", knownCard())]]);
    expect(overview(bundle, cards)).toMatchObject({
      wordsKnown: 1,
      rootsCounted: 2,
      rootsComplete: 0,
    });
  });
});
