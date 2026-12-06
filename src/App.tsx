import React, { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import {
  AudioLines,
  BookOpen,
  ChevronLeft,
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
  DailyActivity,
  PracticeMode,
  UserPreferences,
  UserWordRecord,
} from './types/user';
import {
  getDailyWordId,
  loadBootCore,
  loadLexiconCore,
  pickRandomFascinatingWord,
  type LexiconCore,
} from './lib/lexiconStore';
import {
  applyFsrsReview,
  computeStreak,
  createLearningRecord,
  DEFAULT_PREFS,
  deleteWordRecord,
  isRecordDue,
  loadAllUserState,
  recordActivityDelta,
  saveMeta,
  saveWordRecord,
  setWordKnowledgeLevel,
  type Grade,
} from './lib/userDb';
import { AppModal } from './components/AppModal';
import { TodayView } from './components/TodayView';
import { WordDossierView } from './components/WordDossierView';
import type { KnowledgeLevel } from './components/KnowledgeBadge';

// Code-split secondary heavy views so initial bundle loads cleanly on cellular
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

const ViewFallback: React.FC = () => (
  <div className="card" style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--ink-muted)', fontSize: '0.96rem' }}>
    Loading…
  </div>
);

export function App() {
  const [core, setCore] = useState<LexiconCore | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [tab, setTab] = useState<TabId>('home');
  const [activeWordId, setActiveWordId] = useState<string>('perspicacious');
  const [selectedRootId, setSelectedRootId] = useState<string | null>(null);
  const [selectedCollectionId, setSelectedCollectionId] = useState<string | null>(null);
  const [practiceTrack, setPracticeTrack] = useState<CuratedTrack | null>(null);
  const [ipaFocusSymbol, setIpaFocusSymbol] = useState<string | null>(null);

  const [wordParent, setWordParent] = useState<WordParent>('home');
  const [practiceParent, setPracticeParent] = useState<PracticeParent>('home');
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);

  const [userWords, setUserWords] = useState<Record<string, UserWordRecord>>({});
  const [activity, setActivity] = useState<Record<string, DailyActivity>>({});
  const [solvedPuzzles, setSolvedPuzzles] = useState<string[]>([]);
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
    setActivity(state.activity);
    setSolvedPuzzles(state.solvedPuzzles);
    setRecentWords(state.recentWords);
    setCustomSets(state.customSets);
    setPreferences(state.preferences);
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
        const wid = decodeURIComponent(hash.slice(5)).toLowerCase();
        if (c.indexMap.has(wid) || !c.isFullLoaded) {
          setActiveWordId(wid);
          setTab('word');
          return;
        }
      } else if (hash.startsWith('root/')) {
        const rid = decodeURIComponent(hash.slice(5));
        if (c.rootMap.has(rid) || !c.isFullLoaded) {
          setSelectedRootId(rid);
          setTab('roots');
          return;
        }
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
      } else if (hash === 'roots') {
        setSelectedRootId(null);
        setTab('roots');
        return;
      } else if (hash === 'sets' || hash === 'collections') {
        setTab('sets');
        return;
      } else if (hash === 'games') {
        setTab('games');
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

    loadBootCore()
      .then((bootCore) => {
        if (cancelled) return;
        setCore(bootCore);
        const daily = getDailyWordId(bootCore);
        if (daily && bootCore.indexMap.has(daily)) {
          setActiveWordId(daily);
        }
        applyLocationHash(bootCore);

        if (!bootCore.isFullLoaded) {
          loadLexiconCore()
            .then((fullCore) => {
              if (!cancelled) {
                setCore(fullCore);
              }
            })
            .catch(() => {
              // Keep bootCore active if background fetch is offline
            });
        }
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : String(err));
      });

    hydrateUser();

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
      localStorage.setItem('etyma-theme', preferences.theme);
    } catch {
      // ignore
    }
  }, [effectiveDark, preferences.theme]);

  // Silent global search shortcut (documented only in Settings)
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
      showToast('Etyma installed as an app!');
    }
    setInstallPrompt(null);
  };

  // Navigation Handlers — ALL instant auto-scroll to top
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
      setActiveWordId(wid);
      setTab('word');
      setActiveModal(null);
      recordPush(`word/${encodeURIComponent(wid)}`);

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

  // Strict Hierarchical Up-a-Level Navigation
  const handleGoUp = useCallback(() => {
    setActiveModal(null);
    if (tab === 'word') {
      if (wordParent === 'collection' && selectedCollectionId) {
        setTab('collection');
        recordPush(`collection/${encodeURIComponent(selectedCollectionId)}`);
      } else if (wordParent === 'sets') {
        setTab('sets');
        recordPush('sets');
      } else if (wordParent === 'root' && selectedRootId) {
        setTab('roots');
        recordPush(`root/${encodeURIComponent(selectedRootId)}`);
      } else if (wordParent === 'roots') {
        setSelectedRootId(null);
        setTab('roots');
        recordPush('roots');
      } else if (wordParent === 'practice') {
        setTab('practice');
        recordPush('practice');
      } else if (wordParent === 'ipa') {
        setTab('ipa');
        recordPush('ipa');
      } else if (wordParent === 'games') {
        setTab('games');
        recordPush('games');
      } else {
        setTab('home');
        recordPush('');
      }
      window.scrollTo(0, 0);
      return;
    }

    if (tab === 'roots' && selectedRootId) {
      setSelectedRootId(null);
      recordPush('roots');
      window.scrollTo(0, 0);
      return;
    }

    if (tab === 'collection') {
      setTab('sets');
      recordPush('sets');
      window.scrollTo(0, 0);
      return;
    }

    if (tab === 'practice' && practiceTrack) {
      if (practiceParent === 'collection' && selectedCollectionId) {
        setPracticeTrack(null);
        setTab('collection');
        recordPush(`collection/${encodeURIComponent(selectedCollectionId)}`);
        window.scrollTo(0, 0);
        return;
      }
      if (practiceParent === 'root' && selectedRootId) {
        setPracticeTrack(null);
        setTab('roots');
        recordPush(`root/${encodeURIComponent(selectedRootId)}`);
        window.scrollTo(0, 0);
        return;
      }
      setPracticeTrack(null);
      setPracticeParent('home');
      recordPush('practice');
      window.scrollTo(0, 0);
      return;
    }

    setTab('home');
    recordPush('');
    window.scrollTo(0, 0);
  }, [tab, wordParent, practiceParent, selectedCollectionId, selectedRootId, practiceTrack, recordPush]);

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
        const act = await recordActivityDelta({ wordsDiscovered: 1 });
        setActivity((prev) => ({ ...prev, [act.date]: act }));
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
      const updated = applyFsrsReview(existing, grade);
      setUserWords((prev) => ({ ...prev, [wordId]: updated }));
      await saveWordRecord(updated);
      const act = await recordActivityDelta({ reviews: 1 });
      setActivity((prev) => ({ ...prev, [act.date]: act }));
    },
    [userWords]
  );

  const handlePuzzleSolved = useCallback(
    async (puzzleId: string) => {
      if (solvedPuzzles.includes(puzzleId)) return;
      const next = [...solvedPuzzles, puzzleId];
      setSolvedPuzzles(next);
      await saveMeta('solvedPuzzles', next);
      const act = await recordActivityDelta({ puzzlesSolved: 1 });
      setActivity((prev) => ({ ...prev, [act.date]: act }));
      showToast('Root Kinship solved!');
    },
    [solvedPuzzles, showToast]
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

  const dueCount = useMemo(() => {
    const now = Date.now();
    return Object.values(userWords).filter((r) => isRecordDue(r, now)).length;
  }, [userWords]);

  const streak = useMemo(() => computeStreak(activity), [activity]);

  if (loadError) {
    return (
      <div style={{ maxWidth: '520px', margin: '15vh auto', padding: '2rem', textAlign: 'center' }} className="card">
        <h1 className="ui-heading">Could not load Etyma lexicon</h1>
        <p style={{ color: 'var(--ink-secondary)' }}>{loadError}</p>
      </div>
    );
  }

  if (!core) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.85rem',
        }}
      >
        <img src={`${BASE}favicon.svg`} alt="Etyma" style={{ width: 50, height: 50, borderRadius: 12 }} />
        <div className="ui-heading" style={{ fontSize: '1.55rem' }}>Etyma</div>
        <div style={{ fontSize: '0.94rem', color: 'var(--ink-muted)' }}>
          Loading lexicon…
        </div>
      </div>
    );
  }

  const activeCollection: CuratedTrack | null = (() => {
    if (!selectedCollectionId) return null;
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
  })();

  const activeCustomSetId =
    selectedCollectionId && selectedCollectionId.startsWith('custom:')
      ? selectedCollectionId.slice(7)
      : null;

  const headerSectionTitle: string | null =
    tab === 'home'
      ? null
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

  // 5-Tab Navigation: Roots · Practice · Sets · Games · IPA (Home reached via header)
  const navItems: {
    id: 'roots' | 'practice' | 'sets' | 'games' | 'ipa';
    label: string;
    icon: React.ComponentType<{ size?: number }>;
    accentColor: string;
    badge?: number;
  }[] = [
    { id: 'roots', label: 'Roots', icon: GitBranch, accentColor: 'var(--root-accent)' },
    { id: 'practice', label: 'Practice', icon: GraduationCap, accentColor: 'var(--accent)', badge: dueCount > 0 ? dueCount : undefined },
    { id: 'sets', label: 'Sets', icon: Layers, accentColor: 'var(--set-accent)' },
    { id: 'games', label: 'Games', icon: Gamepad2, accentColor: 'var(--accent)' },
    { id: 'ipa', label: 'IPA', icon: AudioLines, accentColor: 'var(--ipa-accent)' },
  ];

  return (
    <>
      {/* Clean Top Header — Logo + Etyma on Home ONLY; Back + Section Name on all other pages */}
      <header className="app-header">
        <div className="header-inner">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.28rem', minWidth: '116px' }}>
            {tab === 'home' ? (
              <div className="brand-btn" aria-label="Etyma">
                <img src={`${BASE}favicon.svg`} alt="" className="brand-mark" />
                <span className="brand-name">Etyma</span>
              </div>
            ) : (
              <button
                className="brand-btn"
                onClick={handleGoUp}
                aria-label="Go up a level"
                title="Back"
                style={{ gap: '0.22rem', marginLeft: '-0.3rem', padding: '0.2rem 0.35rem 0.2rem 0.15rem' }}
              >
                <ChevronLeft size={21} style={{ color: 'var(--ink-secondary)', flexShrink: 0 }} />
                <span className="header-section-title">{headerSectionTitle}</span>
              </button>
            )}
          </div>

          {/* Desktop 5-Tab Primary Nav: Roots · Practice · Sets · Games · IPA */}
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
                  {item.badge !== undefined && <span className="nav-badge">{item.badge}</span>}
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
              style={{ padding: '0.45rem', color: activeModal === 'search' ? 'var(--accent)' : 'var(--ink-secondary)' }}
            >
              <Search size={19} />
            </button>

            <button
              className="bare-icon-btn"
              onClick={() => setActiveModal('settings')}
              aria-label="Settings"
              title="Settings"
              style={{ padding: '0.45rem', color: activeModal === 'settings' ? 'var(--accent)' : 'var(--ink-secondary)' }}
            >
              <Settings size={19} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className={`app-main ${tab === 'practice' ? 'app-main-practice' : ''}`}>
        {tab === 'home' && (
          <TodayView
            core={core}
            userWords={userWords}
            activity={activity}
            streak={streak}
            dueCount={dueCount}
            dailyGoal={preferences.dailyGoal}
            solvedPuzzles={solvedPuzzles}
            recentWords={recentWords}
            ipaAccent={preferences.ipaAccent}
            onSelectWord={openWord}
            onOpenCollection={openCollection}
            onOpenAllSets={() => switchTab('sets')}
            onOpenGames={() => switchTab('games')}
            onStartPractice={() => switchTab('practice')}
            onSetKnowledgeLevel={handleSetKnowledgeLevel}
            onPuzzleSolved={handlePuzzleSolved}
          />
        )}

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
          />
        )}

        <Suspense fallback={<ViewFallback />}>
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
              solvedPuzzles={solvedPuzzles}
              onPuzzleSolved={handlePuzzleSolved}
              onSelectWord={openWord}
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
          )}
        </Suspense>
      </main>

      {/* Mobile PWA 5-Tab Bottom Navigation: Roots · Practice · Sets · Games · IPA */}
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
                {item.badge !== undefined && <span className="mobile-tab-dot">{item.badge}</span>}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Shared Full-Width Modals: Search · Settings (lazy-loaded on open) */}
      <Suspense fallback={null}>
        {activeModal === 'search' && (
          <SearchModal
            open
            core={core}
            userWords={userWords}
            onClose={() => setActiveModal(null)}
            onSelectWord={openWord}
            onSelectRoot={(rid) => openRoot(rid)}
            onSurpriseMe={handleSurpriseMe}
          />
        )}

        <AppModal
          open={activeModal === 'settings'}
          title="Settings"
          onClose={() => setActiveModal(null)}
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
