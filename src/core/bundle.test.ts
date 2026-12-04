import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  indexBundle,
  unpackIndex,
  unpackWord,
  upgradeBundle,
  validateBundle,
  type PackedIndex,
  type PackedWord,
} from "./bundle";
import type { Bundle } from "./model";

const read = (p: string) => JSON.parse(readFileSync(p, "utf8")) as unknown;
const packed = read("public/data/index.json") as PackedIndex;
const summaries = unpackIndex(packed);
const full = new Map(
  readdirSync("public/data/words").flatMap((f) =>
    (read(`public/data/words/${f}`) as { words: PackedWord[] }).words.map((w) => [
      w.id,
      unpackWord(w),
    ]),
  ),
);
/** The shipped data with every full entry, as the app sees it once all files are loaded. */
const sample: Bundle = { ...summaries, words: summaries.words.map((w) => full.get(w.id)!) };

describe("bundle", () => {
  it("ships split data whose index and word files pass validation", () => {
    expect(packed.version).toBe(3);
    expect(validateBundle(summaries)).toEqual([]);
    expect(full.size).toBe(summaries.words.length);
    expect(validateBundle(sample)).toEqual([]);
  });

  it("loads a full entry from its word file on demand", async () => {
    const index = indexBundle(summaries, async (w) => full.get(w.id));
    const summary = index.words.get("convert")!;
    expect(summary.partial).toBe(true);
    expect(summary.etymology).toBeUndefined();
    const entry = await index.loadWord("convert");
    expect(entry?.etymology?.value.at(-1)?.form).toBe("convert");
    expect(entry?.senses[0]?.definition.from.url).toContain("convert");
    expect(entry?.senses[0]?.definition.from.retrieved).toMatch(/^rev /);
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
