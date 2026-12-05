import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Compass,
  Download,
  GitBranch,
  GraduationCap,
  Map as MapIcon,
  Moon,
  Search,
  Sparkles,
  Sun,
} from 'lucide-react';
import type { CuratedTrack } from './types/lexicon';
import type {
  DailyActivity,
  MasteryStatus,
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
  setWordMasteryRecord,
  type Grade,
} from './lib/userDb';
import { SearchModal } from './components/SearchModal';
import { TodayView } from './components/TodayView';
import { WordDossierView } from './components/WordDossierView';
import { RootsBrowserView } from './components/RootsBrowserView';
import { PracticeView } from './components/PracticeView';
import { AtlasAndLabView } from './components/AtlasAndLabView';

type TabId = 'today' | 'explore' | 'roots' | 'practice' | 'atlas';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const BASE = import.meta.env.BASE_URL.endsWith('/')
  ? import.meta.env.BASE_URL
  : `${import.meta.env.BASE_URL}/`;

export function App() {
  const [core, setCore] = useState<LexiconCore | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [tab, setTab] = useState<TabId>('today');
  const [activeWordId, setActiveWordId] = useState<string>('perspicacious');
  const [selectedRootId, setSelectedRootId] = useState<string | null>(null);
  const [atlasSubTab, setAtlasSubTab] = useState<'atlas' | 'ipa' | 'settings'>('atlas');
  const [ipaFocusSymbol, setIpaFocusSymbol] = useState<string | null>(null);

  const [trail, setTrail] = useState<string[]>(['perspicacious']);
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
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // Load core lexicon & user IndexedDB state
  const hydrateUser = useCallback(async () => {
    const state = await loadAllUserState();
    setUserWords(state.words);
    setActivity(state.activity);
    setSolvedPuzzles(state.solvedPuzzles);
    setRecentWords(state.recentWords);
    setPreferences(state.preferences);
  }, []);

  useEffect(() => {
    loadLexiconCore()
      .then((c) => {
        setCore(c);
        const daily = getDailyWordId(c);
        // Check URL hash for deep link
        const hash = window.location.hash.replace(/^#/, '');
        if (hash.startsWith('word/')) {
          const wid = decodeURIComponent(hash.slice(5)).toLowerCase();
          if (c.indexMap.has(wid)) {
            setActiveWordId(wid);
            setTrail([wid]);
            setTab('explore');
            return;
          }
        } else if (hash.startsWith('root/')) {
          const rid = decodeURIComponent(hash.slice(5));
          if (c.rootMap.has(rid)) {
            setSelectedRootId(rid);
            setTab('roots');
            return;
          }
        }
        if (daily && c.indexMap.has(daily)) {
          setActiveWordId(daily);
          setTrail([daily]);
        }
      })
      .catch((err) => setLoadError(err instanceof Error ? err.message : String(err)));

    hydrateUser();
  }, [hydrateUser]);

  // Apply theme to <html data-theme="..."> & localStorage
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

  // Global keyboard shortcut: Cmd/Ctrl+K or '/' to open search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (
        e.key === '/' &&
        !searchOpen &&
        !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
      ) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [searchOpen]);

  // Capture PWA install prompt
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

  // Navigation Handlers
  const openWord = useCallback((wordId: string) => {
    const wid = wordId.toLowerCase();
    setActiveWordId(wid);
    setTab('explore');
    window.history.replaceState(null, '', `#word/${encodeURIComponent(wid)}`);
    setTrail((prev) => [wid, ...prev.filter((x) => x !== wid)].slice(0, 12));
    setRecentWords((prev) => {
      const next = [wid, ...prev.filter((x) => x !== wid)].slice(0, 24);
      saveMeta('recentWords', next);
      return next;
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openRoot = useCallback((rootId: string | null) => {
    setSelectedRootId(rootId);
    setTab('roots');
    if (rootId) {
      window.history.replaceState(null, '', `#root/${encodeURIComponent(rootId)}`);
    } else {
      window.history.replaceState(null, '', '#roots');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSurpriseMe = useCallback(() => {
    if (!core) return;
    const next = pickRandomFascinatingWord(core, activeWordId);
    if (next) openWord(next);
  }, [core, activeWordId, openWord]);

  // User Data Mutations
  const handleUpdatePreferences = useCallback((patch: Partial<UserPreferences>) => {
    setPreferences((prev) => {
      const next = { ...prev, ...patch };
      saveMeta('preferences', next);
      return next;
    });
  }, []);

  const handleSetStatus = useCallback(
    async (wordId: string, status: MasteryStatus) => {
      const existing = userWords[wordId];
      if (status === 'undiscovered') {
        if (existing?.note) {
          const updated: UserWordRecord = { ...existing, status: 'undiscovered' };
          setUserWords((prev) => ({ ...prev, [wordId]: updated }));
          await saveWordRecord(updated);
        } else {
          setUserWords((prev) => {
            const next = { ...prev };
            delete next[wordId];
            return next;
          });
          await deleteWordRecord(wordId);
        }
        showToast(`Removed “${wordId}” from study deck`);
        return;
      }

      const updated = setWordMasteryRecord(wordId, status, existing);
      setUserWords((prev) => ({ ...prev, [wordId]: updated }));
      await saveWordRecord(updated);

      if (!existing || existing.status === 'undiscovered') {
        const act = await recordActivityDelta({ wordsDiscovered: 1 });
        setActivity((prev) => ({ ...prev, [act.date]: act }));
      }
      showToast(
        status === 'mastered'
          ? `Illuminated “${wordId}” as Mastered`
          : `Added “${wordId}” to your FSRS Study Deck`
      );
    },
    [userWords, showToast]
  );

  const handleSaveNote = useCallback(
    async (wordId: string, note: string) => {
      const existing = userWords[wordId];
      const updated: UserWordRecord = existing
        ? { ...existing, note }
        : {
            wordId,
            status: 'undiscovered',
            note,
            addedAt: Date.now(),
            reviewCount: 0,
            lapses: 0,
          };
      setUserWords((prev) => ({ ...prev, [wordId]: updated }));
      await saveWordRecord(updated);
      showToast('Personal note saved locally');
    },
    [userWords, showToast]
  );

  const handleBatchAddToDeck = useCallback(
    async (wordIds: string[], label: string) => {
      const toAdd = wordIds.filter((id) => !userWords[id] || userWords[id].status === 'undiscovered').slice(0, 5);
      if (toAdd.length === 0) {
        showToast(`All words from ${label} are already in your lexicon!`);
        return;
      }
      const nextMap = { ...userWords };
      for (const wid of toAdd) {
        const rec = createLearningRecord(wid, nextMap[wid]);
        nextMap[wid] = rec;
        await saveWordRecord(rec);
      }
      setUserWords(nextMap);
      const act = await recordActivityDelta({ wordsDiscovered: toAdd.length });
      setActivity((prev) => ({ ...prev, [act.date]: act }));
      showToast(`Added ${toAdd.length} words from ${label} to your Study Deck`);
    },
    [userWords, showToast]
  );

  const handleAddTrackToDeck = useCallback(
    (track: CuratedTrack) => {
      handleBatchAddToDeck(track.wordIds, `“${track.title}”`);
    },
    [handleBatchAddToDeck]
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
      showToast('Root Kinship solved! Constellation intuition +1');
    },
    [solvedPuzzles, showToast]
  );

  const handleJumpToIpaLab = useCallback((symbol: string) => {
    setIpaFocusSymbol(symbol);
    setAtlasSubTab('ipa');
    setTab('atlas');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const dueCount = useMemo(() => {
    const now = Date.now();
    return Object.values(userWords).filter((r) => isRecordDue(r, now)).length;
  }, [userWords]);

  const streak = useMemo(() => computeStreak(activity), [activity]);

  const switchTab = useCallback(
    (next: TabId) => {
      if (next === 'atlas') setAtlasSubTab('atlas');
      setTab(next);
      if (next === 'today') {
        window.history.replaceState(null, '', '#');
      } else if (next === 'explore') {
        window.history.replaceState(null, '', `#word/${encodeURIComponent(activeWordId)}`);
      } else if (next === 'roots') {
        window.history.replaceState(
          null,
          '',
          selectedRootId ? `#root/${encodeURIComponent(selectedRootId)}` : '#roots'
        );
      } else {
        window.history.replaceState(null, '', `#${next}`);
      }
    },
    [activeWordId, selectedRootId]
  );

  if (loadError) {
    return (
      <div style={{ maxWidth: '520px', margin: '15vh auto', padding: '2rem', textAlign: 'center' }} className="card">
        <h1 className="serif">Could not load Etyma lexicon</h1>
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
        <img src={`${BASE}favicon.svg`} alt="Etyma" style={{ width: 52, height: 52, borderRadius: 14 }} />
        <div className="serif" style={{ fontSize: '1.6rem', fontWeight: 700 }}>Etyma</div>
        <div style={{ fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
          Opening lexicon &amp; root constellations…
        </div>
      </div>
    );
  }

  const navItems: { id: TabId; label: string; icon: React.ComponentType<{ size?: number }>; badge?: number }[] = [
    { id: 'today', label: 'Today', icon: Sparkles },
    { id: 'explore', label: 'Explore', icon: Compass },
    { id: 'roots', label: 'Roots', icon: GitBranch },
    { id: 'practice', label: 'Practice', icon: GraduationCap, badge: dueCount > 0 ? dueCount : undefined },
    { id: 'atlas', label: 'Atlas', icon: MapIcon },
  ];

  return (
    <>
      {/* Top Header */}
      <header className="app-header">
        <div className="header-inner">
          <button
            className="brand-btn"
            onClick={() => switchTab('today')}
            aria-label="Etyma Home"
          >
            <img src={`${BASE}favicon.svg`} alt="" className="brand-mark" />
            <span className="brand-name">Etyma</span>
          </button>

          {/* Desktop Center Navigation */}
          <nav className="desktop-nav" aria-label="Main navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  className={`nav-pill ${tab === item.id ? 'active' : ''}`}
                  onClick={() => switchTab(item.id)}
                >
                  <Icon size={15} />
                  <span>{item.label}</span>
                  {item.badge !== undefined && <span className="nav-badge">{item.badge}</span>}
                </button>
              );
            })}
          </nav>

          {/* Header Actions */}
          <div className="header-actions">
            <button
              className="search-trigger"
              onClick={() => setSearchOpen(true)}
              aria-label="Search words, roots, or IPA"
            >
              <Search size={15} />
              <span>Search…</span>
              <span className="kbd-hint">/</span>
            </button>

            {installPrompt && (
              <button
                className="btn btn-teal btn-sm"
                onClick={handleInstallPwa}
                title="Install Etyma as an app"
              >
                <Download size={14} />
                Install
              </button>
            )}

            <button
              className="icon-btn"
              onClick={() =>
                handleUpdatePreferences({ theme: effectiveDark ? 'light' : 'dark' })
              }
              aria-label={effectiveDark ? 'Switch to light theme' : 'Switch to dark theme'}
              title={effectiveDark ? 'Switch to Archival Ivory' : 'Switch to Midnight Folio'}
            >
              {effectiveDark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="app-main">
        {tab === 'today' && (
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
            onStartPractice={() => setTab('practice')}
            onSetStatus={handleSetStatus}
            onAddTrackToDeck={handleAddTrackToDeck}
            onPuzzleSolved={handlePuzzleSolved}
          />
        )}

        {tab === 'explore' && (
          <WordDossierView
            core={core}
            wordId={activeWordId}
            trail={trail}
            userWords={userWords}
            ipaAccent={preferences.ipaAccent}
            onAccentChange={(acc) => handleUpdatePreferences({ ipaAccent: acc })}
            onSelectWord={openWord}
            onSelectRoot={(rid) => openRoot(rid)}
            onSetStatus={handleSetStatus}
            onSaveNote={handleSaveNote}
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
            onBatchAddToDeck={handleBatchAddToDeck}
          />
        )}

        {tab === 'practice' && (
          <PracticeView
            core={core}
            userWords={userWords}
            practiceMode={preferences.practiceMode}
            ipaAccent={preferences.ipaAccent}
            onModeChange={(mode: PracticeMode) => handleUpdatePreferences({ practiceMode: mode })}
            onRateCard={handleRateCard}
            onSelectWord={openWord}
            onAddTrackToDeck={handleAddTrackToDeck}
          />
        )}

        {tab === 'atlas' && (
          <AtlasAndLabView
            core={core}
            userWords={userWords}
            activity={activity}
            solvedPuzzlesCount={solvedPuzzles.length}
            preferences={preferences}
            initialSubTab={atlasSubTab}
            initialIpaSymbol={ipaFocusSymbol}
            onUpdatePreferences={handleUpdatePreferences}
            onSelectWord={openWord}
            onSelectRoot={(rid) => openRoot(rid)}
            onImportComplete={hydrateUser}
            onToast={showToast}
          />
        )}
      </main>

      {/* Mobile PWA Bottom Navigation */}
      <nav className="mobile-nav" aria-label="Mobile navigation">
        <div className="mobile-nav-grid">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className={`mobile-tab ${tab === item.id ? 'active' : ''}`}
                onClick={() => switchTab(item.id)}
              >
                <Icon size={19} />
                <span>{item.label}</span>
                {item.badge !== undefined && <span className="mobile-tab-dot">{item.badge}</span>}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Universal Search Modal */}
      <SearchModal
        open={searchOpen}
        core={core}
        userWords={userWords}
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
