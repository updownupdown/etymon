import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AudioLines,
  BookOpen,
  Compass,
  Download,
  GitBranch,
  GraduationCap,
  Home,
  Map as MapIcon,
  Moon,
  Search,
  Settings,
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
import { IpaLabView } from './components/IpaLabView';
import { PracticeView } from './components/PracticeView';
import { ProgressView } from './components/ProgressView';
import { SettingsView } from './components/SettingsView';
import { CollectionDetailView } from './components/CollectionDetailView';

type TabId = 'home' | 'explore' | 'practice' | 'progress' | 'settings' | 'collection';
type ExploreSubTab = 'word' | 'roots' | 'ipa';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const BASE = import.meta.env.BASE_URL.endsWith('/')
  ? import.meta.env.BASE_URL
  : `${import.meta.env.BASE_URL}/`;

function pushHash(hash: string) {
  const normalized = hash.startsWith('#') ? hash : `#${hash}`;
  if (window.location.hash !== normalized) {
    window.history.pushState(null, '', normalized);
  }
}

export function App() {
  const [core, setCore] = useState<LexiconCore | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [tab, setTab] = useState<TabId>('home');
  const [exploreSub, setExploreSub] = useState<ExploreSubTab>('word');
  const [activeWordId, setActiveWordId] = useState<string>('perspicacious');
  const [selectedRootId, setSelectedRootId] = useState<string | null>(null);
  const [selectedCollectionId, setSelectedCollectionId] = useState<string | null>(null);
  const [ipaFocusSymbol, setIpaFocusSymbol] = useState<string | null>(null);

  // Chronological word history (older on left, newer on right) with pointer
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
    const t = setTimeout(() => setToast(null), 3000);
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

  // Sync React view state from window.location.hash (enables seamless Browser & PWA Back/Forward!)
  const applyLocationHash = useCallback((c: LexiconCore) => {
    const hash = window.location.hash.replace(/^#/, '');
    if (hash.startsWith('word/')) {
      const wid = decodeURIComponent(hash.slice(5)).toLowerCase();
      if (c.indexMap.has(wid)) {
        setActiveWordId(wid);
        setExploreSub('word');
        setTab('explore');
        return;
      }
    } else if (hash.startsWith('root/')) {
      const rid = decodeURIComponent(hash.slice(5));
      if (c.rootMap.has(rid)) {
        setSelectedRootId(rid);
        setExploreSub('roots');
        setTab('explore');
        return;
      }
    } else if (hash.startsWith('collection/')) {
      const cid = decodeURIComponent(hash.slice(11));
      if (c.collections.tracks.some((t) => t.id === cid)) {
        setSelectedCollectionId(cid);
        setTab('collection');
        return;
      }
    } else if (hash === 'roots') {
      setSelectedRootId(null);
      setExploreSub('roots');
      setTab('explore');
      return;
    } else if (hash === 'ipa') {
      setExploreSub('ipa');
      setTab('explore');
      return;
    } else if (hash === 'practice') {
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

  // Silent global search shortcut (listed in Settings)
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

  // Navigation Handlers — ALL push to browser history so Back/Forward work seamlessly!
  const openWord = useCallback((wordId: string) => {
    const wid = wordId.toLowerCase();
    setActiveWordId(wid);
    setExploreSub('word');
    setTab('explore');
    pushHash(`word/${encodeURIComponent(wid)}`);

    // Append chronologically (older on left -> newer on right)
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
  }, [historyIndex]);

  const handleStepHistory = useCallback(
    (delta: -1 | 1) => {
      const nextIdx = historyIndex + delta;
      if (nextIdx < 0 || nextIdx >= historyList.length) return;
      const wid = historyList[nextIdx];
      setHistoryIndex(nextIdx);
      setActiveWordId(wid);
      setExploreSub('word');
      setTab('explore');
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
      setExploreSub('word');
      setTab('explore');
      pushHash(`word/${encodeURIComponent(wid)}`);
    },
    [historyList]
  );

  const openRoot = useCallback((rootId: string | null) => {
    setSelectedRootId(rootId);
    setExploreSub('roots');
    setTab('explore');
    pushHash(rootId ? `root/${encodeURIComponent(rootId)}` : 'roots');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openCollection = useCallback((trackId: string) => {
    setSelectedCollectionId(trackId);
    setTab('collection');
    pushHash(`collection/${encodeURIComponent(trackId)}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSurpriseMe = useCallback(() => {
    if (!core) return;
    const next = pickRandomFascinatingWord(core, activeWordId);
    if (next) openWord(next);
  }, [core, activeWordId, openWord]);

  const switchTab = useCallback(
    (next: TabId) => {
      setTab(next);
      if (next === 'home') {
        pushHash('');
      } else if (next === 'explore') {
        if (exploreSub === 'word') {
          pushHash(`word/${encodeURIComponent(activeWordId)}`);
        } else if (exploreSub === 'roots') {
          pushHash(selectedRootId ? `root/${encodeURIComponent(selectedRootId)}` : 'roots');
        } else {
          pushHash('ipa');
        }
      } else if (next === 'collection' && selectedCollectionId) {
        pushHash(`collection/${encodeURIComponent(selectedCollectionId)}`);
      } else {
        pushHash(next);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [activeWordId, selectedRootId, selectedCollectionId, exploreSub]
  );

  const switchExploreSub = useCallback(
    (sub: ExploreSubTab) => {
      setExploreSub(sub);
      setTab('explore');
      if (sub === 'word') {
        pushHash(`word/${encodeURIComponent(activeWordId)}`);
      } else if (sub === 'roots') {
        pushHash(selectedRootId ? `root/${encodeURIComponent(selectedRootId)}` : 'roots');
      } else {
        pushHash('ipa');
      }
    },
    [activeWordId, selectedRootId]
  );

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
        showToast(`Removed “${wordId}” from practice`);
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
          ? `Marked “${wordId}” as Mastered`
          : `Added “${wordId}” to Practice`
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
      showToast('Note saved locally');
    },
    [userWords, showToast]
  );

  const handleBatchAddToDeck = useCallback(
    async (wordIds: string[], label: string) => {
      const toAdd = wordIds.filter((id) => !userWords[id] || userWords[id].status === 'undiscovered').slice(0, 5);
      if (toAdd.length === 0) {
        showToast(`All words from ${label} are already in your deck!`);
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
      showToast(`Added ${toAdd.length} words from ${label} to Practice`);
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
      showToast('Root Kinship solved!');
    },
    [solvedPuzzles, showToast]
  );

  const handleJumpToIpaLab = useCallback((symbol: string) => {
    setIpaFocusSymbol(symbol);
    setExploreSub('ipa');
    setTab('explore');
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

  const navItems: { id: 'home' | 'explore' | 'practice' | 'progress'; label: string; icon: React.ComponentType<{ size?: number }>; badge?: number }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'explore', label: 'Explore', icon: Compass },
    { id: 'practice', label: 'Practice', icon: GraduationCap, badge: dueCount > 0 ? dueCount : undefined },
    { id: 'progress', label: 'Progress', icon: MapIcon },
  ];

  return (
    <>
      {/* Top Header */}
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

          {/* Desktop 4-Tab Primary Nav */}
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

          {/* Header Actions */}
          <div className="header-actions">
            <button
              className="search-trigger"
              onClick={() => setSearchOpen(true)}
              aria-label="Search words, roots, or IPA"
            >
              <Search size={16} />
              <span>Search…</span>
            </button>

            {installPrompt && (
              <button
                className="btn btn-teal btn-sm"
                onClick={handleInstallPwa}
                title="Install Etyma as an app"
              >
                <Download size={15} />
                Install
              </button>
            )}

            <button
              className="icon-btn"
              onClick={() =>
                handleUpdatePreferences({ theme: effectiveDark ? 'light' : 'dark' })
              }
              aria-label={effectiveDark ? 'Switch to light theme' : 'Switch to dark theme'}
              title={effectiveDark ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              {effectiveDark ? <Sun size={17} /> : <Moon size={17} />}
            </button>

            <button
              className={`icon-btn ${tab === 'settings' ? 'active' : ''}`}
              onClick={() => switchTab(tab === 'settings' ? 'home' : 'settings')}
              aria-label="Settings and keyboard shortcuts"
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
            onSetStatus={handleSetStatus}
            onAddTrackToDeck={handleAddTrackToDeck}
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
            onAddTrackToDeck={handleAddTrackToDeck}
          />
        )}

        {tab === 'explore' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div className="segmented-bar" role="tablist" aria-label="Explore mode">
                <button
                  className={`segmented-btn ${exploreSub === 'word' ? 'active' : ''}`}
                  onClick={() => switchExploreSub('word')}
                >
                  <BookOpen size={15} /> Word
                </button>
                <button
                  className={`segmented-btn ${exploreSub === 'roots' ? 'active' : ''}`}
                  onClick={() => switchExploreSub('roots')}
                >
                  <GitBranch size={15} /> Roots
                </button>
                <button
                  className={`segmented-btn ${exploreSub === 'ipa' ? 'active' : ''}`}
                  onClick={() => switchExploreSub('ipa')}
                >
                  <AudioLines size={15} /> IPA Chart
                </button>
              </div>
            </div>

            {exploreSub === 'word' && (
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
                onSetStatus={handleSetStatus}
                onSaveNote={handleSaveNote}
                onSurpriseMe={handleSurpriseMe}
                onJumpToIpaLab={handleJumpToIpaLab}
              />
            )}

            {exploreSub === 'roots' && (
              <RootsBrowserView
                core={core}
                selectedRootId={selectedRootId}
                userWords={userWords}
                onSelectRoot={openRoot}
                onSelectWord={openWord}
                onBatchAddToDeck={handleBatchAddToDeck}
              />
            )}

            {exploreSub === 'ipa' && (
              <IpaLabView
                core={core}
                initialSymbol={ipaFocusSymbol}
                ipaAccent={preferences.ipaAccent}
                onSelectWord={openWord}
              />
            )}
          </div>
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
