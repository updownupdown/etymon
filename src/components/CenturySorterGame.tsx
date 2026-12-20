import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, Clock, RefreshCw } from 'lucide-react';
import { loadAttestations, type LexiconCore } from '../lib/lexiconStore';
import { isCleanGameWord, type GameStageStatus } from '../lib/gameControls';
import { useGameAdvance } from '../lib/useSwipe';
import { LoadingSpinner } from './LoadingSpinner';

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
  stickyFooter?: boolean;
  resetSignal?: number;
  revealSignal?: number;
  onStatusChange?: (status: GameStageStatus) => void;
}

export const CenturySorterGame: React.FC<CenturySorterGameProps> = ({
  core,
  onSelectWord,
  onOpenGames,
  hideHeader = false,
  stickyFooter = false,
  resetSignal = 0,
  revealSignal = 0,
  onStatusChange,
}) => {
  const [attestations, setAttestations] = useState<Record<string, string> | null>(null);
  const [roundNonce, setRoundNonce] = useState(() => Math.floor(Math.random() * 10000));
  const [ordered, setOrdered] = useState<string[]>([]);
  const [solved, setSolved] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const lastResetRef = useRef(resetSignal);
  const lastRevealRef = useRef(revealSignal);
  const coreRef = useRef(core);
  coreRef.current = core;
  const [roundState, setRoundState] = useState<{ nonce: number; words: DatedWord[] }>({
    nonce: -1,
    words: [],
  });

  useEffect(() => {
    let cancelled = false;
    loadAttestations().then((m) => {
      if (!cancelled) setAttestations(m);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!attestations) return;
    if (roundState.nonce === roundNonce && roundState.words.length === 4) return;

    const activeCore = coreRef.current;
    const candidates: DatedWord[] = [];
    for (const [wid, label] of Object.entries(attestations)) {
      const yr = parseAttestationYear(label);
      if (yr === null) continue;
      const entry = activeCore.indexMap.get(wid);
      if (!entry || entry.tier > 2 || entry.word.length < 4 || entry.word.length > 13) continue;
      if (!/^[a-z]+$/.test(entry.word) || !isCleanGameWord(entry.word, entry.shortGloss)) continue;
      candidates.push({ id: wid, word: entry.word, label, year: yr, gloss: entry.shortGloss });
    }
    if (candidates.length < 4) return;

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
    if (picked.length < 4) return;

    // Shuffle presentation order and guarantee it is NEVER already in chronological order
    const sortedIds = [...picked].sort((a, b) => a.year - b.year).map((w) => w.id);
    const shuffled = [...picked];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = rand() % (i + 1);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    if (shuffled.every((w, i) => w.id === sortedIds[i])) {
      [shuffled[0], shuffled[2]] = [shuffled[2], shuffled[0]];
      [shuffled[1], shuffled[3]] = [shuffled[3], shuffled[1]];
    }

    setRoundState({ nonce: roundNonce, words: shuffled });
    setOrdered(shuffled.map((w) => w.id));
    setSolved(false);
    setRevealed(false);
  }, [attestations, roundNonce, core.isFullLoaded, roundState.nonce, roundState.words.length]);

  const roundWords = roundState.words;

  const wordMap = useMemo(() => {
    const m = new Map<string, DatedWord>();
    for (const w of roundWords) m.set(w.id, w);
    return m;
  }, [roundWords]);

  const correctOrder = useMemo(
    () => [...roundWords].sort((a, b) => a.year - b.year).map((w) => w.id),
    [roundWords]
  );

  const handleNext = useCallback(() => {
    setRoundNonce((n) => n + 1 + Math.floor(Math.random() * 17));
    setSolved(false);
    setRevealed(false);
  }, []);

  const handleReveal = useCallback(() => {
    if (correctOrder.length < 4) return;
    setOrdered(correctOrder);
    setSolved(true);
    setRevealed(true);
  }, [correctOrder]);

  useEffect(() => {
    if (resetSignal !== lastResetRef.current) {
      lastResetRef.current = resetSignal;
      handleNext();
    }
  }, [resetSignal, handleNext]);

  useEffect(() => {
    if (revealSignal !== lastRevealRef.current) {
      lastRevealRef.current = revealSignal;
      if (!solved) handleReveal();
    }
  }, [revealSignal, solved, handleReveal]);

  useEffect(() => {
    onStatusChange?.({
      canReveal: roundWords.length === 4 && !solved,
      solved,
      onNext: handleNext,
    });
  }, [onStatusChange, roundWords.length, solved, handleNext]);

  const moveSlot = (from: number, dir: -1 | 1) => {
    if (solved) return;
    setOrdered((prev) => {
      const to = from + dir;
      if (to < 0 || to >= prev.length) return prev;
      const next = [...prev];
      [next[from], next[to]] = [next[to], next[from]];
      if (next.length === 4 && next.every((id, i) => id === correctOrder[i])) {
        setSolved(true);
      }
      return next;
    });
  };

  const advanceSwipe = useGameAdvance(solved, handleNext);

  if (roundWords.length < 4 || ordered.length < 4) {
    return (
      <div className="card" style={{ padding: '1.8rem' }}>
        <LoadingSpinner size={30} minHeight="200px" label="Loading historical timeline" />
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
        gap: '0.9rem',
        transform: advanceSwipe.offsetX ? `translateX(${advanceSwipe.offsetX}px)` : undefined,
        transition: advanceSwipe.isDragging ? 'none' : 'transform 180ms var(--ease-smooth)',
      }}
    >
      {!hideHeader && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <Clock size={15} style={{ color: 'var(--set-accent)' }} />
            <span className="eyebrow" style={{ color: 'var(--set-accent)' }}>Century Sorter</span>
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

      <p className="game-instruction">Order from oldest to newest</p>

      {/* Oldest Anchor Above List */}
      <div className="eyebrow" style={{ textAlign: 'center', color: 'var(--ink-muted)', letterSpacing: '0.1em' }}>
        Oldest
      </div>

      {/* 4 Pre-Placed Chronological Rows — NO per-slot clues until all 4 are right */}
      <div
        className={solved && !revealed ? 'win-glow' : undefined}
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '0.48rem',
          borderRadius: 'var(--radius-md)',
        }}
      >
        {ordered.map((wid, slotIdx) => {
          const item = wordMap.get(wid);
          if (!item) return null;

          const canUp = !solved && slotIdx > 0;
          const canDown = !solved && slotIdx < ordered.length - 1;

          return (
            <div
              key={item.id}
              className={`cs-slot-row ${solved ? 'cs-solved' : ''}`}
              role={solved ? 'button' : undefined}
              tabIndex={solved ? 0 : undefined}
              onClick={solved ? () => onSelectWord(item.id) : undefined}
              onKeyDown={
                solved
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectWord(item.id);
                      }
                    }
                  : undefined
              }
              style={{
                borderColor: solved
                  ? revealed
                    ? 'var(--border-strong)'
                    : 'var(--accent-sage)'
                  : 'var(--border-subtle)',
                background: solved
                  ? revealed
                    ? 'var(--bg-surface)'
                    : 'var(--accent-sage-soft)'
                  : 'var(--bg-subtle)',
                cursor: solved ? 'pointer' : 'default',
              }}
            >
              {/* Left: Up Arrow */}
              <div className={`cs-arrow-slot ${solved ? 'collapsed' : ''}`}>
                <button
                  type="button"
                  className="bare-icon-btn touch-icon-btn reorder-btn"
                  disabled={!canUp}
                  tabIndex={solved ? -1 : 0}
                  onClick={(e) => {
                    e.stopPropagation();
                    moveSlot(slotIdx, -1);
                  }}
                  aria-label={`Move ${item.word} earlier`}
                  title="Move earlier"
                >
                  <ChevronUp size={22} />
                </button>
              </div>

              {/* Center Track: centered word glides smoothly left when solved, date appears right */}
              <div className="cs-word-track">
                <span className={`cs-spacer-left ${solved ? 'collapsed' : ''}`} aria-hidden="true" />
                <span
                  className="word-specimen cs-word-label"
                  style={{
                    fontSize: '1.22rem',
                    fontWeight: 500,
                    color: 'var(--ink-primary)',
                    lineHeight: 1.2,
                  }}
                >
                  {item.word}
                </span>
                <span className="cs-spacer-right" aria-hidden="true" />
                <span
                  className={`cs-date-label ${solved ? 'visible' : ''}`}
                  style={{
                    fontSize: '0.88rem',
                    fontWeight: 500,
                    color: revealed ? 'var(--ink-secondary)' : 'var(--accent-sage)',
                  }}
                >
                  {item.label}
                </span>
              </div>

              {/* Right: Down Arrow */}
              <div className={`cs-arrow-slot ${solved ? 'collapsed' : ''}`}>
                <button
                  type="button"
                  className="bare-icon-btn touch-icon-btn reorder-btn"
                  disabled={!canDown}
                  tabIndex={solved ? -1 : 0}
                  onClick={(e) => {
                    e.stopPropagation();
                    moveSlot(slotIdx, 1);
                  }}
                  aria-label={`Move ${item.word} later`}
                  title="Move later"
                >
                  <ChevronDown size={22} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Newest Anchor Below List */}
      <div className="eyebrow" style={{ textAlign: 'center', color: 'var(--ink-muted)', letterSpacing: '0.1em' }}>
        Newest
      </div>

      {solved && (
        <div
          className="view-enter"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: stickyFooter ? 'center' : 'space-between',
            flexWrap: 'wrap',
            gap: '0.6rem',
            paddingTop: '0.15rem',
          }}
        >
          <span style={{ fontSize: '0.88rem', color: 'var(--ink-muted)' }}>
            Tap any word to explore
          </span>
          {!stickyFooter && (
            <button className="btn btn-primary game-next-btn" onClick={handleNext}>
              Next
            </button>
          )}
        </div>
      )}
    </div>
  );
};
