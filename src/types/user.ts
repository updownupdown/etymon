import type { Card } from 'ts-fsrs';

export type MasteryStatus = 'undiscovered' | 'learning' | 'mastered';

export type PracticeMode = 'mixed' | 'meaning' | 'root' | 'cloze' | 'ipa' | 'doublet' | 'literal';

export interface CustomSet {
  id: string;
  title: string;
  wordIds: string[];
  createdAt: number;
}

export interface UserWordRecord {
  wordId: string;
  status: MasteryStatus;
  fsrsCard?: Card;
  note?: string;
  addedAt: number;
  lastReviewedAt?: number;
  reviewCount: number;
  lapses: number;
}

export interface DailyActivity {
  date: string; // YYYY-MM-DD
  reviews: number;
  wordsDiscovered: number;
  puzzlesSolved: number;
}

export interface UserPreferences {
  theme: 'light' | 'dark' | 'system';
  ipaAccent: 'us' | 'uk';
  practiceMode: PracticeMode;
}

export interface UserExportPayload {
  schemaVersion: 1;
  exportedAt: string;
  words: UserWordRecord[];
  activity: DailyActivity[];
  solvedPuzzles: string[];
  recentWords: string[];
  preferences: UserPreferences;
  customSets?: CustomSet[];
}
