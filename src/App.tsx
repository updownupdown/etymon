import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AudioLines,
  BarChart3,
  BookOpen,
  GitBranch,
  GraduationCap,
  Home,
  Search,
  Settings,
} from 'lucide-react';
import type { CuratedTrack, RootEntry } from './types/lexicon';
import type {
  DailyActivity,
  PracticeMode,
  UserPreferences,
  UserWordRecord,
} from './types/user';
import {
  getDailyWordId,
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
import { SearchModal } from './components/SearchModal';
import { TodayView } from './components/TodayView';
import { WordDossierView } from './components/WordDossierView';
import { RootsBrowserView } from './components/RootsBrowserView';
import { IpaLabView } from './components/IpaLabView';
import { PracticeView } from './components/PracticeView';
import { ProgressView } from './components/ProgressView';
import { SettingsView } from './components/SettingsView';
import { CollectionDetailView } from './components/CollectionDetailView';
import type { KnowledgeLevel } from './components/KnowledgeBadge';

type TabId = 'home' | 'word' | 'roots' | 'ipa' | 'practice' | 'progress' | 'settings' | 'collection';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const BASE = import.meta.env.BASE_URL.endsWith('/')
  ? import.meta.env.BASE_URL
  : `${import.meta.env.BASE_URL}/`;

function pushHash(hash: string) {
  const normalized = hash ? (hash.startsWith('#') ? hash : `#${hash}`) : '#';
  if (window.location.hash !== normalized) {
    window.history.pushState(null, '', normalized);
  }
}

export function App() {
  const [core, setCore] = useState<LexiconCore | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [tab, setTab] = useState<TabId>('home');
  const [activeWordId, setActiveWordId] = useState<string>('perspicacious');
  const [selectedRootId, setSelectedRootId] = useState<string | null>(null);
  const [selectedCollectionId, setSelectedCollectionId] = useState<string | null>(null);
  const [practiceTrack, setPracticeTrack] = useState<CuratedTrack | null>(null);
  const [ipaFocusSymbol, setIpaFocusSymbol] = useState<string | null>(null);

  // Chronological word history (older -> newer) with pointer
  const [historyList, setHistoryList] = useState<string[]>(['perspicacious']);
  const [historyIndex, setHistoryIndex] = useState<number>(0);

  const [searchOpen, setSearchOpen] = useState(false);

  const [userWords, setUserWords] = useState<Record<string, UserWordRecord>>({});
  const [activity, setActivity] = useState<Record<string, DailyActivity>>({});
  const [solvedPuzzles, setSolvedPuzzles] = useState<string[]>([]);
  const [recentWords, setRecentWords] = useState<string[]>([]);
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
    setPreferences(state.preferences);
  }, []);

  // Sync React view state from window.location.hash (enables seamless Browser & PWA Back/Forward)
  const applyLocationHash = useCallback((c: LexiconCore) => {
    const hash = window.location.hash.replace(/^#/, '');
    if (hash.startsWith('word/')) {
      const wid = decodeURIComponent(hash.slice(5)).toLowerCase();
      if (c.indexMap.has(wid)) {
        setActiveWordId(wid);
        setTab('word');
        return;
      }
    } else if (hash.startsWith('root/')) {
      const rid = decodeURIComponent(hash.slice(5));
      if (c.rootMap.has(rid)) {
        setSelectedRootId(rid);
        setTab('roots');
        return;
      }
    } else if (hash.startsWith('collection/')) {
      const cid = decodeURIComponent(hash.slice(11));
      if (c.collections.tracks.some((t) => t.id === cid)) {
        setSelectedCollectionId(cid);
        setTab('collection');
        return;
      }
    } else if (hash.startsWith('practice/collection/')) {
      const cid = decodeURIComponent(hash.slice(20));
      const found = c.collections.tracks.find((t) => t.id === cid) || null;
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
    } else if (hash === 'ipa') {
      setTab('ipa');
      return;
    } else if (hash === 'practice') {
      setPracticeTrack(null);
      setTab('practice');
      return;
    } else if (hash === 'progress' || hash === 'atlas') {
      setTab('progress');
      return;
    } else if (hash === 'settings') {
      setTab('settings');
      return;
    }
    setTab('home');
  }, []);

  useEffect(() => {
    loadLexiconCore()
      .then((c) => {
        setCore(c);
        const daily = getDailyWordId(c);
        if (daily && c.indexMap.has(daily)) {
          setActiveWordId(daily);
          setHistoryList([daily]);
          setHistoryIndex(0);
        }
        applyLocationHash(c);
      })
      .catch((err) => setLoadError(err instanceof Error ? err.message : String(err)));

    hydrateUser();
  }, [hydrateUser, applyLocationHash]);

  // Listen to browser / PWA back & forward buttons
  useEffect(() => {
    if (!core) return;
    const onPop = () => applyLocationHash(core);
    window.addEventListener('popstate', onPop);
    window.addEventListener('hashchange', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('hashchange', onPop);
    };
  }, [core, applyLocationHash]);

  const effectiveDark = useMemo(() => {
    if (preferences.theme === 'dark') return true;
    if (preferences.theme === 'light') return false;
    return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
  }, [preferences.theme]);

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
        setSearchOpen((v) => !v);
      } else if (
        e.key === '/' &&
        !searchOpen &&
        !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement)
      ) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [searchOpen]);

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

  // Navigation Handlers — ALL push to browser history so Back/Forward work seamlessly
  const openWord = useCallback(
    (wordId: string) => {
      const wid = wordId.toLowerCase();
      setActiveWordId(wid);
      setTab('word');
      pushHash(`word/${encodeURIComponent(wid)}`);

      setHistoryList((prev) => {
        const base = prev.slice(0, historyIndex + 1);
        if (base[base.length - 1] === wid) return base;
        const next = [...base, wid].slice(-25);
        setHistoryIndex(next.length - 1);
        return next;
      });

      setRecentWords((prev) => {
        const next = [wid, ...prev.filter((x) => x !== wid)].slice(0, 24);
        saveMeta('recentWords', next);
        return next;
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [historyIndex]
  );

  const handleStepHistory = useCallback(
    (delta: -1 | 1) => {
      const nextIdx = historyIndex + delta;
      if (nextIdx < 0 || nextIdx >= historyList.length) return;
      const wid = historyList[nextIdx];
      setHistoryIndex(nextIdx);
      setActiveWordId(wid);
      setTab('word');
      pushHash(`word/${encodeURIComponent(wid)}`);
    },
    [historyIndex, historyList]
  );

  const handleJumpHistoryIndex = useCallback(
    (idx: number) => {
      if (idx < 0 || idx >= historyList.length) return;
      const wid = historyList[idx];
      setHistoryIndex(idx);
      setActiveWordId(wid);
      setTab('word');
      pushHash(`word/${encodeURIComponent(wid)}`);
    },
    [historyList]
  );

  const openRoot = useCallback((rootId: string | null) => {
    setSelectedRootId(rootId);
    setTab('roots');
    pushHash(rootId ? `root/${encodeURIComponent(rootId)}` : 'roots');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openCollection = useCallback((trackId: string) => {
    setSelectedCollectionId(trackId);
    setTab('collection');
    pushHash(`collection/${encodeURIComponent(trackId)}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const startCollectionPractice = useCallback((track: CuratedTrack) => {
    setPracticeTrack(track);
    setTab('practice');
    pushHash(`practice/collection/${encodeURIComponent(track.id)}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const startRootPractice = useCallback((root: RootEntry) => {
    setPracticeTrack({
      id: `root:${root.id}`,
      title: `${root.form} family`,
      subtitle: root.meaning,
      tag: root.langName,
      wordIds: root.wordIds,
    });
    setTab('practice');
    pushHash(`practice/root/${encodeURIComponent(root.id)}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const clearPracticeCollection = useCallback(() => {
    setPracticeTrack(null);
    pushHash('practice');
  }, []);

  const handleSurpriseMe = useCallback(() => {
    if (!core) return;
    const next = pickRandomFascinatingWord(core, activeWordId);
    if (next) openWord(next);
  }, [core, activeWordId, openWord]);

  const switchTab = useCallback((next: TabId) => {
    setTab(next);
    if (next === 'home') {
      pushHash('');
    } else if (next === 'roots') {
      // Clicking Roots always takes the user cleanly to Roots home!
      setSelectedRootId(null);
      pushHash('roots');
    } else if (next === 'practice') {
      setPracticeTrack(null);
      pushHash('practice');
    } else {
      pushHash(next);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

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

  const handleJumpToIpaLab = useCallback((symbol: string) => {
    setIpaFocusSymbol(symbol);
    setTab('ipa');
    pushHash('ipa');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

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

  const activeCollection = selectedCollectionId
    ? core.collections.tracks.find((t) => t.id === selectedCollectionId) || null
    : null;

  const navItems: {
    id: 'home' | 'roots' | 'ipa' | 'practice';
    label: string;
    icon: React.ComponentType<{ size?: number }>;
    badge?: number;
  }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'roots', label: 'Roots', icon: GitBranch },
    { id: 'ipa', label: 'IPA', icon: AudioLines },
    { id: 'practice', label: 'Practice', icon: GraduationCap, badge: dueCount > 0 ? dueCount : undefined },
  ];

  return (
    <>
      {/* Clean Top Header — Theme & Install live in Settings only */}
      <header className="app-header">
        <div className="header-inner">
          <button
            className="brand-btn"
            onClick={() => switchTab('home')}
            aria-label="Etyma Home"
          >
            <img src={`${BASE}favicon.svg`} alt="" className="brand-mark" />
            <span className="brand-name">Etyma</span>
          </button>

          {/* Desktop 4-Tab Primary Nav: Home · Roots · IPA · Practice */}
          <nav className="desktop-nav" aria-label="Main navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = tab === item.id || (item.id === 'home' && tab === 'collection');
              return (
                <button
                  key={item.id}
                  className={`nav-pill ${isActive ? 'active' : ''}`}
                  onClick={() => switchTab(item.id)}
                >
                  <Icon size={16} />
                  <span>{item.label}</span>
                  {item.badge !== undefined && <span className="nav-badge">{item.badge}</span>}
                </button>
              );
            })}
          </nav>

          {/* Right Header Actions: Search · Progress · Settings */}
          <div className="header-actions">
            <button
              className="search-trigger"
              onClick={() => setSearchOpen(true)}
              aria-label="Search words, roots, or IPA"
            >
              <Search size={16} />
              <span>Search…</span>
            </button>

            <button
              className={`icon-btn ${tab === 'progress' ? 'active' : ''}`}
              onClick={() => switchTab(tab === 'progress' ? 'home' : 'progress')}
              aria-label="Progress and Atlas"
              title="Progress"
            >
              <BarChart3 size={17} />
            </button>

            <button
              className={`icon-btn ${tab === 'settings' ? 'active' : ''}`}
              onClick={() => switchTab(tab === 'settings' ? 'home' : 'settings')}
              aria-label="Settings"
              title="Settings"
            >
              <Settings size={17} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="app-main">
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
            onStartPractice={() => switchTab('practice')}
            onPracticeCollection={startCollectionPractice}
            onSetKnowledgeLevel={handleSetKnowledgeLevel}
            onPuzzleSolved={handlePuzzleSolved}
          />
        )}

        {tab === 'collection' && activeCollection && (
          <CollectionDetailView
            core={core}
            track={activeCollection}
            userWords={userWords}
            ipaAccent={preferences.ipaAccent}
            onBack={() => window.history.back()}
            onSelectWord={openWord}
            onPracticeCollection={startCollectionPractice}
          />
        )}

        {tab === 'word' && (
          <WordDossierView
            core={core}
            wordId={activeWordId}
            historyList={historyList}
            historyIndex={historyIndex}
            userWords={userWords}
            ipaAccent={preferences.ipaAccent}
            onAccentChange={(acc) => handleUpdatePreferences({ ipaAccent: acc })}
            onSelectWord={openWord}
            onStepHistory={handleStepHistory}
            onJumpHistoryIndex={handleJumpHistoryIndex}
            onSelectRoot={(rid) => openRoot(rid)}
            onSetKnowledgeLevel={handleSetKnowledgeLevel}
            onSurpriseMe={handleSurpriseMe}
            onJumpToIpaLab={handleJumpToIpaLab}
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

        {tab === 'progress' && (
          <ProgressView
            core={core}
            userWords={userWords}
            activity={activity}
            solvedPuzzlesCount={solvedPuzzles.length}
            onSelectRoot={(rid) => openRoot(rid)}
          />
        )}

        {tab === 'settings' && (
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
      </main>

      {/* Mobile PWA 4-Tab Bottom Navigation */}
      <nav className="mobile-nav" aria-label="Mobile navigation">
        <div className="mobile-nav-grid">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = tab === item.id || (item.id === 'home' && tab === 'collection');
            return (
              <button
                key={item.id}
                className={`mobile-tab ${isActive ? 'active' : ''}`}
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

      {/* Universal Search Modal (with Recent History quick-jump) */}
      <SearchModal
        open={searchOpen}
        core={core}
        userWords={userWords}
        recentWords={recentWords}
        onClose={() => setSearchOpen(false)}
        onSelectWord={openWord}
        onSelectRoot={(rid) => openRoot(rid)}
        onSurpriseMe={handleSurpriseMe}
      />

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
