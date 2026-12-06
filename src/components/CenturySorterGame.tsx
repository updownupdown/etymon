import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, ChevronDown, ChevronUp, Clock, RefreshCw, RotateCcw } from 'lucide-react';
import { loadAttestations, type LexiconCore } from '../lib/lexiconStore';
import { StreakBadge } from './StreakBadge';
import { useGameAdvance } from '../lib/useSwipe';

interface DatedWord {
  id: string;
  word: string;
  label: string;
  year: number;
  gloss: string;
}

function parseAttestationYear(label: string): number | null {
  const s = label.trim().toLowerCase();
  if (s === 'old english') return 900;
  const exact = s.match(/(?:c\.\s*)?(\d{4})s?/);
  if (exact) return parseInt(exact[1], 10);
  const cent = s.match(/^(early|mid|late)?\s*(\d{1,2})(?:st|nd|rd|th)\s*c\.?$/);
  if (cent) {
    const c = parseInt(cent[2], 10);
    const base = (c - 1) * 100;
    if (cent[1] === 'early') return base + 20;
    if (cent[1] === 'late') return base + 80;
    return base + 50;
  }
  return null;
}

interface CenturySorterGameProps {
  core: LexiconCore;
  onSelectWord: (wordId: string) => void;
  onOpenGames?: () => void;
  hideHeader?: boolean;
  resetSignal?: number;
  onStreakChange?: (streak: number) => void;
}

export const CenturySorterGame: React.FC<CenturySorterGameProps> = ({
  core,
  onSelectWord,
  onOpenGames,
  hideHeader = false,
  resetSignal = 0,
  onStreakChange,
}) => {
  const [attestations, setAttestations] = useState<Record<string, string> | null>(null);
  const [roundNonce, setRoundNonce] = useState(() => Math.floor(Math.random() * 10000));
  const [ordered, setOrdered] = useState<string[]>([]);
  const [solved, setSolved] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [streak, setStreak] = useState(0);

  useEffect(() => {
    if (resetSignal === 0) return;
    setRoundNonce((n) => n + 1 + Math.floor(Math.random() * 17));
    setOrdered([]);
    setSolved(false);
    setRevealed(false);
  }, [resetSignal]);

  useEffect(() => {
    onStreakChange?.(streak);
  }, [streak, onStreakChange]);

  useEffect(() => {
    let cancelled = false;
    loadAttestations().then((m) => {
      if (!cancelled) setAttestations(m);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const roundWords = useMemo<DatedWord[]>(() => {
    if (!attestations) return [];
    const candidates: DatedWord[] = [];
    for (const [wid, label] of Object.entries(attestations)) {
      const yr = parseAttestationYear(label);
      if (yr === null) continue;
      const entry = core.indexMap.get(wid);
      if (!entry || entry.tier > 2 || entry.word.length < 4 || entry.word.length > 13) continue;
      candidates.push({ id: wid, word: entry.word, label, year: yr, gloss: entry.shortGloss });
    }
    if (candidates.length < 4) return [];

    // Bucket into 4 distinct historical eras so ordering is fair, unambiguous, and genuinely enlightening
    const buckets: DatedWord[][] = [
      candidates.filter((c) => c.year <= 1350),
      candidates.filter((c) => c.year >= 1450 && c.year <= 1600),
      candidates.filter((c) => c.year >= 1650 && c.year <= 1820),
      candidates.filter((c) => c.year >= 1860),
    ];

    let s = roundNonce * 2654435761 + 13;
    const rand = () => {
      s = (Math.imul(s ^ (s >>> 15), 2246822507) + 1013904223) >>> 0;
      return s;
    };

    const picked: DatedWord[] = [];
    for (const b of buckets) {
      if (b.length === 0) continue;
      picked.push(b[rand() % b.length]);
    }
    if (picked.length < 4) return [];

    // Shuffle presentation order
    const shuffled = [...picked];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = rand() % (i + 1);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }, [attestations, core, roundNonce]);

  const wordMap = useMemo(() => {
    const m = new Map<string, DatedWord>();
    for (const w of roundWords) m.set(w.id, w);
    return m;
  }, [roundWords]);

  const correctOrder = useMemo(
    () => [...roundWords].sort((a, b) => a.year - b.year).map((w) => w.id),
    [roundWords]
  );

  const isWrongFull =
    !solved &&
    ordered.length === 4 &&
    !ordered.every((id, i) => id === correctOrder[i]);

  const handleToggleWord = (wid: string) => {
    if (solved) {
      onSelectWord(wid);
      return;
    }
    setOrdered((prev) => {
      if (prev.includes(wid)) {
        return prev.filter((x) => x !== wid);
      }
      if (prev.length >= 4) return prev;
      const next = [...prev, wid];
      if (next.length === 4 && next.every((id, i) => id === correctOrder[i])) {
        setSolved(true);
        setStreak((st) => st + 1);
      }
      return next;
    });
  };

  const moveSlot = (from: number, dir: -1 | 1) => {
    if (solved) return;
    setOrdered((prev) => {
      const to = from + dir;
      if (to < 0 || to >= prev.length) return prev;
      const next = [...prev];
      [next[from], next[to]] = [next[to], next[from]];
      if (next.length === 4 && next.every((id, i) => id === correctOrder[i])) {
        setSolved(true);
        setStreak((st) => st + 1);
      }
      return next;
    });
  };

  const handleNext = () => {
    setRoundNonce((n) => n + 1 + Math.floor(Math.random() * 17));
    setOrdered([]);
    setSolved(false);
    setRevealed(false);
  };

  const handleReveal = () => {
    setOrdered(correctOrder);
    setSolved(true);
    setRevealed(true);
    setStreak(0);
  };

  const advanceSwipe = useGameAdvance(solved, handleNext);

  if (roundWords.length < 4) {
    return (
      <div className="card" style={{ padding: '2rem', textAlign: 'center', color: 'var(--ink-muted)' }}>
        Loading historical timeline…
      </div>
    );
  }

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
            <Clock size={15} style={{ color: 'var(--set-accent)' }} />
            <span className="eyebrow" style={{ color: 'var(--set-accent)' }}>Century Sorter</span>
            {streak >= 1 && (
              <StreakBadge count={streak} />
            )}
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
            <button className="bare-icon-btn" onClick={handleNext} aria-label="New timeline" title="New random set">
              <RefreshCw size={17} />
            </button>
          </div>
        </div>
      )}

      <h3 className="ui-heading game-instruction">Order from oldest to newest</h3>

      {/* 4 Chronological Timeline Slots */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
        {Array.from({ length: 4 }).map((_, slotIdx) => {
          const wid = ordered[slotIdx];
          const item = wid ? wordMap.get(wid) : null;
          const isSlotRight = item && item.id === correctOrder[slotIdx];

          let border = 'var(--border-strong)';
          let bg = 'var(--bg-canvas)';
          if (solved) {
            border = 'var(--accent-sage)';
            bg = 'var(--accent-sage-soft)';
          } else if (isWrongFull) {
            border = isSlotRight ? 'var(--accent-sage)' : 'var(--accent-amber)';
            bg = isSlotRight ? 'var(--accent-sage-soft)' : 'var(--accent-amber-soft)';
          } else if (item) {
            border = 'var(--accent)';
            bg = 'var(--bg-surface)';
          }

          const canUp = !!item && !solved && slotIdx > 0;
          const canDown = !!item && !solved && slotIdx < ordered.length - 1;

          return (
            <div
              key={slotIdx}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.3rem 0.4rem 0.3rem 0',
                borderRadius: 'var(--radius-md)',
                border: `1.5px ${item ? 'solid' : 'dashed'} ${border}`,
                background: bg,
                transition: 'background 140ms ease, border-color 140ms ease',
                minHeight: '48px',
              }}
            >
              <button
                type="button"
                disabled={!item}
                onClick={() => item && handleToggleWord(item.id)}
                aria-label={item ? (solved ? `Open ${item.word}` : `Remove ${item.word} from slot ${slotIdx + 1}`) : undefined}
                style={{
                  flex: 1,
                  minWidth: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                  padding: '0.32rem 0.5rem 0.32rem 0.9rem',
                  cursor: item ? 'pointer' : 'default',
                  textAlign: 'left',
                  alignSelf: 'stretch',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
                  <span
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      color: 'var(--ink-muted)',
                      minWidth: '58px',
                    }}
                  >
                    {slotIdx === 0 ? '1 · Oldest' : slotIdx === 3 ? '4 · Newest' : `${slotIdx + 1}`}
                  </span>
                  {item ? (
                    <span className="word-specimen" style={{ fontSize: '1.16rem', fontWeight: 700, color: 'var(--ink-primary)' }}>
                      {item.word}
                    </span>
                  ) : (
                    <span style={{ fontSize: '0.86rem', color: 'var(--ink-muted)' }}>—</span>
                  )}
                </span>

                {solved && item && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.84rem', fontWeight: 700, color: 'var(--accent-sage)', flexShrink: 0 }}>
                    <Check size={14} /> {item.label}
                  </span>
                )}
              </button>

              {item && !solved && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.1rem', flexShrink: 0 }}>
                  <button
                    type="button"
                    className="bare-icon-btn touch-icon-btn reorder-btn"
                    disabled={!canUp}
                    onClick={(e) => {
                      e.stopPropagation();
                      moveSlot(slotIdx, -1);
                    }}
                    aria-label={`Move ${item.word} earlier`}
                    title="Move earlier"
                  >
                    <ChevronUp size={22} />
                  </button>
                  <button
                    type="button"
                    className="bare-icon-btn touch-icon-btn reorder-btn"
                    disabled={!canDown}
                    onClick={(e) => {
                      e.stopPropagation();
                      moveSlot(slotIdx, 1);
                    }}
                    aria-label={`Move ${item.word} later`}
                    title="Move later"
                  >
                    <ChevronDown size={22} />
                  </button>
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Candidate Word Bank */}
      {!solved && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.5rem' }}>
          {roundWords.map((w) => {
            const placed = ordered.includes(w.id);
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => handleToggleWord(w.id)}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  gap: '0.16rem',
                  padding: '0.65rem 0.82rem',
                  borderRadius: 'var(--radius-md)',
                  background: placed ? 'var(--bg-inset)' : 'var(--bg-subtle)',
                  border: `1.5px solid ${placed ? 'var(--accent)' : 'var(--border-subtle)'}`,
                  opacity: placed ? 0.5 : 1,
                  textAlign: 'left',
                  minWidth: 0,
                  transition: 'all 140ms ease',
                }}
              >
                <span className="word-specimen" style={{ fontSize: '1.18rem', fontWeight: 700, color: 'var(--ink-primary)', overflowWrap: 'anywhere', lineHeight: 1.25 }}>
                  {w.word}
                </span>
                <span
                  style={{
                    fontSize: '0.8rem',
                    color: 'var(--ink-secondary)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    width: '100%',
                  }}
                >
                  {w.gloss}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Footer */}
      {!solved ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: isWrongFull ? 'space-between' : 'flex-end', flexWrap: 'wrap', gap: '0.5rem', minHeight: '24px' }}>
          {isWrongFull && (
            <span style={{ fontSize: '0.88rem', fontWeight: 500, color: 'var(--accent-amber)' }}>
              Amber slots are out of order — use the arrows to rearrange
            </span>
          )}
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.75rem' }}>
            {ordered.length > 0 && (
              <button
                type="button"
                onClick={() => setOrdered([])}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.28rem', fontSize: '0.84rem', fontWeight: 600, color: 'var(--ink-secondary)' }}
              >
                <RotateCcw size={13} /> Clear
              </button>
            )}
            <button type="button" onClick={handleReveal} style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--ink-muted)' }}>
              Reveal
            </button>
          </div>
        </div>
      ) : (
        <div
          className={`view-enter card-subtle ${!revealed ? 'win-glow' : ''}`}
          style={{
            padding: '0.9rem 1.1rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.6rem',
            border: !revealed ? '1.5px solid var(--accent-sage)' : '1px solid var(--border-subtle)',
          }}
        >
          <span style={{ fontSize: '0.9rem', fontWeight: 600, color: !revealed ? 'var(--accent-sage)' : 'var(--ink-secondary)' }}>
            {!revealed ? 'Timeline locked in! Tap any word to explore.' : 'Tap any word above to explore its full dossier.'}
          </span>
          <button className="btn btn-primary game-next-btn" onClick={handleNext}>
            Next
          </button>
        </div>
      )}
    </div>
  );
};
