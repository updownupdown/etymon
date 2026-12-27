import React, { useMemo, useState } from 'react';
import { ArrowRight, Earth, RefreshCw } from 'lucide-react';
import type { GameStageStatus } from '../lib/gameControls';
import { CountryFlag } from './CountryFlag';
import { useGameAdvance } from '../lib/useSwipe';
import roundsJson from '../data/games/false-friends.json';

interface CognateOption {
  code: string;
  lang: string;
  word: string;
  means: string;
  /** Looks like the English word and means something else. */
  false?: boolean;
}

interface CognateRound {
  word: string;
  hint: string;
  options: CognateOption[];
}

/** Written by hand, each false friend looked up; scripts/check_games.py guards the file. */
const CHALLENGES = roundsJson.rounds as CognateRound[];

function seededShuffle<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let s = seed || 1;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (Math.imul(s ^ (s >>> 15), 2246822507) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildShuffledIndices(n: number): number[] {
  const arr = Array.from({ length: n }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

interface CognateDetectiveGameProps {
  onSelectWord: (wordId: string) => void;
  onOpenGames?: () => void;
  hideHeader?: boolean;
  stickyFooter?: boolean;
  resetSignal?: number;
  revealSignal?: number;
  onStatusChange?: (status: GameStageStatus) => void;
}

export const CognateDetectiveGame: React.FC<CognateDetectiveGameProps> = ({
  onSelectWord,
  onOpenGames,
  hideHeader = false,
  stickyFooter = false,
  resetSignal = 0,
  revealSignal = 0,
  onStatusChange,
}) => {
  const deckRef = React.useRef<number[]>(buildShuffledIndices(CHALLENGES.length));
  const [idx, setIdx] = useState<number>(() => deckRef.current.pop() ?? 0);
  const [wrongClicks, setWrongClicks] = useState<string[]>([]);
  const [solved, setSolved] = useState(false);
  const lastResetRef = React.useRef(resetSignal);
  const lastRevealRef = React.useRef(revealSignal);

  const handleNext = React.useCallback(() => {
    setIdx((cur) => {
      if (deckRef.current.length === 0) {
        deckRef.current = buildShuffledIndices(CHALLENGES.length);
      }
      let next = deckRef.current.pop() ?? 0;
      if (next === cur && CHALLENGES.length > 1) {
        if (deckRef.current.length === 0) {
          deckRef.current = buildShuffledIndices(CHALLENGES.length);
        }
        next = deckRef.current.pop() ?? ((cur + 1) % CHALLENGES.length);
      }
      return next;
    });
    setWrongClicks([]);
    setSolved(false);
  }, []);

  const handleReveal = React.useCallback(() => {
    setSolved(true);
  }, []);

  React.useEffect(() => {
    if (resetSignal !== lastResetRef.current) {
      lastResetRef.current = resetSignal;
      handleNext();
    }
  }, [resetSignal, handleNext]);

  React.useEffect(() => {
    if (revealSignal !== lastRevealRef.current) {
      lastRevealRef.current = revealSignal;
      if (!solved) handleReveal();
    }
  }, [revealSignal, solved, handleReveal]);

  React.useEffect(() => {
    onStatusChange?.({
      canReveal: !solved,
      solved,
      onNext: handleNext,
    });
  }, [onStatusChange, solved, handleNext]);

  const challenge = CHALLENGES[idx % CHALLENGES.length];
  const options = useMemo(() => seededShuffle(challenge.options, idx * 31 + 17), [challenge, idx]);

  const handlePick = (opt: CognateOption) => {
    if (solved) return;
    if (opt.false) {
      setSolved(true);
    } else if (!wrongClicks.includes(opt.code + opt.word)) {
      setWrongClicks((prev) => [...prev, opt.code + opt.word]);
    }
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
        gap: '1.05rem',
        transform: advanceSwipe.offsetX ? `translateX(${advanceSwipe.offsetX}px)` : undefined,
        transition: advanceSwipe.isDragging ? 'none' : 'transform 180ms var(--ease-smooth)',
      }}
    >
      {!hideHeader && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
            <Earth size={15} style={{ color: 'var(--origin-greek)' }} />
            <span className="eyebrow" style={{ color: 'var(--origin-greek)' }}>Cognate Detective</span>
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
            <button className="bare-icon-btn" onClick={handleNext} aria-label="Next cognate puzzle" title="New puzzle">
              <RefreshCw size={17} />
            </button>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
        <p className="game-instruction">Spot the false friend</p>
        <div
          style={{
            padding: '0.8rem 1rem',
            borderRadius: 'var(--radius-md)',
            background: 'var(--bg-subtle)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            gap: '0.2rem',
          }}
        >
          <button
            type="button"
            onClick={() => onSelectWord(challenge.word)}
            className="word-specimen"
            style={{ fontSize: '1.55rem', fontWeight: 500, color: 'var(--ink-primary)', padding: 0, lineHeight: 1.2 }}
          >
            {challenge.word}
          </button>
          <span style={{ fontSize: '0.94rem', color: 'var(--ink-secondary)', fontStyle: 'italic', lineHeight: 1.4 }}>
            “{challenge.hint}”
          </span>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: '0.65rem' }}>
        {options.map((opt) => {
          const key = opt.code + opt.word;
          const wasWrong = wrongClicks.includes(key);
          const isWinner = solved && opt.false;

          let bg = 'var(--bg-subtle)';
          let border = 'var(--border-subtle)';
          let color = 'var(--ink-primary)';

          if (isWinner) {
            bg = 'var(--accent-sage-soft)';
            border = 'var(--accent-sage)';
            color = 'var(--accent-sage)';
          } else if (wasWrong) {
            bg = 'var(--accent-amber-soft)';
            border = 'var(--accent-amber)';
            color = 'var(--accent-amber)';
          }

          return (
            <button
              key={key}
              type="button"
              onClick={() => handlePick(opt)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                gap: '0.25rem',
                padding: '0.78rem 0.95rem',
                borderRadius: 'var(--radius-md)',
                background: bg,
                border: `1.5px solid ${border}`,
                textAlign: 'left',
                transition: 'all 140ms ease',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: '0.6rem' }}>
                <span className="word-specimen" style={{ fontSize: '1.25rem', fontWeight: 500, color, lineHeight: 1.25, overflowWrap: 'anywhere', minWidth: 0 }}>
                  {opt.word}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--ink-muted)' }}>{opt.lang}</span>
                  <CountryFlag code={opt.code} title={opt.lang} size={22} />
                </span>
              </div>
              {(solved || wasWrong) && (
                <span style={{ fontSize: '0.86rem', color: isWinner ? 'var(--accent-sage)' : 'var(--ink-secondary)' }}>
                  “{opt.means}”
                </span>
              )}
            </button>
          );
        })}
      </div>

      {solved && !stickyFooter && (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button className="btn btn-primary game-next-btn" onClick={handleNext}>
            Next
          </button>
        </div>
      )}
    </div>
  );
};
