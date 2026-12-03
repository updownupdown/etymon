import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { indexBundle, upgradeBundle, validateBundle } from "./bundle";
import type { Bundle } from "./model";

const sample = JSON.parse(readFileSync("public/data/bundle.json", "utf8")) as Bundle;

describe("bundle", () => {
  it("ships a bundle that passes validation", () => {
    expect(sample.version).toBe(2);
    expect(validateBundle(sample)).toEqual([]);
  });

  it("reads a version 1 bundle as version 2", () => {
    const src = { source: "etymon" as const };
    const v1 = {
      version: 1,
      generated: "2026-12-01",
      roots: [
        {
          id: "loqu",
          forms: ["loqu"],
          meaning: "speak",
          origin: "latin",
          kind: "root",
          family: ["eloquent", "obloquy"],
          completeAt: 1,
          review: "reviewed",
        },
      ],
      words: [
        {
          id: "eloquent",
          review: "reviewed",
          ipa: { value: "/ˈɛləkwənt/", from: src },
          senses: [
            {
              partOfSpeech: "adjective",
              definition: { value: "Fluent.", from: src },
              examples: [],
            },
          ],
        },
        {
          id: "obloquy",
          review: "unreviewed",
          senses: [
            { partOfSpeech: "noun", definition: { value: "Abuse.", from: src }, examples: [] },
          ],
        },
      ],
    };
    const b = upgradeBundle(v1 as never);
    expect(validateBundle(b)).toEqual([]);
    expect(b.words.map((w) => w.tier)).toEqual(["core", "extra"]);
    expect(b.words[0]!.ipa?.value).toEqual([{ value: "/ˈɛləkwənt/" }]);
  });

  it("flags content without a source and broken links", () => {
    const broken = structuredClone(sample);
    const word = broken.words[0]!;
    (word.senses[0]!.definition as { from?: unknown }).from = undefined;
    broken.roots[0]!.family.push("missing-word");
    const errors = validateBundle(broken);
    expect(errors.some((e) => e.includes("missing or unknown source"))).toBe(true);
    expect(errors.some((e) => e.includes("missing-word"))).toBe(true);
  });

  it("indexes which roots a word belongs to", () => {
    const index = indexBundle(sample);
    expect(
      index.rootsOfWord
        .get("psychopath")
        ?.map((r) => r.id)
        .sort(),
    ).toEqual(["path", "psych"]);
  });
});
