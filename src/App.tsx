import React, { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Gamepad2,
  GitBranch,
  GraduationCap,
  Layers,
  Search,
  Settings,
} from 'lucide-react';
import type { CuratedTrack, RootEntry } from './types/lexicon';
import type {
  CustomSet,
  PracticeMode,
  UserPreferences,
  UserWordRecord,
} from './types/user';
import {
  getDailyWordId,
  loadBootCore,
  loadLexiconCore,
  pickRandomFascinatingWord,
  retireOldCopies,
  type LexiconCore,
} from './lib/lexiconStore';
import {
  applyFsrsReview,
  createLearningRecord,
  DEFAULT_PREFS,
  deleteWordRecord,
  loadAllUserState,
  recordActivityDelta,
  saveMeta,
  saveWordRecord,
  setWordKnowledgeLevel,
  type Grade,
} from './lib/userDb';
import { AppModal } from './components/AppModal';
import { HeaderBreadcrumb, type BreadcrumbCrumb, type PageHistoryItem } from './components/HeaderBreadcrumb';
import { TodayView } from './components/TodayView';
import { sanitizeHistoricalForm } from './components/LinguisticPrimitives';
import type { KnowledgeLevel } from './components/KnowledgeBadge';
import { GAMES_CATALOG, type GameId } from './lib/gamesCatalog';
import { ownAddress, readAddress } from './lib/everydayForms';

// Code-split secondary heavy views so initial bundle loads cleanly on cellular
const WordDossierView = lazy(() =>
  import('./components/WordDossierView').then((m) => ({ default: m.WordDossierView }))
);
const SearchModal = lazy(() =>
  import('./components/SearchModal').then((m) => ({ default: m.SearchModal }))
);
const RootsBrowserView = lazy(() =>
  import('./components/RootsBrowserView').then((m) => ({ default: m.RootsBrowserView }))
);
const IpaLabView = lazy(() =>
  import('./components/IpaLabView').then((m) => ({ default: m.IpaLabView }))
);
const PracticeView = lazy(() =>
  import('./components/PracticeView').then((m) => ({ default: m.PracticeView }))
);
const SetsView = lazy(() =>
  import('./components/SetsView').then((m) => ({ default: m.SetsView }))
);
const SettingsView = lazy(() =>
  import('./components/SettingsView').then((m) => ({ default: m.SettingsView }))
);
const CollectionDetailView = lazy(() =>
  import('./components/CollectionDetailView').then((m) => ({ default: m.CollectionDetailView }))
);
const GamesView = lazy(() =>
  import('./components/GamesView').then((m) => ({ default: m.GamesView }))
);

type TabId = 'home' | 'word' | 'roots' | 'ipa' | 'practice' | 'sets' | 'collection' | 'games';
type ActiveModal = 'search' | 'settings' | null;
type WordParent = 'home' | 'roots' | 'root' | 'sets' | 'collection' | 'practice' | 'ipa' | 'games';
type PracticeParent = 'home' | 'collection' | 'root';

interface StoredHistoryEntry {
  id: string;
  label: string;
  section: PageHistoryItem['section'];
  hash: string;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const BASE = import.meta.env.BASE_URL.endsWith('/')
  ? import.meta.env.BASE_URL
  : `${import.meta.env.BASE_URL}/`;

function pushHash(hash: string): void {
  const normalized = hash ? (hash.startsWith('#') ? hash : `#${hash}`) : '#';
  if (window.location.hash !== normalized) {
    window.history.pushState(null, '', normalized);
  }
}

function safeDecode(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}

function customSetToTrack(s: CustomSet): CuratedTrack {
  return {
    id: `custom:${s.id}`,
    title: s.title,
    subtitle:
      s.id === 'saved'
        ? 'Words you bookmarked while exploring.'
        : 'Your personal custom study set.',
    tag: 'My Sets',
    wordIds: s.wordIds,
  };
}

const VALID_GAME_IDS = new Set<string>(GAMES_CATALOG.map((g) => g.id));

import { LoadingSpinner } from './components/LoadingSpinner';
import { EtymonLogoMark } from './components/EtymonLogoMark';

const ViewFallback: React.FC = () => (
  <LoadingSpinner minHeight="42vh" label="Loading view" />
);

export function App() {
  const [core, setCore] = useState<LexiconCore | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [tab, setTab] = useState<TabId>('home');
  const [activeWordId, setActiveWordId] = useState<string>('perspicacious');
  const [selectedRootId, setSelectedRootId] = useState<string | null>(null);
  const [selectedCollectionId, setSelectedCollectionId] = useState<string | null>(null);
  const [activeGameId, setActiveGameId] = useState<GameId | null>(null);
  const [practiceTrack, setPracticeTrack] = useState<CuratedTrack | null>(null);
  const [ipaFocusSymbol, setIpaFocusSymbol] = useState<string | null>(null);

  const [wordParent, setWordParent] = useState<WordParent>('home');
  const [practiceParent, setPracticeParent] = useState<PracticeParent>('home');
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [pageHistory, setPageHistory] = useState<StoredHistoryEntry[]>([]);

  const [userWords, setUserWords] = useState<Record<string, UserWordRecord>>({});
  const [recentWords, setRecentWords] = useState<string[]>([]);
  const [customSets, setCustomSets] = useState<CustomSet[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFS);

  const [toast, setToast] = useState<string | null>(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  const hydrateUser = useCallback(async () => {
    const state = await loadAllUserState();
    setUserWords(state.words);
    setRecentWords(state.recentWords);
    setCustomSets(state.customSets);
    setPreferences(state.preferences);
    return state;
  }, []);

  const recordPush = useCallback((hash: string) => {
    pushHash(hash);
  }, []);

  // Sync React view state from window.location.hash (enables seamless Browser & PWA Back/Forward)
  const applyLocationHash = useCallback(
    (c: LexiconCore, setsSnapshot?: CustomSet[]) => {
      const hash = window.location.hash.replace(/^#/, '');
      const sets = setsSnapshot ?? customSets;

      if (hash.startsWith('word/')) {
        // The word page finds other forms ("cajoled") itself, and says so when a word has no page.
        const wid = safeDecode(hash.slice(5)).trim().toLowerCase();
        if (wid) {
          setActiveWordId(wid);
          setTab('word');
          return;
        }
      } else if (hash.startsWith('root/')) {
        const rid = decodeURIComponent(hash.slice(5));
        if (c.rootMap.has(rid) || !c.isFullLoaded) {
          setSelectedRootId(rid);
        } else {
          setSelectedRootId(null); // no family with this address any more: show them all
        }
        setTab('roots');
        return;
      } else if (hash.startsWith('collection/')) {
        const cid = decodeURIComponent(hash.slice(11));
        const hasCurated = c.collections.tracks.some((t) => t.id === cid);
        const hasCustom = cid.startsWith('custom:') && sets.some((s) => `custom:${s.id}` === cid);
        if (hasCurated || hasCustom || cid.startsWith('custom:')) {
          setSelectedCollectionId(cid);
          setTab('collection');
          return;
        }
      } else if (hash.startsWith('practice/collection/')) {
        const cid = decodeURIComponent(hash.slice(20));
        let found = c.collections.tracks.find((t) => t.id === cid) || null;
        if (!found && cid.startsWith('custom:')) {
          const cs = sets.find((s) => `custom:${s.id}` === cid);
          if (cs) found = customSetToTrack(cs);
        }
        setPracticeTrack(found);
        setTab('practice');
        return;
      } else if (hash.startsWith('practice/root/')) {
        const rid = decodeURIComponent(hash.slice(14));
        const root = c.rootMap.get(rid);
        if (root) {
          setSelectedRootId(root.id);
          setPracticeParent('root');
          setPracticeTrack({
            id: `root:${root.id}`,
            title: `${root.form} family`,
            subtitle: root.meaning,
            tag: root.langName,
            wordIds: root.wordIds,
          });
        } else {
          setPracticeTrack(null);
        }
        setTab('practice');
        return;
      } else if (hash.startsWith('games/')) {
        const gid = decodeURIComponent(hash.slice(6));
        setActiveGameId(VALID_GAME_IDS.has(gid) ? (gid as GameId) : null);
        setTab('games');
        return;
      } else if (hash === 'games') {
        setActiveGameId(null);
        setTab('games');
        return;
      } else if (hash === 'roots') {
        setSelectedRootId(null);
        setTab('roots');
        return;
      } else if (hash === 'sets' || hash === 'collections') {
        setTab('sets');
        return;
      } else if (hash === 'ipa') {
        setTab('ipa');
        return;
      } else if (hash === 'practice') {
        setPracticeTrack(null);
        setTab('practice');
        return;
      } else if (hash === 'settings') {
        setActiveModal('settings');
        return;
      }
      setTab('home');
    },
    [customSets]
  );

  // Two-stage fast boot: render instantly from compact boot.json, then upgrade silently to full 28k index + 2.5k roots
  useEffect(() => {
    let cancelled = false;
    const userPromise = hydrateUser();

    loadBootCore()
      .then(async (bootCore) => {
        if (cancelled) return;
        setCore(bootCore);
        const daily = getDailyWordId(bootCore);
        if (daily && bootCore.indexMap.has(daily)) {
          setActiveWordId(daily);
        }
        const userState = await userPromise.catch(() => null);
        if (cancelled) return;
        applyLocationHash(bootCore, userState?.customSets);

        if (!bootCore.isFullLoaded) {
          loadLexiconCore()
            .then((fullCore) => {
              void retireOldCopies().catch(() => {});
              if (!cancelled) {
                setCore(fullCore);
                const h = window.location.hash.replace(/^#/, '');
                if (h.startsWith('root/') || h.startsWith('practice/root/') || h.startsWith('word/')) {
                  applyLocationHash(fullCore, userState?.customSets);
                }
              }
            })
            .catch(() => {});
        }
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : String(err));
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrateUser]);

  useEffect(() => {
    if (!core) return;
    const onPop = () => {
      setActiveModal(null);
      applyLocationHash(core);
      window.scrollTo(0, 0);
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('hashchange', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('hashchange', onPop);
    };
  }, [core, applyLocationHash]);

  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)').matches : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    setSystemDark(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const effectiveDark = useMemo(() => {
    if (preferences.theme === 'dark') return true;
    if (preferences.theme === 'light') return false;
    return systemDark;
  }, [preferences.theme, systemDark]);

  useEffect(() => {
    const rootEl = document.documentElement;
    if (effectiveDark) rootEl.setAttribute('data-theme', 'dark');
    else rootEl.removeAttribute('data-theme');
    try {
      localStorage.setItem('etymon-theme', preferences.theme);
    } catch {
      // ignore
    }
  }, [effectiveDark, preferences.theme]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setActiveModal((m) => (m === 'search' ? null : 'search'));
      } else if (
        e.key === '/' &&
        !activeModal &&
        !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement)
      ) {
        e.preventDefault();
        setActiveModal('search');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeModal]);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') {
      showToast('Etymon installed as an app!');
    }
    setInstallPrompt(null);
  };

  // Navigation Handlers
  const openWord = useCallback(
    (wordId: string) => {
      const wid = wordId.toLowerCase();
      if (tab !== 'word') {
        if (tab === 'roots' && selectedRootId) setWordParent('root');
        else if (tab === 'roots') setWordParent('roots');
        else if (tab === 'collection') setWordParent('collection');
        else if (tab === 'sets') setWordParent('sets');
        else if (tab === 'practice') setWordParent('practice');
        else if (tab === 'ipa') setWordParent('ipa');
        else if (tab === 'games') setWordParent('games');
        else setWordParent('home');
      }
      // A tap is on a word already shown, so it opens that very entry: see everydayForms.
      const address = ownAddress(wid);
      setActiveWordId(address);
      setTab('word');
      setActiveModal(null);
      recordPush(`word/${encodeURIComponent(address)}`);

      setRecentWords((prev) => {
        const next = [wid, ...prev.filter((x) => x !== wid)].slice(0, 24);
        saveMeta('recentWords', next);
        return next;
      });
      window.scrollTo(0, 0);
    },
    [recordPush, tab, selectedRootId]
  );

  const openRoot = useCallback(
    (rootId: string | null) => {
      setSelectedRootId(rootId);
      setTab('roots');
      setActiveModal(null);
      recordPush(rootId ? `root/${encodeURIComponent(rootId)}` : 'roots');
      window.scrollTo(0, 0);
    },
    [recordPush]
  );

  const openCollection = useCallback(
    (trackId: string) => {
      setSelectedCollectionId(trackId);
      setTab('collection');
      setActiveModal(null);
      recordPush(`collection/${encodeURIComponent(trackId)}`);
      window.scrollTo(0, 0);
    },
    [recordPush]
  );

  const openGame = useCallback(
    (gameId: GameId | null) => {
      setActiveGameId(gameId);
      setTab('games');
      setActiveModal(null);
      recordPush(gameId ? `games/${encodeURIComponent(gameId)}` : 'games');
      window.scrollTo(0, 0);
    },
    [recordPush]
  );

  const startCollectionPractice = useCallback(
    (track: CuratedTrack) => {
      setSelectedCollectionId(track.id);
      setPracticeParent('collection');
      setPracticeTrack(track);
      setTab('practice');
      setActiveModal(null);
      recordPush(`practice/collection/${encodeURIComponent(track.id)}`);
      window.scrollTo(0, 0);
    },
    [recordPush]
  );

  const startRootPractice = useCallback(
    (root: RootEntry) => {
      setSelectedRootId(root.id);
      setPracticeParent('root');
      setPracticeTrack({
        id: `root:${root.id}`,
        title: `${root.form} family`,
        subtitle: root.meaning,
        tag: root.langName,
        wordIds: root.wordIds,
      });
      setTab('practice');
      setActiveModal(null);
      recordPush(`practice/root/${encodeURIComponent(root.id)}`);
      window.scrollTo(0, 0);
    },
    [recordPush]
  );

  const clearPracticeCollection = useCallback(() => {
    setPracticeTrack(null);
    setPracticeParent('home');
    recordPush('practice');
  }, [recordPush]);

  const handleSurpriseMe = useCallback(() => {
    if (!core) return;
    const next = pickRandomFascinatingWord(core, activeWordId);
    if (next) openWord(next);
  }, [core, activeWordId, openWord]);

  const handleRandomRoot = useCallback(() => {
    if (!core || core.roots.length === 0) return;
    const rich = core.roots.filter((r) => r.totalWords >= 8 && r.id !== selectedRootId);
    const pool = rich.length > 0 ? rich : core.roots;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) openRoot(pick.id);
  }, [core, selectedRootId, openRoot]);

  const switchTab = useCallback(
    (next: TabId) => {
      setTab(next);
      setActiveModal(null);
      if (next === 'home') {
        recordPush('');
      } else if (next === 'roots') {
        setSelectedRootId(null);
        recordPush('roots');
      } else if (next === 'games') {
        setActiveGameId(null);
        recordPush('games');
      } else if (next === 'practice') {
        setPracticeTrack(null);
        setPracticeParent('home');
        recordPush('practice');
      } else {
        recordPush(next);
      }
      window.scrollTo(0, 0);
    },
    [recordPush]
  );

  // User Data Mutations
  const handleUpdatePreferences = useCallback((patch: Partial<UserPreferences>) => {
    setPreferences((prev) => {
      const next = { ...prev, ...patch };
      saveMeta('preferences', next);
      return next;
    });
  }, []);

  const handleSetKnowledgeLevel = useCallback(
    async (wordId: string, level: KnowledgeLevel) => {
      const existing = userWords[wordId];
      if (level === 0) {
        setUserWords((prev) => {
          const next = { ...prev };
          delete next[wordId];
          return next;
        });
        await deleteWordRecord(wordId);
        return;
      }

      const updated = setWordKnowledgeLevel(wordId, level, existing);
      setUserWords((prev) => ({ ...prev, [wordId]: updated }));
      await saveWordRecord(updated);

      if (!existing || existing.status === 'undiscovered') {
        await recordActivityDelta({ wordsDiscovered: 1 });
      }
    },
    [userWords]
  );

  const handleToggleWordInSet = useCallback(
    (setId: string, wordId: string) => {
      const wid = wordId.toLowerCase();
      setCustomSets((prev) => {
        let found = false;
        let added = false;
        let targetTitle = setId === 'saved' ? 'Saved Words' : 'Set';

        let next = prev.map((s) => {
          if (s.id !== setId) return s;
          found = true;
          targetTitle = s.title;
          if (s.wordIds.includes(wid)) {
            return { ...s, wordIds: s.wordIds.filter((x) => x !== wid) };
          }
          added = true;
          return { ...s, wordIds: [wid, ...s.wordIds] };
        });

        if (!found && setId === 'saved') {
          added = true;
          next = [{ id: 'saved', title: 'Saved Words', wordIds: [wid], createdAt: Date.now() }, ...next];
        }

        saveMeta('customSets', next);
        showToast(added ? `Saved to ${targetTitle}` : `Removed from ${targetTitle}`);
        return next;
      });
    },
    [showToast]
  );

  const handleCreateCustomSet = useCallback(
    (title: string, initialWordId?: string) => {
      const clean = title.trim();
      if (!clean) return;
      const newSet: CustomSet = {
        id: `set_${Date.now().toString(36)}`,
        title: clean,
        wordIds: initialWordId ? [initialWordId.toLowerCase()] : [],
        createdAt: Date.now(),
      };
      setCustomSets((prev) => {
        const next = [...prev, newSet];
        saveMeta('customSets', next);
        return next;
      });
      showToast(`Created set “${clean}”`);
    },
    [showToast]
  );

  const handleDeleteCustomSet = useCallback(
    (setId: string) => {
      setCustomSets((prev) => {
        const next = prev.filter((s) => s.id !== setId);
        saveMeta('customSets', next);
        return next;
      });
      if (selectedCollectionId === `custom:${setId}`) {
        setSelectedCollectionId(null);
        setTab('sets');
        recordPush('sets');
      }
      showToast('Deleted custom set');
    },
    [selectedCollectionId, recordPush, showToast]
  );

  const handleRateCard = useCallback(
    async (wordId: string, grade: Grade) => {
      const existing = userWords[wordId] || createLearningRecord(wordId);
      const updated = await applyFsrsReview(existing, grade);
      setUserWords((prev) => ({ ...prev, [wordId]: updated }));
      await saveWordRecord(updated);
      await recordActivityDelta({ reviews: 1 });
    },
    [userWords]
  );

  const handleJumpToIpaLab = useCallback(
    (symbol: string) => {
      setIpaFocusSymbol(symbol);
      setTab('ipa');
      recordPush('ipa');
      window.scrollTo(0, 0);
    },
    [recordPush]
  );

  const activeCollection: CuratedTrack | null = useMemo(() => {
    if (!core || !selectedCollectionId) return null;
    if (selectedCollectionId.startsWith('custom:')) {
      const rawId = selectedCollectionId.slice(7);
      const found = customSets.find((s) => s.id === rawId);
      if (found) return customSetToTrack(found);
      if (rawId === 'saved') {
        return customSetToTrack({ id: 'saved', title: 'Saved Words', wordIds: [], createdAt: 0 });
      }
      return null;
    }
    return core.collections.tracks.find((t) => t.id === selectedCollectionId) || null;
  }, [core, selectedCollectionId, customSets]);

  const activeRootObj = core && selectedRootId ? core.rootMap.get(selectedRootId) || null : null;
  const activeGameMeta = activeGameId ? GAMES_CATALOG.find((g) => g.id === activeGameId) || null : null;

  // Record up to 10 most recent unique visited pages for the header dropdown
  useEffect(() => {
    if (!core) return;
    let entry: StoredHistoryEntry;
    if (tab === 'home') {
      entry = { id: 'home', label: 'Home', section: 'home', hash: '' };
    } else if (tab === 'word') {
      const { id } = readAddress(activeWordId);
      const wLabel = core.indexMap.get(id)?.word || id;
      entry = { id: `word:${activeWordId}`, label: wLabel, section: 'word', hash: `word/${encodeURIComponent(activeWordId)}` };
    } else if (tab === 'roots' && selectedRootId) {
      const rLabel = activeRootObj ? sanitizeHistoricalForm(activeRootObj.form) : selectedRootId;
      entry = { id: `root:${selectedRootId}`, label: rLabel, section: 'roots', hash: `root/${encodeURIComponent(selectedRootId)}` };
    } else if (tab === 'roots') {
      entry = { id: 'roots', label: 'Roots', section: 'roots', hash: 'roots' };
    } else if (tab === 'collection' && activeCollection) {
      entry = { id: `col:${activeCollection.id}`, label: activeCollection.title, section: 'collection', hash: `collection/${encodeURIComponent(activeCollection.id)}` };
    } else if (tab === 'sets') {
      entry = { id: 'sets', label: 'Sets', section: 'sets', hash: 'sets' };
    } else if (tab === 'games' && activeGameMeta) {
      entry = { id: `game:${activeGameMeta.id}`, label: activeGameMeta.title, section: 'games', hash: `games/${activeGameMeta.id}` };
    } else if (tab === 'games') {
      entry = { id: 'games', label: 'Games', section: 'games', hash: 'games' };
    } else if (tab === 'practice') {
      const pLabel = practiceTrack ? `Practice: ${practiceTrack.title}` : 'Practice';
      const pHash = practiceTrack
        ? practiceTrack.id.startsWith('root:')
          ? `practice/root/${encodeURIComponent(practiceTrack.id.slice(5))}`
          : `practice/collection/${encodeURIComponent(practiceTrack.id)}`
        : 'practice';
      entry = { id: `practice:${practiceTrack?.id || 'mix'}`, label: pLabel, section: 'practice', hash: pHash };
    } else {
      entry = { id: 'ipa', label: 'IPA Sound Guide', section: 'ipa', hash: 'ipa' };
    }

    setPageHistory((prev) => {
      if (prev[0]?.id === entry.id) {
        if (prev[0].label === entry.label) return prev;
        return [entry, ...prev.slice(1)];
      }
      return [entry, ...prev.filter((p) => p.id !== entry.id)].slice(0, 10);
    });
  }, [core, tab, activeWordId, selectedRootId, activeRootObj, activeCollection, activeGameMeta, practiceTrack]);

  // Build hierarchical breadcrumb trail for current page
  const headerCrumbs = useMemo<BreadcrumbCrumb[]>(() => {
    const homeCrumb: BreadcrumbCrumb = { label: 'Home', onClick: () => switchTab('home') };
    if (tab === 'home') return [homeCrumb];
    if (tab === 'roots') {
      if (selectedRootId) {
        return [
          homeCrumb,
          { label: 'Roots', onClick: () => switchTab('roots') },
          { label: activeRootObj ? sanitizeHistoricalForm(activeRootObj.form) : selectedRootId },
        ];
      }
      return [homeCrumb, { label: 'Roots' }];
    }
    if (tab === 'sets') return [homeCrumb, { label: 'Sets' }];
    if (tab === 'collection') {
      return [
        homeCrumb,
        { label: 'Sets', onClick: () => switchTab('sets') },
        { label: activeCollection?.title || 'Set' },
      ];
    }
    if (tab === 'games') {
      if (activeGameMeta) {
        return [
          homeCrumb,
          { label: 'Games', onClick: () => openGame(null) },
          { label: activeGameMeta.title },
        ];
      }
      return [homeCrumb, { label: 'Games' }];
    }
    if (tab === 'ipa') return [homeCrumb, { label: 'IPA' }];
    if (tab === 'practice') {
      if (practiceTrack) {
        if (practiceParent === 'collection' && activeCollection) {
          return [
            homeCrumb,
            { label: 'Sets', onClick: () => switchTab('sets') },
            { label: activeCollection.title, onClick: () => openCollection(activeCollection.id) },
            { label: 'Practice' },
          ];
        }
        if (practiceParent === 'root' && selectedRootId) {
          return [
            homeCrumb,
            { label: 'Roots', onClick: () => switchTab('roots') },
            { label: activeRootObj ? sanitizeHistoricalForm(activeRootObj.form) : 'Root', onClick: () => openRoot(selectedRootId) },
            { label: 'Practice' },
          ];
        }
      }
      return [homeCrumb, { label: 'Practice' }];
    }
    // tab === 'word'
    const { id: wordId } = readAddress(activeWordId);
    const wordLabel = core?.indexMap.get(wordId)?.word || wordId;
    if (wordParent === 'collection' && activeCollection) {
      return [
        homeCrumb,
        { label: 'Sets', onClick: () => switchTab('sets') },
        { label: activeCollection.title, onClick: () => openCollection(activeCollection.id) },
        { label: wordLabel },
      ];
    }
    if (wordParent === 'root' && selectedRootId) {
      return [
        homeCrumb,
        { label: 'Roots', onClick: () => switchTab('roots') },
        { label: activeRootObj ? sanitizeHistoricalForm(activeRootObj.form) : 'Root', onClick: () => openRoot(selectedRootId) },
        { label: wordLabel },
      ];
    }
    if (wordParent === 'roots') return [homeCrumb, { label: 'Roots', onClick: () => switchTab('roots') }, { label: wordLabel }];
    if (wordParent === 'sets') return [homeCrumb, { label: 'Sets', onClick: () => switchTab('sets') }, { label: wordLabel }];
    if (wordParent === 'games') return [homeCrumb, { label: 'Games', onClick: () => openGame(activeGameId) }, { label: wordLabel }];
    if (wordParent === 'practice') return [homeCrumb, { label: 'Practice', onClick: () => switchTab('practice') }, { label: wordLabel }];
    if (wordParent === 'ipa') return [homeCrumb, { label: 'IPA', onClick: () => switchTab('ipa') }, { label: wordLabel }];
    return [homeCrumb, { label: wordLabel }];
  }, [
    tab,
    selectedRootId,
    activeRootObj,
    activeCollection,
    activeGameMeta,
    activeGameId,
    practiceTrack,
    practiceParent,
    wordParent,
    activeWordId,
    core,
    switchTab,
    openGame,
    openCollection,
    openRoot,
  ]);

  const historyItems = useMemo<PageHistoryItem[]>(() => {
    return pageHistory.map((item) => ({
      id: item.id,
      label: item.label,
      section: item.section,
      onNavigate: () => {
        if (!core) return;
        recordPush(item.hash);
        applyLocationHash(core);
        window.scrollTo(0, 0);
      },
    }));
  }, [pageHistory, core, recordPush, applyLocationHash]);

  if (loadError) {
    return (
      <div style={{ maxWidth: '520px', margin: '15vh auto', padding: '2rem', textAlign: 'center' }} className="card">
        <h1 className="ui-heading">Could not load Etymon lexicon</h1>
        <p style={{ color: 'var(--ink-secondary)' }}>{loadError}</p>
      </div>
    );
  }

  if (!core) {
    return (
      <div
        style={{
          minHeight: '100dvh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '1rem',
        }}
      >
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.6rem' }}>
          <EtymonLogoMark size={34} />
          <div className="brand-name" style={{ fontSize: '1.65rem' }}>etymon</div>
        </div>
        <LoadingSpinner size={30} minHeight="44px" label="Loading lexicon" />
      </div>
    );
  }

  const activeCustomSetId =
    selectedCollectionId && selectedCollectionId.startsWith('custom:')
      ? selectedCollectionId.slice(7)
      : null;

  const headerSectionTitle: string =
    tab === 'home'
      ? 'etymon'
      : tab === 'roots'
        ? selectedRootId
          ? 'Root'
          : 'Roots'
        : tab === 'practice'
          ? 'Practice'
          : tab === 'sets'
            ? 'Sets'
            : tab === 'collection'
              ? 'Set'
              : tab === 'games'
                ? 'Games'
                : tab === 'ipa'
                  ? 'IPA'
                  : 'Word';

  // Main tabs. The IPA guide opens from a word's sound breakdown.
  const navItems: {
    id: 'roots' | 'practice' | 'sets' | 'games';
    label: string;
    icon: React.ComponentType<{ size?: number }>;
    accentColor: string;
  }[] = [
    { id: 'roots', label: 'Roots', icon: GitBranch, accentColor: 'var(--root-accent)' },
    { id: 'practice', label: 'Practice', icon: GraduationCap, accentColor: 'var(--accent)' },
    { id: 'sets', label: 'Sets', icon: Layers, accentColor: 'var(--set-accent)' },
    { id: 'games', label: 'Games', icon: Gamepad2, accentColor: 'var(--accent)' },
  ];

  return (
    <>
      {/* Top Header: Home Icon + Section Name + Hierarchy & History Dropdown */}
      <header className={`app-header ${tab === 'word' ? 'app-header-word' : ''}`}>
        <div className="header-inner">
          <HeaderBreadcrumb
            isHome={tab === 'home'}
            baseUrl={BASE}
            sectionTitle={headerSectionTitle}
            crumbs={headerCrumbs}
            history={historyItems}
            onGoHome={() => switchTab('home')}
          />

          {/* Desktop nav: Roots · Practice · Sets · Games */}
          <nav className="desktop-nav" aria-label="Main navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = tab === item.id || (item.id === 'sets' && tab === 'collection');
              return (
                <button
                  key={item.id}
                  className={`nav-pill ${isActive ? 'active' : ''}`}
                  style={isActive ? { color: item.accentColor } : undefined}
                  onClick={() => switchTab(item.id)}
                >
                  <Icon size={16} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Header Actions: Search · Settings */}
          <div className="header-actions">
            <button
              className="bare-icon-btn"
              onClick={() => setActiveModal('search')}
              aria-label="Search words, roots, or IPA"
              title="Search"
              style={{ padding: '0.5rem', color: activeModal === 'search' ? 'var(--accent)' : 'var(--ink-secondary)' }}
            >
              <Search size={24} />
            </button>

            <button
              className="bare-icon-btn"
              onClick={() => setActiveModal('settings')}
              aria-label="Settings"
              title="Settings"
              style={{ padding: '0.5rem', color: activeModal === 'settings' ? 'var(--accent)' : 'var(--ink-secondary)' }}
            >
              <Settings size={24} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className={`app-main ${tab === 'word' ? 'app-main-word' : ''} ${tab === 'practice' ? 'app-main-practice' : ''} ${tab === 'games' && activeGameId ? 'app-main-game' : ''}`}>
        {tab === 'home' && (
          <TodayView
            core={core}
            userWords={userWords}
            recentWords={recentWords}
            ipaAccent={preferences.ipaAccent}
            onSelectWord={openWord}
            onOpenCollection={openCollection}
            onOpenAllSets={() => switchTab('sets')}
            onOpenGames={() => openGame(null)}
            onStartPractice={() => switchTab('practice')}
            onSetKnowledgeLevel={handleSetKnowledgeLevel}
          />
        )}

        <Suspense fallback={<ViewFallback />}>
          {tab === 'word' && (
            <WordDossierView
              core={core}
              wordId={activeWordId}
              userWords={userWords}
              customSets={customSets}
              ipaAccent={preferences.ipaAccent}
              onAccentChange={(acc) => handleUpdatePreferences({ ipaAccent: acc })}
              onSelectWord={openWord}
              onSelectRoot={(rid) => openRoot(rid)}
              onSetKnowledgeLevel={handleSetKnowledgeLevel}
              onToggleWordInSet={handleToggleWordInSet}
              onCreateCustomSet={handleCreateCustomSet}
              onSurpriseMe={handleSurpriseMe}
              onJumpToIpaLab={handleJumpToIpaLab}
              onOpenSearch={() => setActiveModal('search')}
              onGoHome={() => switchTab('home')}
            />
          )}
          {tab === 'sets' && (
            <SetsView
              core={core}
              userWords={userWords}
              customSets={customSets}
              onOpenSet={openCollection}
              onPracticeSet={startCollectionPractice}
              onCreateCustomSet={(title) => handleCreateCustomSet(title)}
              onDeleteCustomSet={handleDeleteCustomSet}
            />
          )}

          {tab === 'collection' && activeCollection && (
            <CollectionDetailView
              core={core}
              track={activeCollection}
              userWords={userWords}
              ipaAccent={preferences.ipaAccent}
              onSelectWord={openWord}
              onPracticeCollection={startCollectionPractice}
              onRemoveWord={
                activeCustomSetId
                  ? (wid) => handleToggleWordInSet(activeCustomSetId, wid)
                  : undefined
              }
            />
          )}

          {tab === 'games' && (
            <GamesView
              core={core}
              activeGameId={activeGameId}
              ipaAccent={preferences.ipaAccent}
              onSelectGame={openGame}
              onSelectWord={openWord}
              onSelectRoot={(rid) => openRoot(rid)}
            />
          )}

          {tab === 'roots' && (
            <RootsBrowserView
              core={core}
              selectedRootId={selectedRootId}
              userWords={userWords}
              onSelectRoot={openRoot}
              onSelectWord={openWord}
              onPracticeRoot={startRootPractice}
              onRandomRoot={handleRandomRoot}
            />
          )}

          {tab === 'ipa' && (
            <IpaLabView
              core={core}
              initialSymbol={ipaFocusSymbol}
              ipaAccent={preferences.ipaAccent}
              onSelectWord={openWord}
            />
          )}

          {tab === 'practice' && (
            !core.isFullLoaded &&
            typeof window !== 'undefined' &&
            window.location.hash.startsWith('#practice/root/') ? (
              <ViewFallback />
            ) : (
              <PracticeView
                core={core}
                userWords={userWords}
                practiceMode={preferences.practiceMode}
                ipaAccent={preferences.ipaAccent}
                collectionTrack={practiceTrack}
                onClearCollection={clearPracticeCollection}
                onModeChange={(mode: PracticeMode) => handleUpdatePreferences({ practiceMode: mode })}
                onRateCard={handleRateCard}
                onSelectWord={openWord}
                onSelectRoot={(rid) => openRoot(rid)}
              />
            )
          )}
        </Suspense>
      </main>

      {/* Bottom navigation: Roots · Practice · Sets · Games */}
      <nav className="mobile-nav" aria-label="Mobile navigation">
        <div className="mobile-nav-grid">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = tab === item.id || (item.id === 'sets' && tab === 'collection');
            return (
              <button
                key={item.id}
                className={`mobile-tab ${isActive ? 'active' : ''}`}
                style={isActive ? { color: item.accentColor } : undefined}
                onClick={() => switchTab(item.id)}
              >
                <Icon size={20} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Shared Full-Width Modals: Search · Settings */}
      <Suspense fallback={null}>
        {activeModal === 'search' && (
          <SearchModal
            open
            core={core}
            userWords={userWords}
            customSets={customSets}
            ipaAccent={preferences.ipaAccent}
            onClose={() => setActiveModal(null)}
            onSelectWord={openWord}
            onSelectRoot={(rid) => openRoot(rid)}
            onSurpriseMe={handleSurpriseMe}
          />
        )}

        <AppModal
          open={activeModal === 'settings'}
          title="Settings"
          onClose={() => {
            setActiveModal(null);
            if (window.location.hash === '#settings') {
              recordPush('');
            }
          }}
        >
          {activeModal === 'settings' && (
            <SettingsView
              core={core}
              preferences={preferences}
              canInstallPwa={Boolean(installPrompt)}
              onInstallPwa={handleInstallPwa}
              onUpdatePreferences={handleUpdatePreferences}
              onImportComplete={hydrateUser}
              onToast={showToast}
            />
          )}
        </AppModal>
      </Suspense>

      {/* Toast Feedback */}
      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <BookOpen size={15} />
          <span>{toast}</span>
        </div>
      )}
    </>
  );
}

export default App;
