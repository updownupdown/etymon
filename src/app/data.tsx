import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { loadBundle, type BundleIndex } from "../core/bundle";
import { newCard } from "../core/scheduler";
import {
  allCaptures,
  allCards,
  putCapture,
  putCard,
  type CaptureRecord,
  type CardRecord,
} from "../core/storage";

interface Data {
  index: BundleIndex;
  cards: Map<string, CardRecord>;
  captures: CaptureRecord[];
  addWord: (wordId: string, via: CardRecord["via"]) => Promise<void>;
  capture: (record: CaptureRecord) => Promise<void>;
}

const DataContext = createContext<Data | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [index, setIndex] = useState<BundleIndex>();
  const [cards, setCards] = useState(new Map<string, CardRecord>());
  const [captures, setCaptures] = useState<CaptureRecord[]>([]);
  const [error, setError] = useState<string>();

  const refresh = useCallback(async () => {
    setCards(new Map((await allCards()).map((c) => [c.wordId, c])));
    setCaptures(await allCaptures());
  }, []);

  useEffect(() => {
    loadBundle().then(setIndex, (e: Error) => setError(e.message));
    refresh();
  }, [refresh]);

  const addWord = useCallback(
    async (wordId: string, via: CardRecord["via"]) => {
      if (cards.has(wordId)) return;
      await putCard({ wordId, card: newCard(), addedAt: new Date().toISOString(), via });
      await refresh();
    },
    [cards, refresh],
  );

  const capture = useCallback(
    async (record: CaptureRecord) => {
      await putCapture(record);
      if (index?.words.has(record.word)) await addWord(record.word, "capture");
      await refresh();
    },
    [index, addWord, refresh],
  );

  if (error) return <p className="content">{error}</p>;
  if (!index) return <p className="content muted">Loading…</p>;
  return (
    <DataContext.Provider value={{ index, cards, captures, addWord, capture }}>
      {children}
    </DataContext.Provider>
  );
}

export function useData(): Data {
  const data = useContext(DataContext);
  if (!data) throw new Error("useData outside DataProvider");
  return data;
}
