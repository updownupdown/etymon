import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, ChevronDown, Dices, Eye, RefreshCw, RotateCcw } from 'lucide-react';
import type { LexiconCore } from '../lib/lexiconStore';
import { getAvailableKinshipCount, getKinshipPuzzle } from '../lib/kinshipGenerator';
import { GAMES_CATALOG, PLAYABLE_GAMES, type GameId, type GameMeta } from '../lib/gamesCatalog';
import type { GameStageStatus } from '../lib/gameControls';
import { LoadingSpinner } from './LoadingSpinner';

const KinshipPuzzleCard = lazy(() =>
  import('./KinshipPuzzleCard').then((m) => ({ default: m.KinshipPuzzleCard }))
);
const WordForgeGame = lazy(() =>
  import('./WordForgeGame').then((m) => ({ default: m.WordForgeGame }))
);
const IpaSprintGame = lazy(() =>
  import('./IpaSprintGame').then((m) => ({ default: m.IpaSprintGame }))
);
const CognateDetectiveGame = lazy(() =>
  import('./CognateDetectiveGame').then((m) => ({ default: m.CognateDetectiveGame }))
);
const CenturySorterGame = lazy(() =>
  import('./CenturySorterGame').then((m) => ({ default: m.CenturySorterGame }))
);
const RootConnectionsGame = lazy(() =>
  import('./RootConnectionsGame').then((m) => ({ default: m.RootConnectionsGame }))
);
const DoubletMatchmakerGame = lazy(() =>
  import('./DoubletMatchmakerGame').then((m) => ({ default: m.DoubletMatchmakerGame }))
);
const RegisterLadderGame = lazy(() =>
  import('./RegisterLadderGame').then((m) => ({ default: m.RegisterLadderGame }))
);
const LiteralMatchGame = lazy(() =>
  import('./LiteralMatchGame').then((m) => ({ default: m.LiteralMatchGame }))
);

export { GAMES_CATALOG, type GameId, type GameMeta };

interface GamesViewProps {
  core: LexiconCore;
  activeGameId: GameId | null;
  ipaAccent: 'us' | 'uk';
  onSelectGame: (gameId: GameId | null) => void;
  onSelectWord: (wordId: string) => void;
  onSelectRoot: (rootId: string) => void;
}

export const GamesView: React.FC<GamesViewProps> = ({
  core,
  activeGameId,
  ipaAccent,
  onSelectGame,
  onSelectWord,
  onSelectRoot,
}) => {
  const totalKinship = useMemo(() => Math.max(12, getAvailableKinshipCount(core)), [core]);
  const [kinshipIdx, setKinshipIdx] = useState(() => {
    const initialCap = core.isFullLoaded
      ? Math.max(12, getAvailableKinshipCount(core))
      : Math.max(1, core.collections.kinshipPuzzles.length);
    return Math.floor(Math.random() * initialCap);
  });
  const [resetSignal, setResetSignal] = useState(0);
  const [revealSignal, setRevealSignal] = useState(0);
  const [clearSignal, setClearSignal] = useState(0);
  const [canClear, setCanClear] = useState(false);
  const [canReveal, setCanReveal] = useState(false);
  const [showNext, setShowNext] = useState(false);
  const nextHandlerRef = useRef<(() => void) | null>(null);

  const [pickerOpen, setPickerOpen] = useState(false);
  const pickerBtnRef = useRef<HTMLButtonElement | null>(null);
  const pickerMenuRef = useRef<HTMLDivElement | null>(null);
  const [pickerCoords, setPickerCoords] = useState<{ top: number; left: number; width: number } | null>(null);

  useEffect(() => {
    setPickerOpen(false);
    if (!activeGameId) {
      setCanClear(false);
      setCanReveal(false);
      setShowNext(false);
      nextHandlerRef.current = null;
    }
  }, [activeGameId]);

  const handleGameStatus = useCallback((status: GameStageStatus) => {
    setCanClear(Boolean(status.canClear));
    setCanReveal(status.canReveal);
    setShowNext(Boolean(status.solved && status.onNext));
    nextHandlerRef.current = status.onNext ?? null;
  }, []);

  useEffect(() => {
    if (!pickerOpen) return;
    const update = () => {
      const btn = pickerBtnRef.current;
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const vw = window.innerWidth;
      const width = Math.min(280, vw - 24);
      const left = Math.max(12, Math.min(rect.left, vw - width - 12));
      const top = rect.bottom + 8;
      setPickerCoords({ top, left, width });
    };
    update();
    const onDown = (e: MouseEvent | TouchEvent) => {
      const t = e.target as Node | null;
      if (!t) return;
      if (pickerBtnRef.current?.contains(t) || pickerMenuRef.current?.contains(t)) return;
      setPickerOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPickerOpen(false);
    };
    window.addEventListener('resize', update);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', update);
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [pickerOpen]);

  const kinshipPuzzle = useMemo(
    () => getKinshipPuzzle(core, kinshipIdx % totalKinship),
    [core, kinshipIdx, totalKinship]
  );

  const nextRandomKinship = useCallback(() => {
    setKinshipIdx((cur) => {
      if (totalKinship <= 1) return 0;
      let next = Math.floor(Math.random() * totalKinship);
      if (next === cur % totalKinship) next = (cur + 1) % totalKinship;
      return next;
    });
  }, [totalKinship]);

  const handleResetActive = () => {
    if (activeGameId === 'kinship') {
      nextRandomKinship();
    } else {
      setResetSignal((n) => n + 1);
    }
  };

  const openRandomGame = () => {
    const pick = PLAYABLE_GAMES[Math.floor(Math.random() * PLAYABLE_GAMES.length)];
    onSelectGame(pick.id);
  };

  // Dedicated Active Game Stage (#games/<gameId>)
  if (activeGameId) {
    const currentMeta = GAMES_CATALOG.find((g) => g.id === activeGameId) || GAMES_CATALOG[0];
    const CurrentIcon = currentMeta.icon;

    if (currentMeta.paused) {
      return (
        <div className="card view-enter" style={{ padding: '1.6rem', display: 'flex', flexDirection: 'column', gap: '0.8rem', alignItems: 'flex-start' }}>
          <h1 className="ui-heading" style={{ margin: 0, fontSize: '1.4rem' }}>
            {currentMeta.title} is paused
          </h1>
          <p style={{ margin: 0, color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
            It marked some right answers as wrong. It will stay off until its answers have been checked.
          </p>
          <button type="button" className="btn btn-primary" onClick={() => onSelectGame(null)}>
            See the other games
          </button>
        </div>
      );
    }

    return (
      <div className={`game-stage ${showNext ? 'has-footer' : ''}`}>
        {/* Clean Single-Row Game Stage Bar: Game Dropdown (Left) | Clear · Reveal · Refresh Icons (Right) */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            paddingBottom: '0.35rem',
          }}
        >
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem', minWidth: 0 }}>
            <button
              ref={pickerBtnRef}
              type="button"
              onClick={() => setPickerOpen((v) => !v)}
              aria-expanded={pickerOpen}
              aria-label="Switch game"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.34rem 0.58rem',
                marginLeft: '-0.58rem',
                borderRadius: 'var(--radius-sm)',
                background: pickerOpen ? 'var(--bg-subtle)' : 'transparent',
                transition: 'background 140ms ease',
                minWidth: 0,
              }}
            >
              <span style={{ color: currentMeta.accent, display: 'inline-flex', flexShrink: 0 }}>
                <CurrentIcon size={18} />
              </span>
              <span
                className="ui-heading"
                style={{
                  fontSize: '1.18rem',
                  fontWeight: 600,
                  color: 'var(--ink-primary)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {currentMeta.title}
              </span>
              <ChevronDown
                size={18}
                className={`chevron-rot ${pickerOpen ? 'open' : ''}`}
                style={{ color: pickerOpen ? 'var(--accent)' : 'var(--ink-muted)', flexShrink: 0 }}
              />
            </button>
          </div>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem', flexShrink: 0 }}>
            {canClear && (
              <button
                type="button"
                className="bare-icon-btn"
                onClick={() => setClearSignal((n) => n + 1)}
                aria-label="Clear selection"
                title="Clear selection"
                style={{ padding: '0.42rem', color: 'var(--ink-secondary)' }}
              >
                <RotateCcw size={22} />
              </button>
            )}
            {canReveal && (
              <button
                type="button"
                className="bare-icon-btn"
                onClick={() => setRevealSignal((n) => n + 1)}
                aria-label="Reveal answer"
                title="Reveal answer"
                style={{ padding: '0.42rem', color: 'var(--ink-secondary)' }}
              >
                <Eye size={22} />
              </button>
            )}
            <button
              type="button"
              className="bare-icon-btn"
              onClick={handleResetActive}
              aria-label="New puzzle"
              title="New random puzzle"
              style={{ padding: '0.42rem', marginRight: '-0.42rem', color: 'var(--ink-secondary)' }}
            >
              <RefreshCw size={22} />
            </button>
          </div>
        </div>

        {/* Custom Game Switcher Dropdown — constant font-weight 500 to prevent 1px shift */}
        {pickerOpen && pickerCoords &&
          createPortal(
            <div
              ref={pickerMenuRef}
              role="menu"
              aria-label="Choose a game"
              style={{
                position: 'fixed',
                top: `${pickerCoords.top}px`,
                left: `${pickerCoords.left}px`,
                width: `${pickerCoords.width}px`,
                zIndex: 95,
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-strong)',
                borderRadius: 'var(--radius-lg)',
                boxShadow: 'var(--shadow-lg)',
                padding: '0.45rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.18rem',
              }}
            >
              {PLAYABLE_GAMES.map((g) => {
                const Icon = g.icon;
                const active = g.id === activeGameId;
                return (
                  <button
                    key={g.id}
                    role="menuitem"
                    type="button"
                    onClick={() => {
                      setPickerOpen(false);
                      onSelectGame(g.id);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.62rem',
                      padding: '0.56rem 0.68rem',
                      borderRadius: 'var(--radius-sm)',
                      background: active ? g.soft : 'transparent',
                      color: active ? g.accent : 'var(--ink-primary)',
                      fontSize: '0.94rem',
                      fontWeight: 500,
                      textAlign: 'left',
                    }}
                  >
                    <span style={{ color: g.accent, display: 'inline-flex', flexShrink: 0 }}>
                      <Icon size={16} />
                    </span>
                    <span>{g.title}</span>
                  </button>
                );
              })}
            </div>,
            document.body
          )}

        {/* Vertically Centered Game Board */}
        <div className="game-stage-center view-enter">
          <Suspense
            fallback={
              <div className="card" style={{ padding: '2rem' }}>
                <LoadingSpinner size={30} minHeight="180px" label="Loading game" />
              </div>
            }
          >
            {activeGameId === 'kinship' &&
              (kinshipPuzzle ? (
                <KinshipPuzzleCard
                  puzzle={kinshipPuzzle}
                  onNextPuzzle={nextRandomKinship}
                  onSelectWord={onSelectWord}
                  clearSignal={clearSignal}
                  revealSignal={revealSignal}
                  onStatusChange={handleGameStatus}
                  hideHeader
                  stickyFooter
                />
              ) : (
                <div className="card" style={{ padding: '2rem' }}>
                  <LoadingSpinner size={30} minHeight="180px" label="Loading root puzzle" />
                </div>
              ))}

            {activeGameId === 'forge' && (
              <WordForgeGame
                core={core}
                onSelectWord={onSelectWord}
                resetSignal={resetSignal}
                clearSignal={clearSignal}
                revealSignal={revealSignal}
                onStatusChange={handleGameStatus}
                hideHeader
                stickyFooter
              />
            )}

            {activeGameId === 'connections' && (
              <RootConnectionsGame
                core={core}
                onSelectWord={onSelectWord}
                onSelectRoot={onSelectRoot}
                resetSignal={resetSignal}
                clearSignal={clearSignal}
                revealSignal={revealSignal}
                onStatusChange={handleGameStatus}
                hideHeader
                stickyFooter
              />
            )}

            {activeGameId === 'cognates' && (
              <CognateDetectiveGame
                onSelectWord={onSelectWord}
                resetSignal={resetSignal}
                revealSignal={revealSignal}
                onStatusChange={handleGameStatus}
                hideHeader
                stickyFooter
              />
            )}

            {activeGameId === 'century' && (
              <CenturySorterGame
                core={core}
                onSelectWord={onSelectWord}
                resetSignal={resetSignal}
                revealSignal={revealSignal}
                onStatusChange={handleGameStatus}
                hideHeader
                stickyFooter
              />
            )}

            {activeGameId === 'doublets' && (
              <DoubletMatchmakerGame
                onSelectWord={onSelectWord}
                resetSignal={resetSignal}
                clearSignal={clearSignal}
                revealSignal={revealSignal}
                onStatusChange={handleGameStatus}
                hideHeader
                stickyFooter
              />
            )}

            {activeGameId === 'registers' && (
              <RegisterLadderGame
                onSelectWord={onSelectWord}
                resetSignal={resetSignal}
                clearSignal={clearSignal}
                revealSignal={revealSignal}
                onStatusChange={handleGameStatus}
                hideHeader
                stickyFooter
              />
            )}

            {activeGameId === 'literal' && (
              <LiteralMatchGame
                core={core}
                onSelectWord={onSelectWord}
                resetSignal={resetSignal}
                clearSignal={clearSignal}
                revealSignal={revealSignal}
                onStatusChange={handleGameStatus}
                hideHeader
                stickyFooter
              />
            )}

            {activeGameId === 'ipa' && (
              <IpaSprintGame
                core={core}
                ipaAccent={ipaAccent}
                onSelectWord={onSelectWord}
                resetSignal={resetSignal}
                onStatusChange={handleGameStatus}
                hideHeader
              />
            )}
          </Suspense>
        </div>

        {/* Sticky Footer Bar for Next */}
        {showNext && (
          <div className="game-action-bar">
            <button
              type="button"
              className="btn btn-primary game-next-btn"
              onClick={() => nextHandlerRef.current?.()}
              style={{ width: '100%' }}
            >
              Next <ArrowRight size={17} />
            </button>
          </div>
        )}
      </div>
    );
  }

  // Games Hub Lobby (#games)
  return (
    <div className="view-enter" style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '0.85rem' }}>
        <div>
          <h1 className="ui-heading" style={{ margin: 0, fontSize: '1.9rem' }}>
            Word Games
          </h1>
          <div style={{ fontSize: '0.94rem', color: 'var(--ink-secondary)', marginTop: '0.28rem' }}>
            Quick puzzles about where words come from and how they sound.
          </div>
        </div>

        <button
          type="button"
          onClick={openRandomGame}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.42rem',
            fontSize: '0.9rem',
            fontWeight: 500,
            color: 'var(--ink-muted)',
            padding: '0.35rem 0.2rem',
          }}
        >
          <Dices size={16} />
          <span>Play a random game</span>
        </button>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))',
          gap: '1rem',
        }}
      >
        {PLAYABLE_GAMES.map((g) => {
          const Icon = g.icon;
          return (
            <button
              key={g.id}
              type="button"
              className="card-interactive"
              onClick={() => onSelectGame(g.id)}
              style={{
                padding: '1.35rem 1.45rem',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '0.95rem',
                textAlign: 'left',
                cursor: 'pointer',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.62rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                  <span
                    style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: 'var(--radius-sm)',
                      background: g.soft,
                      color: g.accent,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Icon size={19} />
                  </span>
                  <span className="ui-heading" style={{ fontSize: '1.16rem', fontWeight: 700, color: 'var(--ink-primary)' }}>
                    {g.title}
                  </span>
                </div>
                <div style={{ fontSize: '0.92rem', color: 'var(--ink-secondary)', lineHeight: 1.52 }}>
                  {g.tagline}
                </div>
              </div>

              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  fontSize: '0.88rem',
                  fontWeight: 600,
                  color: g.accent,
                }}
              >
                Play <ArrowRight size={15} />
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
