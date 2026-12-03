import { describe, expect, it } from "vitest";
import type { WordEntry } from "./model";
import { examplesBySound, orderPronunciations, soundsIn, tokenize } from "./pronounce";

describe("pronunciation", () => {
  it("orders accents Canadian, US, UK by default and keeps unlabelled last", () => {
    const list = [
      { accent: "UK" as const, value: "/a/" },
      { value: "/x/" },
      { accent: "US" as const, value: "/b/" },
      { accent: "AU" as const, value: "/c/" },
    ];
    expect(orderPronunciations(list, ["CA", "US", "UK"]).map((p) => p.value)).toEqual([
      "/b/",
      "/a/",
      "/c/",
      "/x/",
    ]);
    expect(orderPronunciations(list, ["UK", "US", "CA"])[0]!.value).toBe("/a/");
  });

  it("splits IPA into sounds, matching the longest symbol", () => {
    const t = tokenize("/ˈɛləkwənt/");
    expect(t.filter((x) => x.sound).map((x) => x.sound!.symbol)).toEqual([
      "ɛ",
      "l",
      "ə",
      "k",
      "w",
      "ə",
      "n",
      "t",
    ]);
    expect([...soundsIn("/kənˈvɜːt/")]).toEqual(["k", "ə", "n", "v", "ɜː", "t"]);
    expect(soundsIn("/tʃɝtʃ/").has("tʃ")).toBe(true);
    expect(soundsIn("/ɡoʊ/")).toEqual(new Set(["ɡ", "oʊ"]));
  });

  it("picks example words, core and frequent first", () => {
    const src = { source: "etymon" as const };
    const w = (id: string, ipa: string, zipf: number, tier: WordEntry["tier"]): WordEntry => ({
      id,
      ipa: { value: [{ value: ipa }], from: src },
      zipf,
      tier,
      senses: [],
    });
    const ex = examplesBySound([
      w("thin", "/θɪn/", 4, "extra"),
      w("think", "/θɪŋk/", 5, "core"),
      w("duke", "/djuːk/", 4, "hidden"),
    ]);
    expect(ex.get("θ")!.map((e) => e.word.id)).toEqual(["think", "thin"]);
    expect(ex.has("uː")).toBe(false);
  });
});
