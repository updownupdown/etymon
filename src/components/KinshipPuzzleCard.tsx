import React, { useMemo, useState } from 'react';
import { Check, Compass, RefreshCw, Sparkles, X } from 'lucide-react';
import type { KinshipPuzzle } from '../types/lexicon';

interface KinshipPuzzleCardProps {
  puzzle: KinshipPuzzle;
  solved: boolean;
  onSolved: (puzzleId: string) => void;
  onNextPuzzle: () => void;
  onSelectWord: (wordId: string) => void;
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
  isDaily = true,
}) => {
  const [picked, setPicked] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);

  const candidates = useMemo(
    () => deterministicShuffle([...puzzle.kinWords, ...puzzle.decoys], puzzle.id),
    [puzzle]
  );

  // Reset local state when puzzle changes
  React.useEffect(() => {
    setPicked([]);
    setSubmitted(false);
  }, [puzzle.id]);

  const kinSet = useMemo(() => new Set(puzzle.kinWords), [puzzle.kinWords]);

  const togglePick = (w: string) => {
    if (submitted) return;
    setPicked((prev) => {
      if (prev.includes(w)) return prev.filter((x) => x !== w);
      if (prev.length >= 3) return prev;
      return [...prev, w];
    });
  };

  const correctCount = picked.filter((w) => kinSet.has(w)).length;
  const isPerfect = submitted && correctCount === 3;

  const handleCheck = () => {
    if (picked.length !== 3) return;
    setSubmitted(true);
    if (picked.every((w) => kinSet.has(w))) {
      onSolved(puzzle.id);
    }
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
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <Sparkles size={14} style={{ color: 'var(--accent-terra)' }} />
            <span className="eyebrow" style={{ color: 'var(--accent-terra)' }}>
              {isDaily ? 'Daily Root Kinship' : 'Root Kinship Challenge'}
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
          <h3 className="serif" style={{ margin: '0.3rem 0 0', fontSize: '1.25rem', fontWeight: 600 }}>
            Which 3 words share {puzzle.rootLang}{' '}
            <span style={{ color: 'var(--accent-terra)', fontStyle: 'italic' }}>{puzzle.rootForm}</span>{' '}
            <span style={{ color: 'var(--ink-secondary)', fontWeight: 400 }}>
              (“{puzzle.rootMeaning}”)
            </span>
            ?
          </h3>
        </div>

        <button
          className="btn btn-secondary btn-sm"
          onClick={onNextPuzzle}
          title="Try another Root Kinship puzzle"
        >
          <RefreshCw size={13} />
          Shuffle
        </button>
      </div>

      {/* 5 Candidate Words */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem' }}>
        {candidates.map((w) => {
          const isPicked = picked.includes(w);
          const isKin = kinSet.has(w);

          let bg = 'var(--bg-subtle)';
          let border = 'var(--border-subtle)';
          let color = 'var(--ink-primary)';

          if (!submitted && isPicked) {
            bg = 'var(--accent-terra-soft)';
            border = 'var(--accent-terra)';
            color = 'var(--accent-terra)';
          } else if (submitted) {
            if (isKin) {
              bg = 'var(--accent-sage-soft)';
              border = 'var(--accent-sage)';
              color = 'var(--accent-sage)';
            } else if (isPicked && !isKin) {
              bg = 'var(--accent-crimson-soft)';
              border = 'var(--accent-crimson)';
              color = 'var(--accent-crimson)';
            }
          }

          return (
            <button
              key={w}
              onClick={() => (submitted ? onSelectWord(w) : togglePick(w))}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.55rem 0.95rem',
                borderRadius: 'var(--radius-pill)',
                background: bg,
                border: `1.5px solid ${border}`,
                color,
                fontFamily: 'var(--font-serif)',
                fontSize: '1.05rem',
                fontWeight: 600,
                transition: 'all 160ms var(--ease-spring)',
              }}
              title={submitted ? `Inspect "${w}" dossier` : `Select "${w}"`}
            >
              {submitted && isKin && <Check size={14} />}
              {submitted && isPicked && !isKin && <X size={14} />}
              {w}
            </button>
          );
        })}
      </div>

      {!submitted ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
            Select 3 words ({picked.length}/3 selected)
          </span>
          <button
            className="btn btn-primary btn-sm"
            disabled={picked.length !== 3}
            onClick={handleCheck}
            style={{ opacity: picked.length === 3 ? 1 : 0.45, cursor: picked.length === 3 ? 'pointer' : 'not-allowed' }}
          >
            Check Connections
          </button>
        </div>
      ) : (
        <div
          className="view-enter card-subtle"
          style={{
            padding: '0.85rem 1rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.5rem',
          }}
        >
          <div style={{ fontSize: '0.88rem', fontWeight: 700, color: isPerfect ? 'var(--accent-sage)' : 'var(--accent-amber)' }}>
            {isPerfect
              ? 'Spot on — all 3 etymological cousins identified!'
              : `${correctCount} of 3 cousins matched — here is the full linguistic story:`}
          </div>
          <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
            {puzzle.explanation}
          </p>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.2rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
              <Compass size={12} style={{ verticalAlign: '-1px', marginRight: '0.25rem' }} />
              Tap any word pill above to open its dossier &amp; constellation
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
