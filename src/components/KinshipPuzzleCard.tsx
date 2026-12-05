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
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
          <Sparkles size={14} style={{ color: 'var(--root-accent)' }} />
          <span className="eyebrow" style={{ color: 'var(--root-accent)' }}>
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

      {/* 5 Candidate Words */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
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
                padding: '0.62rem 1.1rem',
                borderRadius: 'var(--radius-pill)',
                background: bg,
                border: `1.5px solid ${border}`,
                color,
                fontFamily: 'var(--font-serif)',
                fontSize: '1.16rem',
                fontWeight: 600,
                transition: 'all 160ms var(--ease-spring)',
              }}
              title={submitted ? `Inspect “${w}”` : `Select “${w}”`}
            >
              {submitted && isKin && <Check size={15} />}
              {submitted && isPicked && !isKin && <X size={15} />}
              {w}
            </button>
          );
        })}
      </div>

      {!submitted ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.9rem', color: 'var(--ink-muted)' }}>
            Select 3 words ({picked.length} of 3 selected)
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
            padding: '1rem 1.15rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.55rem',
          }}
        >
          <div style={{ fontSize: '0.96rem', fontWeight: 700, color: isPerfect ? 'var(--accent-sage)' : 'var(--accent-amber)' }}>
            {isPerfect
              ? 'Spot on — all 3 cousins share this ancient root!'
              : `${correctCount} of 3 matched — here is the story:`}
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
