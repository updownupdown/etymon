import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Layers, RefreshCw } from 'lucide-react';
import type { GameStageStatus } from '../lib/gameControls';
import { useGameAdvance } from '../lib/useSwipe';
import setsJson from '../data/games/register-ladder.json';

interface RegisterSet {
  concept: string;
  germanic: string;
  /** Came into English through French, wherever French had it from. */
  french: string;
  /** Taken from Latin with no French in between. */
  latin: string;
  note: string;
}

/** Written by hand, each road confirmed in two dictionaries; scripts/check_games.py guards the file. */
const REGISTER_SETS: RegisterSet[] = setsJson.sets;

type SlotKey = 'germanic' | 'french' | 'latin';

function seededShuffle<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let s = (seed * 2654435761 + 19) >>> 0;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (Math.imul(s ^ (s >>> 15), 2246822507) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildDeck(len: number): number[] {
  const arr = Array.from({ length: len }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const SLOTS: { key: SlotKey; label: string; color: string; bg: string }[] = [
  { key: 'germanic', label: 'Germanic', color: 'var(--origin-germanic)', bg: 'var(--origin-germanic-soft)' },
  { key: 'french', label: 'Through French', color: 'var(--origin-french)', bg: 'var(--origin-french-soft)' },
  { key: 'latin', label: 'Straight from Latin', color: 'var(--origin-latin)', bg: 'var(--origin-latin-soft)' },
];

interface RegisterLadderGameProps {
  onSelectWord: (wordId: string) => void;
  onOpenGames?: () => void;
  hideHeader?: boolean;
  stickyFooter?: boolean;
  resetSignal?: number;
  clearSignal?: number;
  revealSignal?: number;
  onStatusChange?: (status: GameStageStatus) => void;
}

export const RegisterLadderGame: React.FC<RegisterLadderGameProps> = ({
  onSelectWord,
  onOpenGames,
  hideHeader = false,
  stickyFooter = false,
  resetSignal = 0,
  clearSignal = 0,
  revealSignal = 0,
  onStatusChange,
}) => {
  const deckRef = useRef<number[]>(buildDeck(REGISTER_SETS.length));
  const [idx, setIdx] = useState<number>(() => deckRef.current.pop() ?? 0);
  const [slots, setSlots] = useState<Partial<Record<SlotKey, string>>>({});
  const [solved, setSolved] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const lastResetRef = useRef(resetSignal);
  const lastClearRef = useRef(clearSignal);
  const lastRevealRef = useRef(revealSignal);

  const triplet = REGISTER_SETS[idx % REGISTER_SETS.length];
  const poolWords = useMemo(
    () => seededShuffle([triplet.germanic, triplet.french, triplet.latin], idx + 11),
    [triplet, idx]
  );

  const placedCount = SLOTS.filter((s) => Boolean(slots[s.key])).length;
  const isWrongFull = !solved && placedCount === 3;

  const handleNext = useCallback(() => {
    setIdx((cur) => {
      if (deckRef.current.length === 0) deckRef.current = buildDeck(REGISTER_SETS.length);
      let next = deckRef.current.pop() ?? 0;
      if (next === cur && REGISTER_SETS.length > 1) {
        if (deckRef.current.length === 0) deckRef.current = buildDeck(REGISTER_SETS.length);
        next = deckRef.current.pop() ?? ((cur + 1) % REGISTER_SETS.length);
      }
      return next;
    });
    setSlots({});
    setSolved(false);
    setRevealed(false);
  }, []);

  const handleReveal = useCallback(() => {
    setSlots({
      germanic: triplet.germanic,
      french: triplet.french,
      latin: triplet.latin,
    });
    setSolved(true);
    setRevealed(true);
  }, [triplet]);

  useEffect(() => {
    if (resetSignal !== lastResetRef.current) {
      lastResetRef.current = resetSignal;
      handleNext();
    }
  }, [resetSignal, handleNext]);

  useEffect(() => {
    if (clearSignal !== lastClearRef.current) {
      lastClearRef.current = clearSignal;
      if (!solved) setSlots({});
    }
  }, [clearSignal, solved]);

  useEffect(() => {
    if (revealSignal !== lastRevealRef.current) {
      lastRevealRef.current = revealSignal;
      if (!solved) handleReveal();
    }
  }, [revealSignal, solved, handleReveal]);

  useEffect(() => {
    onStatusChange?.({
      canClear: !solved && placedCount > 0,
      canReveal: !solved,
      solved,
      onNext: handleNext,
    });
  }, [onStatusChange, solved, placedCount, handleNext]);

  const placeWord = (w: string) => {
    if (solved) return;
    if (Object.values(slots).includes(w)) return;
    const nextSlot = SLOTS.find((s) => !slots[s.key]);
    if (!nextSlot) return;
    const next = { ...slots, [nextSlot.key]: w };
    setSlots(next);
    if (
      next.germanic === triplet.germanic &&
      next.french === triplet.french &&
      next.latin === triplet.latin
    ) {
      setSolved(true);
    }
  };

  const clearSlot = (key: SlotKey) => {
    if (solved) {
      const w = slots[key];
      if (w) onSelectWord(w);
      return;
    }
    setSlots((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const advanceSwipe = useGameAdvance(solved, handleNext);

  return (
    <div
      className="card"
      {...advanceSwipe.bindings}
      style={{
        padding: '1.45rem 1.55rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '1rem',
        transform: advanceSwipe.offsetX ? `translateX(${advanceSwipe.offsetX}px)` : undefined,
        transition: advanceSwipe.isDragging ? 'none' : 'transform 180ms var(--ease-smooth)',
      }}
    >
      {!hideHeader && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <Layers size={15} style={{ color: 'var(--origin-french)' }} />
            <span className="eyebrow" style={{ color: 'var(--origin-french)' }}>Register Ladder</span>
          </div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            {onOpenGames && (
              <button
                onClick={onOpenGames}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.82rem', fontWeight: 600, color: 'var(--accent)' }}
              >
                All games <ArrowRight size={14} />
              </button>
            )}
            <button className="bare-icon-btn" onClick={handleNext} aria-label="New triplet" title="New random triplet">
              <RefreshCw size={17} />
            </button>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
        <p className="game-instruction">Sort by the road each word took into English</p>
        <div style={{ fontSize: '1.05rem', fontWeight: 500, color: 'var(--ink-primary)' }}>
          “{triplet.concept}”
        </div>
      </div>

      {/* 3 Register Slots */}
      <div
        className={solved && !revealed ? 'win-glow' : undefined}
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 165px), 1fr))',
          gap: '0.55rem',
          borderRadius: 'var(--radius-md)',
        }}
      >
        {SLOTS.map((s) => {
          const val = slots[s.key];
          return (
            <button
              key={s.key}
              type="button"
              onClick={() => clearSlot(s.key)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                gap: '0.22rem',
                padding: '0.8rem 0.9rem',
                borderRadius: 'var(--radius-md)',
                background: isWrongFull ? 'var(--accent-amber-soft)' : val ? s.bg : 'var(--bg-subtle)',
                border: `1.5px ${val ? 'solid' : 'dashed'} ${
                  isWrongFull ? 'var(--accent-amber)' : val ? s.color : 'var(--border-strong)'
                }`,
                color: isWrongFull ? 'var(--accent-amber)' : val ? s.color : 'var(--ink-muted)',
                textAlign: 'left',
                transition: 'all 140ms ease',
              }}
            >
              <span style={{ fontSize: '0.68rem', fontWeight: 600, letterSpacing: '0.07em', textTransform: 'uppercase', opacity: 0.9 }}>
                {s.label}
              </span>
              <span className="word-specimen" style={{ fontSize: '1.22rem', fontWeight: 500, color: val ? 'var(--ink-primary)' : 'var(--ink-muted)', lineHeight: 1.2 }}>
                {val || 'Tap a word…'}
              </span>
            </button>
          );
        })}
      </div>

      {/* Word Bank */}
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0.55rem', paddingTop: '0.15rem' }}>
        {poolWords.map((w) => {
          const used = Object.values(slots).includes(w);
          return (
            <button
              key={w}
              type="button"
              disabled={used || solved}
              onClick={() => placeWord(w)}
              className="word-specimen"
              style={{
                padding: '0.5rem 1.05rem',
                borderRadius: 'var(--radius-pill)',
                background: 'var(--bg-surface)',
                border: '1.5px solid var(--border-strong)',
                color: 'var(--ink-primary)',
                fontSize: '1.14rem',
                fontWeight: 500,
                opacity: used ? 0.3 : 1,
                transition: 'opacity 140ms ease, border-color 140ms ease',
              }}
            >
              {w}
            </button>
          );
        })}
      </div>

      {isWrongFull && (
        <div style={{ fontSize: '0.88rem', color: 'var(--accent-amber)', textAlign: 'center', fontWeight: 500 }}>
          Not quite — tap any slot to remove and reorder
        </div>
      )}

      {solved && (
        <div
          className="view-enter"
          style={{
            paddingTop: '0.55rem',
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.55rem',
          }}
        >
          <p style={{ margin: 0, fontSize: '0.94rem', color: 'var(--ink-secondary)', lineHeight: 1.52 }}>
            {triplet.note}
          </p>
          {!stickyFooter && (
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button className="btn btn-primary game-next-btn" onClick={handleNext}>
                Next
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
