import { describe, expect, it } from "vitest";
import { etymonlineUrl, SOURCES, wiktionaryUrl } from "./sources";

describe("sources", () => {
  it("credits Wiktionary under CC BY-SA 4.0", () => {
    expect(SOURCES.wiktionary.licence).toBe("CC BY-SA 4.0");
  });

  it("builds entry links", () => {
    expect(wiktionaryUrl("ad hoc")).toBe("https://en.wiktionary.org/wiki/ad_hoc#English");
    expect(etymonlineUrl("eloquent")).toBe("https://www.etymonline.com/word/eloquent");
  });
});
