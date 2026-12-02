import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { indexBundle, validateBundle } from "./bundle";
import type { Bundle } from "./model";

const sample = JSON.parse(readFileSync("public/data/bundle.json", "utf8")) as Bundle;

describe("bundle", () => {
  it("ships a sample bundle that passes validation", () => {
    expect(validateBundle(sample)).toEqual([]);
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
        .get("soliloquy")
        ?.map((r) => r.id)
        .sort(),
    ).toEqual(["loqu", "sol"]);
  });
});
