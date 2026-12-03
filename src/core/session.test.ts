import { describe, expect, it } from "vitest";
import type { Bundle, WordEntry } from "./model";
import { buildSession } from "./session";

const src = { source: "etymon" as const };
const word = (id: string, tier: WordEntry["tier"] = "core"): WordEntry => ({
  id,
  tier,
  senses: [{ partOfSpeech: "noun", definition: { value: id, from: src }, examples: [] }],
});
const bundle: Bundle = {
  version: 2,
  generated: "2026-12-03",
  roots: [
    {
      id: "vert",
      forms: ["vert"],
      meaning: "turn",
      origin: "latin",
      kind: "root",
      family: ["convert", "revert", "avert", "vertex"],
      completeAt: 3,
    },
  ],
  words: [word("convert"), word("revert"), word("avert"), word("vertex", "extra"), word("duke")],
};

describe("session", () => {
  it("offers starred words first, then core words from the suggested root", () => {
    const plan = buildSession(bundle, new Map(), { favourites: new Set(["duke"]) });
    expect(plan.newWords).toEqual(["duke", "convert", "revert"]);
  });

  it("never suggests words the learner reported", () => {
    const plan = buildSession(bundle, new Map(), { hidden: new Set(["convert"]) });
    expect(plan.newWords).toEqual(["revert", "avert"]);
  });
});
