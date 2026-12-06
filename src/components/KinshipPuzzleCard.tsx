import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, Compass, RefreshCw, Sparkles } from 'lucide-react';
import type { KinshipPuzzle } from '../types/lexicon';

interface KinshipPuzzleCardProps {
  puzzle: KinshipPuzzle;
  solved: boolean;
  onSolved: (puzzleId: string) => void;
  onNextPuzzle: () => void;
  onSelectWord: (wordId: string) => void;
  onOpenGames?: () => void;
  isDaily?: boolean;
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
  solved,
  onSolved,
  onNextPuzzle,
  onSelectWord,
  onOpenGames,
  isDaily = true,
}) => {
  const [picked, setPicked] = useState<string[]>([]);
  const [completed, setCompleted] = useState(false);
  const [gaveUp, setGaveUp] = useState(false);

  const candidates = useMemo(
    () => deterministicShuffle([...puzzle.kinWords, ...puzzle.decoys], puzzle.id),
    [puzzle]
  );

  // Reset local state when puzzle changes
  React.useEffect(() => {
    setPicked([]);
    setCompleted(false);
    setGaveUp(false);
  }, [puzzle.id]);

  const kinSet = useMemo(() => new Set(puzzle.kinWords), [puzzle.kinWords]);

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
      // Auto-check as soon as 3 words are selected — no separate Check button needed!
      if (next.length === 3 && next.every((item) => kinSet.has(item))) {
        setCompleted(true);
        onSolved(puzzle.id);
      }
      return next;
    });
  };

  const isWrongSelection = !completed && picked.length === 3 && !picked.every((w) => kinSet.has(w));
  const isPerfect = completed && !gaveUp;

  const handleRevealAnswer = () => {
    setGaveUp(true);
    setCompleted(true);
  };

  return (
    <div
      className={`card ${isPerfect ? 'celebrate' : ''}`}
      style={{
        padding: '1.35rem 1.45rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '1rem',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
          <Sparkles size={14} style={{ color: 'var(--root-accent)' }} />
          <span className="eyebrow" style={{ color: 'var(--root-accent)' }}>
            {isDaily ? 'Daily Root Kinship' : 'Root Kinship'}
          </span>
          {solved && (
            <span
              className="chip"
              style={{
                background: 'var(--accent-sage-soft)',
                color: 'var(--accent-sage)',
                borderColor: 'transparent',
                padding: '0.1rem 0.5rem',
                fontSize: '0.7rem',
                fontWeight: 700,
              }}
            >
              Solved ✓
            </span>
          )}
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
              More games <ArrowRight size={14} />
            </button>
          )}
          <button
            className="bare-icon-btn"
            onClick={onNextPuzzle}
            aria-label="Shuffle puzzle"
            title="Try another puzzle"
            style={{ padding: '0.32rem' }}
          >
            <RefreshCw size={17} />
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
        <h3 className="ui-heading" style={{ margin: 0, fontSize: '1.1rem', fontWeight: 600, color: 'var(--ink-primary)' }}>
          Which 3 words share this root?
        </h3>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.2rem',
            padding: '0.75rem 1rem',
            borderRadius: 'var(--radius-md)',
            background: 'var(--root-soft)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.55rem', flexWrap: 'wrap' }}>
            <span
              className="word-specimen"
              style={{ color: 'var(--root-accent)', fontSize: '1.5rem', fontWeight: 700, fontStyle: 'italic', lineHeight: 1.15 }}
            >
              {puzzle.rootForm}
            </span>
            <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', fontWeight: 500 }}>
              {puzzle.rootLang}
            </span>
          </div>
          <div style={{ fontSize: '0.94rem', color: 'var(--ink-secondary)', fontStyle: 'italic' }}>
            “{puzzle.rootMeaning}”
          </div>
        </div>
      </div>

      {/* 5 Candidate Words — auto-evaluates cleanly on the 3rd selection */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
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
                gap: '0.42rem',
                padding: '0.6rem 1.08rem',
                borderRadius: 'var(--radius-pill)',
                background: bg,
                border: `1.5px solid ${border}`,
                color,
                fontFamily: 'var(--font-serif)',
                fontSize: '1.15rem',
                fontWeight: 600,
                transition: 'background 150ms ease, border-color 150ms ease, color 150ms ease',
              }}
              title={completed ? `Inspect “${w}”` : isPicked ? `Deselect “${w}”` : `Select “${w}”`}
            >
              {completed && isKin && <Check size={15} />}
              {w}
            </button>
          );
        })}
      </div>

      {!completed ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap', minHeight: '24px' }}>
          {isWrongSelection ? (
            <>
              <span style={{ fontSize: '0.9rem', fontWeight: 500, color: 'var(--accent-amber)' }}>
                Not quite — tap a highlighted word to swap it
              </span>
              <button
                type="button"
                onClick={handleRevealAnswer}
                style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--ink-muted)' }}
              >
                Reveal answer
              </button>
            </>
          ) : (
            <span style={{ fontSize: '0.88rem', color: 'var(--ink-muted)' }}>
              Tap 3 words ({picked.length} of 3 selected)
            </span>
          )}
        </div>
      ) : (
        <div
          className="view-enter card-subtle"
          style={{
            padding: '1rem 1.15rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.55rem',
          }}
        >
          <div style={{ fontSize: '0.96rem', fontWeight: 700, color: isPerfect ? 'var(--accent-sage)' : 'var(--ink-primary)' }}>
            {isPerfect
              ? 'Spot on — all 3 cousins share this ancient root!'
              : 'Here are the 3 words from this root:'}
          </div>
          <p style={{ margin: 0, fontSize: '0.94rem', color: 'var(--ink-secondary)', lineHeight: 1.58 }}>
            {puzzle.explanation}
          </p>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.2rem' }}>
            <span style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
              <Compass size={13} style={{ verticalAlign: '-2px', marginRight: '0.3rem' }} />
              Tap any word above to explore its full dossier
            </span>
            <button className="btn btn-secondary btn-sm" onClick={onNextPuzzle}>
              Next Puzzle →
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
