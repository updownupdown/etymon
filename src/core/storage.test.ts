import { afterEach, describe, expect, it } from "vitest";
import { IDBFactory } from "fake-indexeddb";
import { newCard } from "./scheduler";
import { allCards, closeDb, exportData, getCard, importData, putCapture, putCard } from "./storage";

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
