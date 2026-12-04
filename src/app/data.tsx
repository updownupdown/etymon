import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { loadBundle, type BundleIndex } from "../core/bundle";
import type { Accent } from "../core/model";
import { DEFAULT_ACCENT_ORDER } from "../core/pronounce";
import { newCard } from "../core/scheduler";
import {
  allCards,
  allFavourites,
  favouriteKey,
  getSetting,
  putCard,
  putSetting,
  toggleFavourite as storeToggleFavourite,
  type CardRecord,
  type FavouriteRecord,
} from "../core/storage";

interface Data {
  index: BundleIndex;
  cards: Map<string, CardRecord>;
  /** Keys like `word:eloquent` and `root:loqu`. */
  favourites: Map<string, FavouriteRecord>;
  accentOrder: Accent[];
  addWord: (wordId: string, via: CardRecord["via"]) => Promise<void>;
  saveCard: (record: CardRecord) => Promise<void>;
  isFavourite: (kind: FavouriteRecord["kind"], id: string) => boolean;
  toggleFavourite: (kind: FavouriteRecord["kind"], id: string) => Promise<void>;
  setAccentOrder: (order: Accent[]) => Promise<void>;
}

const DataContext = createContext<Data | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [index, setIndex] = useState<BundleIndex>();
  const [cards, setCards] = useState(new Map<string, CardRecord>());
  const [favourites, setFavourites] = useState(new Map<string, FavouriteRecord>());
  const [accentOrder, setOrder] = useState<Accent[]>(DEFAULT_ACCENT_ORDER);
  const [error, setError] = useState<string>();

  const refresh = useCallback(async () => {
    setCards(new Map((await allCards()).map((c) => [c.wordId, c])));
    setFavourites(new Map((await allFavourites()).map((f) => [f.key, f])));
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

  const setAccentOrder = useCallback(async (order: Accent[]) => {
    setOrder(order);
    await putSetting("accentOrder", order);
  }, []);

  if (error) return <p className="content">{error}</p>;
  if (!index) return <p className="content muted">Loading…</p>;
  return (
    <DataContext.Provider
      value={{
        index,
        cards,
        favourites,
        accentOrder,
        addWord,
        saveCard,
        isFavourite: (kind, id) => favourites.has(favouriteKey(kind, id)),
        toggleFavourite,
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
