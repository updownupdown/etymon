import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { Card } from "./scheduler";

/**
 * Local-first storage in IndexedDB. Everything the learner creates lives
 * here and can be exported to a JSON file and imported back.
 */

export interface CardRecord {
  wordId: string;
  card: Card;
  addedAt: string;
  /** How the word joined the collection. */
  via: "explore" | "capture" | "suggested";
  /** Answered a "meaning from parts" question correctly at least once. */
  partsPassed?: boolean;
}

export interface CaptureRecord {
  id: string;
  word: string;
  sentence?: string;
  book?: string;
  page?: string;
  capturedAt: string;
}

interface EtymonDB extends DBSchema {
  cards: { key: string; value: CardRecord };
  captures: { key: string; value: CaptureRecord; indexes: { byWord: string } };
  settings: { key: string; value: unknown };
}

export const DB_NAME = "etymon";
const DB_VERSION = 1;
export const EXPORT_FORMAT = 1;

let dbPromise: Promise<IDBPDatabase<EtymonDB>> | undefined;

export function db(): Promise<IDBPDatabase<EtymonDB>> {
  dbPromise ??= openDB<EtymonDB>(DB_NAME, DB_VERSION, {
    upgrade(database) {
      database.createObjectStore("cards", { keyPath: "wordId" });
      const captures = database.createObjectStore("captures", { keyPath: "id" });
      captures.createIndex("byWord", "word");
      database.createObjectStore("settings");
    },
  });
  return dbPromise;
}

/** For tests: forget the open connection. */
export async function closeDb(): Promise<void> {
  if (dbPromise) (await dbPromise).close();
  dbPromise = undefined;
}

export async function putCard(record: CardRecord): Promise<void> {
  await (await db()).put("cards", record);
}

export async function getCard(wordId: string): Promise<CardRecord | undefined> {
  return (await db()).get("cards", wordId);
}

export async function allCards(): Promise<CardRecord[]> {
  const cards = await (await db()).getAll("cards");
  return cards.map(reviveCard);
}

export async function putCapture(record: CaptureRecord): Promise<void> {
  await (await db()).put("captures", record);
}

export async function allCaptures(): Promise<CaptureRecord[]> {
  return (await db()).getAll("captures");
}

export interface ExportFile {
  app: "etymon";
  format: number;
  exportedAt: string;
  cards: CardRecord[];
  captures: CaptureRecord[];
}

export async function exportData(now: Date = new Date()): Promise<ExportFile> {
  return {
    app: "etymon",
    format: EXPORT_FORMAT,
    exportedAt: now.toISOString(),
    cards: await allCards(),
    captures: await allCaptures(),
  };
}

/** Replaces all learner data with the file's contents. */
export async function importData(file: ExportFile): Promise<void> {
  if (file.app !== "etymon" || file.format !== EXPORT_FORMAT) {
    throw new Error("This file isn't an Etymon export this version can read.");
  }
  const database = await db();
  const tx = database.transaction(["cards", "captures"], "readwrite");
  await tx.objectStore("cards").clear();
  await tx.objectStore("captures").clear();
  for (const c of file.cards) await tx.objectStore("cards").put(reviveCard(c));
  for (const c of file.captures) await tx.objectStore("captures").put(c);
  await tx.done;
}

/** JSON turns dates into strings; turn them back. */
function reviveCard(record: CardRecord): CardRecord {
  const card = record.card as Card & { due: Date | string; last_review?: Date | string };
  return {
    ...record,
    card: {
      ...card,
      due: new Date(card.due),
      last_review: card.last_review ? new Date(card.last_review) : undefined,
    },
  };
}
