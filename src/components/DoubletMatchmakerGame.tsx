import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Link2, RefreshCw } from 'lucide-react';
import type { GameStageStatus } from '../lib/gameControls';
import { STARTER_DOUBLETS, type DoubletPair } from '../lib/doubletsData';
import { loadDoublets } from '../lib/lexiconStore';
import { useGameAdvance } from '../lib/useSwipe';

const PAIR_COLORS = [
  'var(--origin-pie)',
  'var(--origin-latin)',
  'var(--origin-greek)',
  'var(--origin-germanic)',
];

function shuffleDeck(items: DoubletPair[]): DoubletPair[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Deal 4 pairs with 8 completely distinct words from a non-repeating shuffled deck */
function dealFourDistinct(
  deckRef: React.MutableRefObject<DoubletPair[]>,
  sourceRef: React.MutableRefObject<DoubletPair[]>
): DoubletPair[] {
  const chosen: DoubletPair[] = [];
  const usedWords = new Set<string>();
  const source = sourceRef.current.length >= 8 ? sourceRef.current : STARTER_DOUBLETS;
  let guard = 0;

  while (chosen.length < 4 && guard < source.length * 2 + 16) {
    guard++;
    if (deckRef.current.length === 0) {
      deckRef.current = shuffleDeck(source);
    }
    const cand = deckRef.current.pop()!;
    const lKey = cand.left.toLowerCase();
    const rKey = cand.right.toLowerCase();
    if (usedWords.has(lKey) || usedWords.has(rKey)) continue;
    usedWords.add(lKey);
    usedWords.add(rKey);
    chosen.push(cand);
  }
  return chosen;
}

interface LineCoords {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
}

interface DoubletMatchmakerGameProps {
  onSelectWord: (wordId: string) => void;
  onOpenGames?: () => void;
  hideHeader?: boolean;
  stickyFooter?: boolean;
  resetSignal?: number;
  clearSignal?: number;
  revealSignal?: number;
  onStatusChange?: (status: GameStageStatus) => void;
}

export const DoubletMatchmakerGame: React.FC<DoubletMatchmakerGameProps> = ({
  onSelectWord,
  onOpenGames,
  hideHeader = false,
  stickyFooter = false,
  resetSignal = 0,
  clearSignal = 0,
  revealSignal = 0,
  onStatusChange,
}) => {
  const sourceRef = useRef<DoubletPair[]>(STARTER_DOUBLETS);
  const deckRef = useRef<DoubletPair[]>(shuffleDeck(STARTER_DOUBLETS));
  const [pairs, setPairs] = useState<DoubletPair[]>(() => dealFourDistinct(deckRef, sourceRef));
  const [roundId, setRoundId] = useState(1);
  const [pickedLeft, setPickedLeft] = useState<string | null>(null);
  const [pickedRight, setPickedRight] = useState<string | null>(null);
  const [matchedLefts, setMatchedLefts] = useState<string[]>([]);
  const [wrongPair, setWrongPair] = useState<[string, string] | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [lines, setLines] = useState<LineCoords[]>([]);
  const [boardSize, setBoardSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  const boardRef = useRef<HTMLDivElement | null>(null);
  const leftRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const rightRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const lastResetRef = useRef(resetSignal);
  const lastClearRef = useRef(clearSignal);
  const lastRevealRef = useRef(revealSignal);
  const initialWordsRef = useRef<Set<string>>(
    new Set(pairs.flatMap((p) => [p.left.toLowerCase(), p.right.toLowerCase()]))
  );

  useEffect(() => {
    let cancelled = false;
    loadDoublets().then((fullList) => {
      if (cancelled || fullList.length < 8) return;
      sourceRef.current = fullList;
      const used = initialWordsRef.current;
      deckRef.current = shuffleDeck(
        fullList.filter((p) => !used.has(p.left.toLowerCase()) && !used.has(p.right.toLowerCase()))
      );
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const rightOrder = useMemo(() => {
    const arr = [...pairs];
    let s = (roundId * 2654435761 + 73) >>> 0;
    for (let i = arr.length - 1; i > 0; i--) {
      s = (Math.imul(s ^ (s >>> 15), 2246822507) + 1013904223) >>> 0;
      const j = s % (i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    if (arr.every((p, i) => p.left === pairs[i].left) && arr.length > 1) {
      [arr[0], arr[1]] = [arr[1], arr[0]];
    }
    return arr;
  }, [pairs, roundId]);

  const recomputeLines = useCallback(() => {
    const board = boardRef.current;
    if (!board) return;
    const bRect = board.getBoundingClientRect();
    const nextLines: LineCoords[] = [];
    matchedLefts.forEach((leftWord, matchIdx) => {
      const pair = pairs.find((p) => p.left === leftWord);
      if (!pair) return;
      const lEl = leftRefs.current[pair.left];
      const rEl = rightRefs.current[pair.right];
      if (!lEl || !rEl) return;
      const lRect = lEl.getBoundingClientRect();
      const rRect = rEl.getBoundingClientRect();
      nextLines.push({
        id: pair.left,
        x1: lRect.right - bRect.left,
        y1: lRect.top + lRect.height / 2 - bRect.top,
        x2: rRect.left - bRect.left,
        y2: rRect.top + rRect.height / 2 - bRect.top,
        color: PAIR_COLORS[matchIdx % PAIR_COLORS.length],
      });
    });
    setBoardSize({ w: bRect.width, h: bRect.height });
    setLines(nextLines);
  }, [matchedLefts, pairs]);

  useLayoutEffect(() => {
    recomputeLines();
    const board = boardRef.current;
    if (!board || typeof ResizeObserver === 'undefined') return;
    const obs = new ResizeObserver(() => recomputeLines());
    obs.observe(board);
    return () => obs.disconnect();
  }, [recomputeLines, rightOrder]);

  const allMatched = matchedLefts.length === pairs.length;

  const handleNext = useCallback(() => {
    setPairs(dealFourDistinct(deckRef, sourceRef));
    setRoundId((r) => r + 1);
    setPickedLeft(null);
    setPickedRight(null);
    setMatchedLefts([]);
    setWrongPair(null);
    setRevealed(false);
  }, []);

  const handleReveal = useCallback(() => {
    setMatchedLefts(pairs.map((p) => p.left));
    setPickedLeft(null);
    setPickedRight(null);
    setWrongPair(null);
    setRevealed(true);
  }, [pairs]);

  useEffect(() => {
    if (resetSignal !== lastResetRef.current) {
      lastResetRef.current = resetSignal;
      handleNext();
    }
  }, [resetSignal, handleNext]);

  useEffect(() => {
    if (clearSignal !== lastClearRef.current) {
      lastClearRef.current = clearSignal;
      if (!allMatched) {
        setPickedLeft(null);
        setPickedRight(null);
        setMatchedLefts([]);
        setWrongPair(null);
      }
    }
  }, [clearSignal, allMatched]);

  useEffect(() => {
    if (revealSignal !== lastRevealRef.current) {
      lastRevealRef.current = revealSignal;
      if (!allMatched) handleReveal();
    }
  }, [revealSignal, allMatched, handleReveal]);

  const hasProgress = Boolean(pickedLeft || pickedRight || matchedLefts.length > 0);

  useEffect(() => {
    onStatusChange?.({
      canClear: !allMatched && hasProgress,
      canReveal: !allMatched,
      solved: allMatched,
      onNext: handleNext,
    });
  }, [onStatusChange, allMatched, hasProgress, handleNext]);

  const evaluatePair = (l: string, r: string) => {
    const match = pairs.find((p) => p.left === l && p.right === r);
    if (match) {
      setMatchedLefts((prev) => [...prev, l]);
      setPickedLeft(null);
      setPickedRight(null);
      setWrongPair(null);
    } else {
      setWrongPair([l, r]);
    }
  };

  const handleSelectLeft = (w: string) => {
    if (matchedLefts.includes(w)) {
      onSelectWord(w);
      return;
    }
    if (wrongPair) {
      setWrongPair(null);
      setPickedLeft(w);
      setPickedRight(null);
      return;
    }
    if (pickedLeft === w) {
      setPickedLeft(null);
      return;
    }
    setPickedLeft(w);
    if (pickedRight) evaluatePair(w, pickedRight);
  };

  const handleSelectRight = (w: string) => {
    const matched = pairs.find((p) => p.right === w && matchedLefts.includes(p.left));
    if (matched) {
      onSelectWord(w);
      return;
    }
    if (wrongPair) {
      setWrongPair(null);
      setPickedRight(w);
      setPickedLeft(null);
      return;
    }
    if (pickedRight === w) {
      setPickedRight(null);
      return;
    }
    setPickedRight(w);
    if (pickedLeft) evaluatePair(pickedLeft, w);
  };

  const advanceSwipe = useGameAdvance(allMatched, handleNext);
  const lastMatchedPair = matchedLefts.length > 0 ? pairs.find((p) => p.left === matchedLefts[matchedLefts.length - 1]) : null;

  return (
    <div
      className="card"
      {...advanceSwipe.bindings}
      style={{
        padding: '1.45rem 1.55rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.95rem',
        transform: advanceSwipe.offsetX ? `translateX(${advanceSwipe.offsetX}px)` : undefined,
        transition: advanceSwipe.isDragging ? 'none' : 'transform 180ms var(--ease-smooth)',
      }}
    >
      {!hideHeader && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
            <Link2 size={15} style={{ color: 'var(--accent)' }} />
            <span className="eyebrow" style={{ color: 'var(--accent)' }}>Doublet Matchmaker</span>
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
            <button className="bare-icon-btn" onClick={handleNext} aria-label="New doublets" title="New random pairs">
              <RefreshCw size={17} />
            </button>
          </div>
        </div>
      )}

      <p className="game-instruction">Match each word with its twin</p>

      {/* 2 Columns + Central SVG Connector Lane */}
      <div
        ref={boardRef}
        style={{
          position: 'relative',
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) clamp(42px, 11vw, 84px) minmax(0, 1fr)',
          alignItems: 'stretch',
        }}
      >
        {boardSize.w > 0 && lines.length > 0 && (
          <svg
            width={boardSize.w}
            height={boardSize.h}
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              overflow: 'visible',
              zIndex: 1,
            }}
            aria-hidden="true"
          >
            {lines.map((ln) => {
              const dx = (ln.x2 - ln.x1) * 0.52;
              const d = `M ${ln.x1} ${ln.y1} C ${ln.x1 + dx} ${ln.y1}, ${ln.x2 - dx} ${ln.y2}, ${ln.x2} ${ln.y2}`;
              return (
                <g key={ln.id}>
                  <path
                    d={d}
                    fill="none"
                    stroke={ln.color}
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    opacity="0.82"
                  />
                  <circle cx={ln.x1} cy={ln.y1} r="3.6" fill={ln.color} />
                  <circle cx={ln.x2} cy={ln.y2} r="3.6" fill={ln.color} />
                </g>
              );
            })}
          </svg>
        )}

        {/* Left Column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.58rem', position: 'relative', zIndex: 2 }}>
          {pairs.map((p) => {
            const matchIdx = matchedLefts.indexOf(p.left);
            const isMatched = matchIdx !== -1;
            const pairColor = isMatched ? PAIR_COLORS[matchIdx % PAIR_COLORS.length] : null;
            const isWrong = wrongPair?.[0] === p.left;
            const isSelected = pickedLeft === p.left;
            return (
              <button
                key={p.left}
                ref={(el) => {
                  leftRefs.current[p.left] = el;
                }}
                type="button"
                onClick={() => handleSelectLeft(p.left)}
                className="word-specimen"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '0.82rem 0.6rem 0.72rem',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '1.16rem',
                  fontWeight: 500,
                  lineHeight: 1,
                  background: isMatched
                    ? 'var(--bg-surface)'
                    : isWrong
                      ? 'var(--accent-amber-soft)'
                      : isSelected
                        ? 'var(--accent-soft)'
                        : 'var(--bg-subtle)',
                  border: `1.5px solid ${
                    pairColor
                      ? pairColor
                      : isWrong
                        ? 'var(--accent-amber)'
                        : isSelected
                          ? 'var(--accent)'
                          : 'var(--border-subtle)'
                  }`,
                  color: pairColor
                    ? pairColor
                    : isWrong
                      ? 'var(--accent-amber)'
                      : isSelected
                        ? 'var(--accent)'
                        : 'var(--ink-primary)',
                  transition: 'background 140ms ease, border-color 140ms ease, color 140ms ease',
                }}
              >
                {p.left}
              </button>
            );
          })}
        </div>

        <div aria-hidden="true" />

        {/* Right Column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.58rem', position: 'relative', zIndex: 2 }}>
          {rightOrder.map((p) => {
            const matchIdx = matchedLefts.indexOf(p.left);
            const isMatched = matchIdx !== -1;
            const pairColor = isMatched ? PAIR_COLORS[matchIdx % PAIR_COLORS.length] : null;
            const isWrong = wrongPair?.[1] === p.right;
            const isSelected = pickedRight === p.right;
            return (
              <button
                key={p.right}
                ref={(el) => {
                  rightRefs.current[p.right] = el;
                }}
                type="button"
                onClick={() => handleSelectRight(p.right)}
                className="word-specimen"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '0.82rem 0.6rem 0.72rem',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '1.16rem',
                  fontWeight: 500,
                  lineHeight: 1,
                  background: isMatched
                    ? 'var(--bg-surface)'
                    : isWrong
                      ? 'var(--accent-amber-soft)'
                      : isSelected
                        ? 'var(--accent-soft)'
                        : 'var(--bg-subtle)',
                  border: `1.5px solid ${
                    pairColor
                      ? pairColor
                      : isWrong
                        ? 'var(--accent-amber)'
                        : isSelected
                          ? 'var(--accent)'
                          : 'var(--border-subtle)'
                  }`,
                  color: pairColor
                    ? pairColor
                    : isWrong
                      ? 'var(--accent-amber)'
                      : isSelected
                        ? 'var(--accent)'
                        : 'var(--ink-primary)',
                  transition: 'background 140ms ease, border-color 140ms ease, color 140ms ease',
                }}
              >
                {p.right}
              </button>
            );
          })}
        </div>
      </div>

      {wrongPair && (
        <div style={{ fontSize: '0.88rem', fontWeight: 500, color: 'var(--accent-amber)' }}>
          Not twins — “{wrongPair[0]}” and “{wrongPair[1]}” come from different roots. Try another pair!
        </div>
      )}

      {lastMatchedPair && (
        <div
          className={`view-enter card-subtle ${allMatched && !revealed ? 'win-glow' : ''}`}
          style={{
            padding: '0.95rem 1.15rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.45rem',
            border: allMatched && !revealed ? '1.5px solid var(--accent-sage)' : '1px solid var(--border-subtle)',
          }}
        >
          <div style={{ fontSize: '0.94rem', fontWeight: 600, color: 'var(--accent-sage)' }}>
            <span className="word-specimen">{lastMatchedPair.left}</span> +{' '}
            <span className="word-specimen">{lastMatchedPair.right}</span> ←{' '}
            <span style={{ fontWeight: 500, color: 'var(--ink-muted)' }}>{lastMatchedPair.sourceLang}</span>{' '}
            <span className="word-specimen" style={{ fontStyle: 'italic', fontWeight: 500 }}>{lastMatchedPair.source}</span>
          </div>
          <p style={{ margin: 0, fontSize: '0.94rem', color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
            {lastMatchedPair.note}
          </p>
          {allMatched && !stickyFooter && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.2rem' }}>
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
