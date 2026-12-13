import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Card, FSRS, Grade } from 'ts-fsrs';
import type {
  CustomSet,
  DailyActivity,
  MasteryStatus,
  UserExportPayload,
  UserPreferences,
  UserWordRecord,
} from '../types/user';

export const Rating = {
  Manual: 0 as const,
  Again: 1 as Grade,
  Hard: 2 as Grade,
  Good: 3 as Grade,
  Easy: 4 as Grade,
};

function makeEmptyFsrsCard(now = new Date()): Card {
  return {
    due: now,
    stability: 0,
    difficulty: 0,
    elapsed_days: 0,
    scheduled_days: 0,
    reps: 0,
    lapses: 0,
    state: 0 as Card['state'],
  };
}

let schedulerPromise: Promise<FSRS> | null = null;
function getFsrsScheduler(): Promise<FSRS> {
  if (!schedulerPromise) {
    schedulerPromise = import('ts-fsrs').then(({ fsrs, generatorParameters }) =>
      fsrs(
        generatorParameters({
          enable_fuzz: true,
          maximum_interval: 365,
        })
      )
    );
  }
  return schedulerPromise;
}

interface EtymonDB extends DBSchema {
  words: {
    key: string;
    value: UserWordRecord;
  };
  activity: {
    key: string;
    value: DailyActivity;
  };
  meta: {
    key: string;
    value: unknown;
  };
}

const DB_NAME = 'etymon-user-db';
const DB_VERSION = 1;

export const DEFAULT_PREFS: UserPreferences = {
  theme: 'system',
  ipaAccent: 'us',
  dailyGoal: 12,
  practiceMode: 'mixed',
};

let dbPromise: Promise<IDBPDatabase<EtymonDB>> | null = null;

function getDb(): Promise<IDBPDatabase<EtymonDB>> {
  if (!dbPromise) {
    dbPromise = openDB<EtymonDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('words')) {
          db.createObjectStore('words', { keyPath: 'wordId' });
        }
        if (!db.objectStoreNames.contains('activity')) {
          db.createObjectStore('activity', { keyPath: 'date' });
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta');
        }
      },
    });
  }
  return dbPromise;
}

export function todayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function hydrateCard(card?: Card): Card | undefined {
  if (!card) return undefined;
  return {
    ...card,
    due: card.due instanceof Date ? card.due : new Date(card.due),
    last_review: card.last_review
      ? card.last_review instanceof Date
        ? card.last_review
        : new Date(card.last_review)
      : undefined,
  };
}

export async function loadAllUserState(): Promise<{
  words: Record<string, UserWordRecord>;
  activity: Record<string, DailyActivity>;
  solvedPuzzles: string[];
  recentWords: string[];
  preferences: UserPreferences;
  customSets: CustomSet[];
}> {
  const db = await getDb();
  const [wordRows, actRows, solved, recent, prefs, customSets] = await Promise.all([
    db.getAll('words'),
    db.getAll('activity'),
    db.get('meta', 'solvedPuzzles') as Promise<string[] | undefined>,
    db.get('meta', 'recentWords') as Promise<string[] | undefined>,
    db.get('meta', 'preferences') as Promise<Partial<UserPreferences> | undefined>,
    db.get('meta', 'customSets') as Promise<CustomSet[] | undefined>,
  ]);

  const words: Record<string, UserWordRecord> = Object.create(null);
  for (const r of wordRows) {
    words[r.wordId] = { ...r, fsrsCard: hydrateCard(r.fsrsCard) };
  }
  const activity: Record<string, DailyActivity> = Object.create(null);
  for (const a of actRows) {
    activity[a.date] = a;
  }

  return {
    words,
    activity,
    solvedPuzzles: solved || [],
    recentWords: recent || [],
    preferences: { ...DEFAULT_PREFS, ...(prefs || {}) },
    customSets: Array.isArray(customSets) ? customSets : [],
  };
}

export async function saveWordRecord(record: UserWordRecord): Promise<void> {
  const db = await getDb();
  await db.put('words', record);
}

export async function deleteWordRecord(wordId: string): Promise<void> {
  const db = await getDb();
  await db.delete('words', wordId);
}

export async function recordActivityDelta(delta: {
  reviews?: number;
  wordsDiscovered?: number;
  puzzlesSolved?: number;
}): Promise<DailyActivity> {
  const db = await getDb();
  const key = todayKey();
  const existing = (await db.get('activity', key)) || {
    date: key,
    reviews: 0,
    wordsDiscovered: 0,
    puzzlesSolved: 0,
  };
  const updated: DailyActivity = {
    date: key,
    reviews: existing.reviews + (delta.reviews || 0),
    wordsDiscovered: existing.wordsDiscovered + (delta.wordsDiscovered || 0),
    puzzlesSolved: existing.puzzlesSolved + (delta.puzzlesSolved || 0),
  };
  await db.put('activity', updated);
  return updated;
}

export async function saveMeta<T>(key: string, value: T): Promise<void> {
  const db = await getDb();
  await db.put('meta', value, key);
}

export function createLearningRecord(wordId: string, existing?: UserWordRecord): UserWordRecord {
  const now = new Date();
  return {
    wordId,
    status: 'learning',
    fsrsCard: existing?.fsrsCard ? hydrateCard(existing.fsrsCard) : makeEmptyFsrsCard(now),
    note: existing?.note,
    addedAt: existing?.addedAt || Date.now(),
    lastReviewedAt: existing?.lastReviewedAt,
    reviewCount: existing?.reviewCount || 0,
    lapses: existing?.lapses || 0,
  };
}

export function setWordMasteryRecord(
  wordId: string,
  status: MasteryStatus,
  existing?: UserWordRecord
): UserWordRecord {
  const now = new Date();
  if (status === 'learning') {
    return createLearningRecord(wordId, existing);
  }
  return {
    wordId,
    status,
    fsrsCard: existing?.fsrsCard ? hydrateCard(existing.fsrsCard) : makeEmptyFsrsCard(now),
    note: existing?.note,
    addedAt: existing?.addedAt || Date.now(),
    lastReviewedAt: existing?.lastReviewedAt,
    reviewCount: existing?.reviewCount || 0,
    lapses: existing?.lapses || 0,
  };
}

export function setWordKnowledgeLevel(
  wordId: string,
  level: 1 | 2 | 3,
  existing?: UserWordRecord
): UserWordRecord {
  const now = new Date();
  const baseCard: Card =
    (existing?.fsrsCard ? hydrateCard(existing.fsrsCard) : undefined) ?? makeEmptyFsrsCard(now);
  if (level === 3) {
    return {
      wordId,
      status: 'mastered',
      fsrsCard: { ...baseCard, stability: Math.max(baseCard.stability || 0, 14) },
      addedAt: existing?.addedAt || Date.now(),
      lastReviewedAt: existing?.lastReviewedAt || Date.now(),
      reviewCount: Math.max(existing?.reviewCount || 0, 3),
      lapses: existing?.lapses || 0,
    };
  }
  if (level === 2) {
    return {
      wordId,
      status: 'learning',
      fsrsCard: { ...baseCard, stability: Math.max(baseCard.stability || 0, 4) },
      addedAt: existing?.addedAt || Date.now(),
      lastReviewedAt: existing?.lastReviewedAt || Date.now(),
      reviewCount: Math.max(existing?.reviewCount || 0, 2),
      lapses: existing?.lapses || 0,
    };
  }
  // level === 1 (Early Learning)
  return {
    wordId,
    status: 'learning',
    fsrsCard: { ...baseCard, stability: Math.min(baseCard.stability || 1, 1.5), due: now },
    addedAt: existing?.addedAt || Date.now(),
    lastReviewedAt: existing?.lastReviewedAt,
    reviewCount: Math.min(existing?.reviewCount || 0, 1),
    lapses: existing?.lapses || 0,
  };
}

export async function getSchedulingPreviews(
  record: UserWordRecord,
  now = new Date()
): Promise<Record<Grade, { card: Card; label: string }>> {
  const scheduler = await getFsrsScheduler();
  const baseCard: Card = (record.fsrsCard ? hydrateCard(record.fsrsCard) : undefined) ?? makeEmptyFsrsCard(now);
  const outcomes = scheduler.repeat(baseCard, now);

  const grades: Grade[] = [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy];
  const result = {} as Record<Grade, { card: Card; label: string }>;
  for (const g of grades) {
    const nextCard = outcomes[g].card;
    result[g] = {
      card: nextCard,
      label: formatInterval(nextCard.due.getTime() - now.getTime()),
    };
  }
  return result;
}

export async function applyFsrsReview(
  record: UserWordRecord,
  grade: Grade,
  now = new Date()
): Promise<UserWordRecord> {
  const scheduler = await getFsrsScheduler();
  const baseCard: Card = (record.fsrsCard ? hydrateCard(record.fsrsCard) : undefined) ?? makeEmptyFsrsCard(now);
  const outcomes = scheduler.repeat(baseCard, now);
  const nextCard = outcomes[grade].card;

  const nextReviewCount = record.reviewCount + 1;
  const nextLapses = grade === Rating.Again ? record.lapses + 1 : record.lapses;
  const intervalDays = (nextCard.due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
  const nextStatus: MasteryStatus =
    grade === Rating.Again
      ? 'learning'
      : intervalDays >= 10 || (nextReviewCount >= 3 && grade >= Rating.Good)
        ? 'mastered'
        : 'learning';

  return {
    ...record,
    status: nextStatus,
    fsrsCard: nextCard,
    lastReviewedAt: now.getTime(),
    reviewCount: nextReviewCount,
    lapses: nextLapses,
  };
}

export function isRecordDue(record: UserWordRecord, now = Date.now()): boolean {
  if (record.status === 'undiscovered') return false;
  if (!record.fsrsCard) return record.status === 'learning';
  const dueMs = record.fsrsCard.due instanceof Date
    ? record.fsrsCard.due.getTime()
    : new Date(record.fsrsCard.due).getTime();
  return dueMs <= now;
}

export function formatInterval(ms: number): string {
  const mins = Math.max(1, Math.round(ms / 60000));
  if (mins < 60) return `${mins}m`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.round(hrs / 24);
  if (days < 14) return `${days}d`;
  if (days < 60) return `${Math.round(days / 7)}w`;
  return `${Math.round(days / 30)}mo`;
}

export function computeStreak(activity: Record<string, DailyActivity>): number {
  let streak = 0;
  const d = new Date();
  for (let i = 0; i < 365; i++) {
    const k = todayKey(d);
    const a = activity[k];
    const active = a && (a.reviews > 0 || a.wordsDiscovered > 0 || a.puzzlesSolved > 0);
    if (active) {
      streak += 1;
    } else if (i > 0) {
      break;
    }
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

export async function exportUserBackup(): Promise<UserExportPayload> {
  const state = await loadAllUserState();
  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    words: Object.values(state.words),
    activity: Object.values(state.activity),
    solvedPuzzles: state.solvedPuzzles,
    recentWords: state.recentWords,
    preferences: state.preferences,
    customSets: state.customSets,
  };
}

export async function importUserBackup(payload: UserExportPayload): Promise<void> {
  if (!payload || payload.schemaVersion !== 1 || !Array.isArray(payload.words)) {
    throw new Error('Invalid Etymon backup file.');
  }
  const db = await getDb();
  const tx = db.transaction(['words', 'activity', 'meta'], 'readwrite');
  for (const w of payload.words) {
    if (w.wordId) {
      await tx.objectStore('words').put({ ...w, fsrsCard: hydrateCard(w.fsrsCard) });
    }
  }
  for (const a of payload.activity || []) {
    if (a.date) await tx.objectStore('activity').put(a);
  }
  if (Array.isArray(payload.solvedPuzzles)) {
    await tx.objectStore('meta').put(payload.solvedPuzzles, 'solvedPuzzles');
  }
  if (Array.isArray(payload.recentWords)) {
    await tx.objectStore('meta').put(payload.recentWords, 'recentWords');
  }
  if (payload.preferences) {
    await tx.objectStore('meta').put({ ...DEFAULT_PREFS, ...payload.preferences }, 'preferences');
  }
  if (Array.isArray(payload.customSets)) {
    await tx.objectStore('meta').put(payload.customSets, 'customSets');
  }
  await tx.done;
}

export type { Grade };
