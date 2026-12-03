import { afterEach, describe, expect, it } from "vitest";
import { IDBFactory } from "fake-indexeddb";
import { newCard } from "./scheduler";
import {
  allCards,
  allFavourites,
  allReports,
  closeDb,
  DB_NAME,
  exportData,
  getCard,
  getSetting,
  importData,
  putCapture,
  putCard,
  putReport,
  putSetting,
  toggleFavourite,
} from "./storage";

afterEach(async () => {
  await closeDb();
  globalThis.indexedDB = new IDBFactory();
});

describe("storage", () => {
  it("saves and reads back a card with real dates", async () => {
    const card = newCard(new Date("2026-01-01T00:00:00Z"));
    await putCard({ wordId: "eloquent", card, addedAt: "2026-01-01", via: "explore" });
    const got = await getCard("eloquent");
    expect(got?.card.due).toBeInstanceOf(Date);
    expect(got?.card.due.toISOString()).toBe("2026-01-01T00:00:00.000Z");
  });

  it("round-trips an export through JSON and replaces existing data on import", async () => {
    await putCard({ wordId: "obdurate", card: newCard(), addedAt: "2026-01-02", via: "capture" });
    await putCapture({
      id: "c1",
      word: "obdurate",
      sentence: "He was obdurate.",
      capturedAt: "2026-01-02",
    });
    const file = JSON.parse(JSON.stringify(await exportData()));

    await putCard({ wordId: "extra", card: newCard(), addedAt: "2026-01-03", via: "explore" });
    await importData(file);

    const cards = await allCards();
    expect(cards.map((c) => c.wordId)).toEqual(["obdurate"]);
    expect(cards[0]?.card.due).toBeInstanceOf(Date);
  });

  it("rejects files that aren't Etymon exports", async () => {
    await expect(importData({ app: "other" } as never)).rejects.toThrow();
  });
});

describe("storage version 2", () => {
  it("upgrades a version 1 database and keeps its cards", async () => {
    const { openDB } = await import("idb");
    const old = await openDB(DB_NAME, 1, {
      upgrade(d) {
        d.createObjectStore("cards", { keyPath: "wordId" });
        d.createObjectStore("captures", { keyPath: "id" }).createIndex("byWord", "word");
        d.createObjectStore("settings");
      },
    });
    await old.put("cards", { wordId: "eloquent", card: newCard(), addedAt: "x", via: "explore" });
    old.close();

    expect((await allCards()).map((c) => c.wordId)).toEqual(["eloquent"]);
    expect(await toggleFavourite("word", "eloquent")).toBe(true);
    expect((await allFavourites()).map((f) => f.key)).toEqual(["word:eloquent"]);
    expect(await toggleFavourite("word", "eloquent")).toBe(false);
  });

  it("round-trips favourites, reports and settings", async () => {
    await toggleFavourite("root", "loqu");
    await putReport({ wordId: "duke", reason: "wrong-parts", reportedAt: "2026-12-03" });
    await putSetting("accentOrder", ["UK", "US", "CA"]);
    const file = JSON.parse(JSON.stringify(await exportData()));
    await toggleFavourite("word", "extra");
    await importData(file);
    expect((await allFavourites()).map((f) => f.key)).toEqual(["root:loqu"]);
    expect((await allReports()).map((r) => r.wordId)).toEqual(["duke"]);
    expect(await getSetting("accentOrder")).toEqual(["UK", "US", "CA"]);
  });

  it("still imports a format 1 export", async () => {
    await toggleFavourite("word", "gone");
    await importData({
      app: "etymon",
      format: 1,
      exportedAt: "2026-12-01",
      cards: [{ wordId: "verbose", card: newCard(), addedAt: "x", via: "explore" }],
      captures: [],
    });
    expect((await allCards()).map((c) => c.wordId)).toEqual(["verbose"]);
    expect(await allFavourites()).toEqual([]);
  });
});
