import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { loadBundle, type BundleIndex } from "../core/bundle";
import type { Accent } from "../core/model";
import { DEFAULT_ACCENT_ORDER } from "../core/pronounce";
import { newCard } from "../core/scheduler";
import {
  allCaptures,
  allCards,
  allFavourites,
  allReports,
  deleteReport,
  favouriteKey,
  getSetting,
  putCapture,
  putCard,
  putReport,
  putSetting,
  toggleFavourite as storeToggleFavourite,
  type CaptureRecord,
  type CardRecord,
  type FavouriteRecord,
  type ReportRecord,
} from "../core/storage";

interface Data {
  index: BundleIndex;
  cards: Map<string, CardRecord>;
  captures: CaptureRecord[];
  /** Keys like `word:eloquent` and `root:loqu`. */
  favourites: Map<string, FavouriteRecord>;
  reports: Map<string, ReportRecord>;
  accentOrder: Accent[];
  addWord: (wordId: string, via: CardRecord["via"]) => Promise<void>;
  saveCard: (record: CardRecord) => Promise<void>;
  capture: (record: CaptureRecord) => Promise<void>;
  isFavourite: (kind: FavouriteRecord["kind"], id: string) => boolean;
  toggleFavourite: (kind: FavouriteRecord["kind"], id: string) => Promise<void>;
  report: (record: ReportRecord) => Promise<void>;
  unreport: (wordId: string) => Promise<void>;
  setAccentOrder: (order: Accent[]) => Promise<void>;
}

const DataContext = createContext<Data | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [index, setIndex] = useState<BundleIndex>();
  const [cards, setCards] = useState(new Map<string, CardRecord>());
  const [captures, setCaptures] = useState<CaptureRecord[]>([]);
  const [favourites, setFavourites] = useState(new Map<string, FavouriteRecord>());
  const [reports, setReports] = useState(new Map<string, ReportRecord>());
  const [accentOrder, setOrder] = useState<Accent[]>(DEFAULT_ACCENT_ORDER);
  const [error, setError] = useState<string>();

  const refresh = useCallback(async () => {
    setCards(new Map((await allCards()).map((c) => [c.wordId, c])));
    setCaptures(await allCaptures());
    setFavourites(new Map((await allFavourites()).map((f) => [f.key, f])));
    setReports(new Map((await allReports()).map((r) => [r.wordId, r])));
    const order = await getSetting<Accent[]>("accentOrder");
    if (order?.length) setOrder(order);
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

  const saveCard = useCallback(
    async (record: CardRecord) => {
      await putCard(record);
      await refresh();
    },
    [refresh],
  );

  const toggleFavourite = useCallback(
    async (kind: FavouriteRecord["kind"], id: string) => {
      await storeToggleFavourite(kind, id);
      await refresh();
    },
    [refresh],
  );

  const report = useCallback(
    async (record: ReportRecord) => {
      await putReport(record);
      await refresh();
    },
    [refresh],
  );

  const unreport = useCallback(
    async (wordId: string) => {
      await deleteReport(wordId);
      await refresh();
    },
    [refresh],
  );

  const setAccentOrder = useCallback(async (order: Accent[]) => {
    setOrder(order);
    await putSetting("accentOrder", order);
  }, []);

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
    <DataContext.Provider
      value={{
        index,
        cards,
        captures,
        favourites,
        reports,
        accentOrder,
        addWord,
        saveCard,
        capture,
        isFavourite: (kind, id) => favourites.has(favouriteKey(kind, id)),
        toggleFavourite,
        report,
        unreport,
        setAccentOrder,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useData(): Data {
  const data = useContext(DataContext);
  if (!data) throw new Error("useData outside DataProvider");
  return data;
}
