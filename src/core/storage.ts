import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { Card } from "./scheduler";

/**
 * Local-first storage in IndexedDB. Everything the learner creates lives
 * here and can be exported to a JSON file and imported back.
 */

export interface CardRecord {
  /** A word id, or `ipa:<symbol>` for a sound practised on the Sounds screen. */
  wordId: string;
  card: Card;
  addedAt: string;
  /** How the word joined the collection. */
  via: "explore" | "capture" | "suggested" | "sounds";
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

/** Sound practice cards share the cards store under this prefix. */
export const SOUND_CARD_PREFIX = "ipa:";
export const isWordCard = (c: CardRecord) => !c.wordId.startsWith(SOUND_CARD_PREFIX);

export interface FavouriteRecord {
  /** `word:<id>` or `root:<id>`. */
  key: string;
  kind: "word" | "root";
  id: string;
  addedAt: string;
}

export const favouriteKey = (kind: FavouriteRecord["kind"], id: string) => `${kind}:${id}`;

export type ReportReason = "wrong-family" | "wrong-parts" | "bad-definition" | "other";

/** "Report a problem": hides the word for this learner and travels with exports. */
export interface ReportRecord {
  wordId: string;
  reason: ReportReason;
  note?: string;
  reportedAt: string;
}

interface EtymonDB extends DBSchema {
  cards: { key: string; value: CardRecord };
  captures: { key: string; value: CaptureRecord; indexes: { byWord: string } };
  settings: { key: string; value: unknown };
  favourites: { key: string; value: FavouriteRecord };
  reports: { key: string; value: ReportRecord };
}

export const DB_NAME = "etymon";
/** v1: cards, captures, settings. v2: favourites, reports. */
export const DB_VERSION = 2;
/** Format 1 files (no favourites or reports) still import. */
export const EXPORT_FORMAT = 2;

let dbPromise: Promise<IDBPDatabase<EtymonDB>> | undefined;

export function db(): Promise<IDBPDatabase<EtymonDB>> {
  dbPromise ??= openDB<EtymonDB>(DB_NAME, DB_VERSION, {
    upgrade(database, oldVersion) {
      if (oldVersion < 1) {
        database.createObjectStore("cards", { keyPath: "wordId" });
        const captures = database.createObjectStore("captures", { keyPath: "id" });
        captures.createIndex("byWord", "word");
        database.createObjectStore("settings");
      }
      if (oldVersion < 2) {
        database.createObjectStore("favourites", { keyPath: "key" });
        database.createObjectStore("reports", { keyPath: "wordId" });
      }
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

export async function allFavourites(): Promise<FavouriteRecord[]> {
  return (await db()).getAll("favourites");
}

/** Stars or unstars; returns the new state. */
export async function toggleFavourite(
  kind: FavouriteRecord["kind"],
  id: string,
  now: Date = new Date(),
): Promise<boolean> {
  const database = await db();
  const key = favouriteKey(kind, id);
  if (await database.get("favourites", key)) {
    await database.delete("favourites", key);
    return false;
  }
  await database.put("favourites", { key, kind, id, addedAt: now.toISOString() });
  return true;
}

export async function allReports(): Promise<ReportRecord[]> {
  return (await db()).getAll("reports");
}

export async function putReport(record: ReportRecord): Promise<void> {
  await (await db()).put("reports", record);
}

export async function deleteReport(wordId: string): Promise<void> {
  await (await db()).delete("reports", wordId);
}

export async function getSetting<T>(key: string): Promise<T | undefined> {
  return (await (await db()).get("settings", key)) as T | undefined;
}

export async function putSetting(key: string, value: unknown): Promise<void> {
  await (await db()).put("settings", value, key);
}

export interface ExportFile {
  app: "etymon";
  format: number;
  exportedAt: string;
  cards: CardRecord[];
  captures: CaptureRecord[];
  /** Format 2 on. */
  favourites?: FavouriteRecord[];
  reports?: ReportRecord[];
  settings?: Record<string, unknown>;
}

export async function exportData(now: Date = new Date()): Promise<ExportFile> {
  return {
    app: "etymon",
    format: EXPORT_FORMAT,
    exportedAt: now.toISOString(),
    cards: await allCards(),
    captures: await allCaptures(),
    favourites: await allFavourites(),
    reports: await allReports(),
    settings: await allSettings(),
  };
}

async function allSettings(): Promise<Record<string, unknown>> {
  const database = await db();
  const keys = await database.getAllKeys("settings");
  const out: Record<string, unknown> = {};
  for (const k of keys) out[String(k)] = await database.get("settings", k);
  return out;
}

/** Replaces all learner data with the file's contents. */
export async function importData(file: ExportFile): Promise<void> {
  if (file?.app !== "etymon" || !(file.format >= 1 && file.format <= EXPORT_FORMAT)) {
    throw new Error("This file isn't an Etymon export this version can read.");
  }
  const database = await db();
  const stores = ["cards", "captures", "favourites", "reports", "settings"] as const;
  const tx = database.transaction(stores, "readwrite");
  for (const name of stores) await tx.objectStore(name).clear();
  for (const c of file.cards) await tx.objectStore("cards").put(reviveCard(c));
  for (const c of file.captures) await tx.objectStore("captures").put(c);
  for (const f of file.favourites ?? []) await tx.objectStore("favourites").put(f);
  for (const r of file.reports ?? []) await tx.objectStore("reports").put(r);
  for (const [k, v] of Object.entries(file.settings ?? {}))
    await tx.objectStore("settings").put(v, k);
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
