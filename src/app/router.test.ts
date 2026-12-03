import { describe, expect, it } from "vitest";
import { href, parseRoute } from "./router";

describe("router", () => {
  it.each([
    ["", { name: "today" }],
    ["#/roots", { name: "roots" }],
    ["#/settings", { name: "settings" }],
    ["#/about", { name: "settings" }],
    ["#/root/loqu", { name: "root", id: "loqu" }],
    ["#/word/circumlocution", { name: "word", id: "circumlocution" }],
    ["#/sounds", { name: "sounds" }],
    ["#/sounds/eloquent", { name: "sounds", word: "eloquent" }],
    ["#/nowhere", { name: "today" }],
  ])("parses %s", (hash, route) => {
    expect(parseRoute(hash)).toEqual(route);
  });

  it("round-trips words with spaces and accents", () => {
    const route = { name: "word", id: "café au lait" } as const;
    expect(parseRoute(href(route))).toEqual(route);
  });
});
