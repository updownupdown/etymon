import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Compass, RefreshCw, Sparkles } from 'lucide-react';
import type { KinshipPuzzle } from '../types/lexicon';
import type { GameStageStatus } from '../lib/gameControls';
import { getOriginVisualStyle } from './OriginBadge';
import { useGameAdvance } from '../lib/useSwipe';

interface KinshipPuzzleCardProps {
  puzzle: KinshipPuzzle;
  onNextPuzzle: () => void;
  onSelectWord: (wordId: string) => void;
  onOpenGames?: () => void;
  hideHeader?: boolean;
  stickyFooter?: boolean;
  revealSignal?: number;
  onStatusChange?: (status: GameStageStatus) => void;
}

function deterministicShuffle(items: string[], seed: string): string[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    const j = Math.abs(h) % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export const KinshipPuzzleCard: React.FC<KinshipPuzzleCardProps> = ({
  puzzle,
  onNextPuzzle,
  onSelectWord,
  onOpenGames,
  hideHeader = false,
  stickyFooter = false,
  revealSignal = 0,
  onStatusChange,
}) => {
  const [picked, setPicked] = useState<string[]>([]);
  const [completed, setCompleted] = useState(false);
  const [gaveUp, setGaveUp] = useState(false);
  const lastRevealRef = useRef(revealSignal);

  const candidates = useMemo(
    () => deterministicShuffle([...puzzle.kinWords, ...puzzle.decoys], puzzle.id),
    [puzzle]
  );

  useEffect(() => {
    setPicked([]);
    setCompleted(false);
    setGaveUp(false);
  }, [puzzle.id]);

  const handleRevealAnswer = useCallback(() => {
    setGaveUp(true);
    setCompleted(true);
  }, []);

  useEffect(() => {
    if (revealSignal !== lastRevealRef.current) {
      lastRevealRef.current = revealSignal;
      if (!completed) handleRevealAnswer();
    }
  }, [revealSignal, completed, handleRevealAnswer]);

  useEffect(() => {
    onStatusChange?.({
      canReveal: !completed,
      solved: completed,
      onNext: onNextPuzzle,
    });
  }, [onStatusChange, completed, onNextPuzzle]);

  const kinSet = useMemo(() => new Set(puzzle.kinWords), [puzzle.kinWords]);
  const originStyle = getOriginVisualStyle('', puzzle.rootLang);

  const togglePick = (w: string) => {
    if (completed) return;

    setPicked((prev) => {
      if (prev.includes(w)) {
        return prev.filter((x) => x !== w);
      }
      if (prev.length >= 3) {
        return prev;
      }
      const next = [...prev, w];
      if (next.length === 3 && next.every((item) => kinSet.has(item))) {
        setCompleted(true);
      }
      return next;
    });
  };

  const isWrongSelection = !completed && picked.length === 3 && !picked.every((w) => kinSet.has(w));
  const isPerfect = completed && !gaveUp;

  const advanceSwipe = useGameAdvance(completed, onNextPuzzle);

  return (
    <div
      className="card"
      {...advanceSwipe.bindings}
      style={{
        padding: '1.45rem 1.55rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '1.1rem',
        transform: advanceSwipe.offsetX ? `translateX(${advanceSwipe.offsetX}px)` : undefined,
        transition: advanceSwipe.isDragging ? 'none' : 'transform 180ms var(--ease-smooth)',
      }}
    >
      {!hideHeader && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
            <Sparkles size={14} style={{ color: originStyle.color }} />
            <span className="eyebrow" style={{ color: originStyle.color }}>
              Root Kinship
            </span>
          </div>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            {onOpenGames && (
              <button
                onClick={onOpenGames}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  color: 'var(--accent)',
                }}
              >
                All games <ArrowRight size={14} />
              </button>
            )}
            <button
              className="bare-icon-btn"
              onClick={onNextPuzzle}
              aria-label="New puzzle"
              title="New random puzzle"
              style={{ padding: '0.32rem' }}
            >
              <RefreshCw size={17} />
            </button>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
        <h3 className="ui-heading game-instruction">
          Which 3 words share this root?
        </h3>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.32rem',
            padding: '0.95rem 1.15rem',
            borderRadius: 'var(--radius-md)',
            background: originStyle.bg,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.6rem', flexWrap: 'wrap' }}>
            <span
              className="word-specimen"
              style={{ color: originStyle.color, fontSize: '1.68rem', fontWeight: 500, fontStyle: 'italic', lineHeight: 1.15 }}
            >
              {puzzle.rootForm}
            </span>
            <span style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', fontWeight: 500 }}>
              {puzzle.rootLang}
            </span>
          </div>
          <div
            style={{
              fontSize: '1.28rem',
              fontWeight: 500,
              color: 'var(--ink-primary)',
              fontStyle: 'italic',
              lineHeight: 1.35,
            }}
          >
            “{puzzle.rootMeaning}”
          </div>
        </div>
      </div>

      {/* 5 Candidate Words — optically centered serif pill typography */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.62rem' }}>
        {candidates.map((w) => {
          const isPicked = picked.includes(w);
          const isKin = kinSet.has(w);

          let bg = 'var(--bg-subtle)';
          let border = 'var(--border-subtle)';
          let color = 'var(--ink-primary)';

          if (completed) {
            if (isKin) {
              bg = 'var(--accent-sage-soft)';
              border = 'var(--accent-sage)';
              color = 'var(--accent-sage)';
            }
          } else if (isWrongSelection && isPicked) {
            bg = 'var(--accent-amber-soft)';
            border = 'var(--accent-amber)';
            color = 'var(--accent-amber)';
          } else if (isPicked) {
            bg = 'var(--accent-soft)';
            border = 'var(--accent)';
            color = 'var(--accent)';
          }

          return (
            <button
              key={w}
              onClick={() => (completed ? onSelectWord(w) : togglePick(w))}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.42rem',
                padding: '0.66rem 1.12rem 0.56rem',
                borderRadius: 'var(--radius-pill)',
                background: bg,
                border: `1.5px solid ${border}`,
                color,
                fontFamily: 'var(--font-serif)',
                fontSize: '1.16rem',
                fontWeight: 500,
                lineHeight: 1,
                transition: 'background 150ms ease, border-color 150ms ease, color 150ms ease',
              }}
              title={completed ? `Inspect “${w}”` : isPicked ? `Deselect “${w}”` : `Select “${w}”`}
            >
              {completed && isKin && <Check size={15} style={{ marginBottom: '0.1em' }} />}
              <span>{w}</span>
            </button>
          );
        })}
      </div>

      {!completed ? (
        isWrongSelection ? (
          <div style={{ fontSize: '0.9rem', fontWeight: 500, color: 'var(--accent-amber)' }}>
            Not quite — tap a highlighted word to swap it
          </div>
        ) : null
      ) : (
        <div
          className={`view-enter card-subtle ${isPerfect ? 'win-glow' : ''}`}
          style={{
            padding: '1.05rem 1.2rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.6rem',
            border: isPerfect ? '1.5px solid var(--accent-sage)' : '1px solid var(--border-subtle)',
          }}
        >
          <div style={{ fontSize: '0.98rem', fontWeight: 600, color: isPerfect ? 'var(--accent-sage)' : 'var(--ink-primary)' }}>
            {isPerfect
              ? 'Spot on — all 3 cousins share this ancient root!'
              : 'Here are the 3 words from this root:'}
          </div>
          <p style={{ margin: 0, fontSize: '0.94rem', color: 'var(--ink-secondary)', lineHeight: 1.58 }}>
            {puzzle.explanation}
          </p>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem', marginTop: '0.2rem' }}>
            <span style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
              <Compass size={13} style={{ verticalAlign: '-2px', marginRight: '0.3rem' }} />
              Tap any word above to explore its full dossier
            </span>
            {!stickyFooter && (
              <button className="btn btn-primary game-next-btn" onClick={onNextPuzzle}>
                Next
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
