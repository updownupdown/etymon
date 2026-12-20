import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Quote, RefreshCw } from 'lucide-react';
import type { GameStageStatus } from '../lib/gameControls';
import { loadFormulas, type LexiconCore, type WordFormulaTuple } from '../lib/lexiconStore';
import { useGameAdvance } from '../lib/useSwipe';

interface LiteralPair {
  word: string;
  literal: string;
  modern: string;
}

const STARTER_LITERAL_PAIRS: LiteralPair[] = [
  { word: 'dandelion', literal: 'lion’s tooth', modern: 'jagged yellow weed' },
  { word: 'window', literal: 'wind-eye', modern: 'opening for light and air' },
  { word: 'perspicacious', literal: 'seeing right through', modern: 'keenly perceptive' },
  { word: 'mellifluous', literal: 'flowing like honey', modern: 'sweet and smooth in sound' },
  { word: 'nostalgia', literal: 'homecoming pain', modern: 'longing for the past' },
  { word: 'muscle', literal: 'little mouse', modern: 'contractile body tissue' },
  { word: 'salary', literal: 'salt allowance', modern: 'regular pay for work' },
  { word: 'companion', literal: 'bread-sharer', modern: 'close partner or friend' },
  { word: 'trivial', literal: 'where three roads meet', modern: 'commonplace, minor' },
  { word: 'candidate', literal: 'clothed in white', modern: 'seeker of public office' },
  { word: 'sincere', literal: 'without wax', modern: 'genuine and honest' },
  { word: 'ephemeral', literal: 'lasting a single day', modern: 'fleeting, short-lived' },
  { word: 'hippopotamus', literal: 'river horse', modern: 'large African mammal' },
  { word: 'daisy', literal: 'day’s eye', modern: 'white-petaled meadow flower' },
  { word: 'bankrupt', literal: 'broken bench', modern: 'unable to pay debts' },
  { word: 'sarcasm', literal: 'to tear flesh', modern: 'biting ironic mockery' },
];

const PAIR_COLORS = [
  'var(--origin-pie)',
  'var(--origin-latin)',
  'var(--origin-greek)',
  'var(--origin-germanic)',
];

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function dealFour(
  deckRef: React.MutableRefObject<LiteralPair[]>,
  sourceRef: React.MutableRefObject<LiteralPair[]>
): LiteralPair[] {
  const picked: LiteralPair[] = [];
  const usedLits = new Set<string>();
  const src = sourceRef.current.length >= 8 ? sourceRef.current : STARTER_LITERAL_PAIRS;
  let guard = 0;
  while (picked.length < 4 && guard < src.length * 2 + 20) {
    guard++;
    if (deckRef.current.length === 0) deckRef.current = shuffle(src);
    const cand = deckRef.current.pop()!;
    const lk = cand.literal.toLowerCase();
    // Avoid giving away the answer if the literal phrase literally contains the target word
    if (lk.includes(cand.word.toLowerCase()) || usedLits.has(lk)) continue;
    usedLits.add(lk);
    picked.push(cand);
  }
  return picked;
}

interface LineCoords {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
}

interface LiteralMatchGameProps {
  core?: LexiconCore;
  onSelectWord: (wordId: string) => void;
  onOpenGames?: () => void;
  hideHeader?: boolean;
  stickyFooter?: boolean;
  resetSignal?: number;
  clearSignal?: number;
  revealSignal?: number;
  onStatusChange?: (status: GameStageStatus) => void;
}

export const LiteralMatchGame: React.FC<LiteralMatchGameProps> = ({
  core,
  onSelectWord,
  onOpenGames,
  hideHeader = false,
  stickyFooter = false,
  resetSignal = 0,
  clearSignal = 0,
  revealSignal = 0,
  onStatusChange,
}) => {
  const sourceRef = useRef<LiteralPair[]>(STARTER_LITERAL_PAIRS);
  const deckRef = useRef<LiteralPair[]>(shuffle(STARTER_LITERAL_PAIRS));
  const [pairs, setPairs] = useState<LiteralPair[]>(() => dealFour(deckRef, sourceRef));
  const [roundId, setRoundId] = useState(1);
  const [pickedLeft, setPickedLeft] = useState<string | null>(null);
  const [pickedRight, setPickedRight] = useState<string | null>(null);
  const [matchedWords, setMatchedWords] = useState<string[]>([]);
  const [wrongPair, setWrongPair] = useState<[string, string] | null>(null);
  const [lines, setLines] = useState<LineCoords[]>([]);
  const [boardSize, setBoardSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  const boardRef = useRef<HTMLDivElement | null>(null);
  const leftRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const rightRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const lastResetRef = useRef(resetSignal);
  const lastClearRef = useRef(clearSignal);
  const lastRevealRef = useRef(revealSignal);
  const initialWordsRef = useRef<Set<string>>(new Set(pairs.map((p) => p.word)));

  useEffect(() => {
    let cancelled = false;
    loadFormulas().then((map: Record<string, WordFormulaTuple>) => {
      if (cancelled) return;
      const expanded: LiteralPair[] = [...STARTER_LITERAL_PAIRS];
      const seen = new Set(expanded.map((p) => p.word));
      for (const [wid, tuple] of Object.entries(map)) {
        if (seen.has(wid) || !/^[a-z]{4,14}$/.test(wid)) continue;
        if (!Array.isArray(tuple) || !tuple[0]) continue;
        const lit = tuple[0].trim();
        if (lit.length < 4 || lit.length > 34) continue;
        if (lit.toLowerCase().includes(wid)) continue;
        const idxEntry = core?.indexMap.get(wid);
        if (idxEntry && idxEntry.tier > 2) continue;
        // Skip trivial word-part overlaps (e.g. stem of >=5 chars matching)
        if (wid.length >= 6 && lit.toLowerCase().includes(wid.slice(0, 5))) continue;
        seen.add(wid);
        expanded.push({ word: wid, literal: lit, modern: tuple[1] || '' });
      }
      if (expanded.length >= 16) {
        sourceRef.current = expanded;
        const used = initialWordsRef.current;
        deckRef.current = shuffle(expanded.filter((p) => !used.has(p.word)));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [core]);

  const rightOrder = useMemo(() => {
    const arr = [...pairs];
    let s = (roundId * 2654435761 + 41) >>> 0;
    for (let i = arr.length - 1; i > 0; i--) {
      s = (Math.imul(s ^ (s >>> 15), 2246822507) + 1013904223) >>> 0;
      const j = s % (i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    if (arr.every((p, i) => p.word === pairs[i].word) && arr.length > 1) {
      [arr[0], arr[1]] = [arr[1], arr[0]];
    }
    return arr;
  }, [pairs, roundId]);

  const recomputeLines = useCallback(() => {
    const board = boardRef.current;
    if (!board) return;
    const bRect = board.getBoundingClientRect();
    const next: LineCoords[] = [];
    matchedWords.forEach((w, matchIdx) => {
      const lEl = leftRefs.current[w];
      const rEl = rightRefs.current[w];
      if (!lEl || !rEl) return;
      const lRect = lEl.getBoundingClientRect();
      const rRect = rEl.getBoundingClientRect();
      next.push({
        id: w,
        x1: lRect.right - bRect.left,
        y1: lRect.top + lRect.height / 2 - bRect.top,
        x2: rRect.left - bRect.left,
        y2: rRect.top + rRect.height / 2 - bRect.top,
        color: PAIR_COLORS[matchIdx % PAIR_COLORS.length],
      });
    });
    setBoardSize({ w: bRect.width, h: bRect.height });
    setLines(next);
  }, [matchedWords]);

  useLayoutEffect(() => {
    recomputeLines();
    const raf = requestAnimationFrame(recomputeLines);
    return () => cancelAnimationFrame(raf);
  }, [recomputeLines, pairs, rightOrder]);

  useEffect(() => {
    const board = boardRef.current;
    if (!board || typeof ResizeObserver === 'undefined') return;
    const obs = new ResizeObserver(() => recomputeLines());
    obs.observe(board);
    return () => obs.disconnect();
  }, [recomputeLines, rightOrder]);

  const allMatched = matchedWords.length === pairs.length;

  const handleNext = useCallback(() => {
    setPairs(dealFour(deckRef, sourceRef));
    setRoundId((r) => r + 1);
    setPickedLeft(null);
    setPickedRight(null);
    setMatchedWords([]);
    setWrongPair(null);
  }, []);

  const handleReveal = useCallback(() => {
    setMatchedWords(pairs.map((p) => p.word));
    setPickedLeft(null);
    setPickedRight(null);
    setWrongPair(null);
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
        setMatchedWords([]);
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

  useEffect(() => {
    onStatusChange?.({
      canClear: !allMatched && Boolean(pickedLeft || pickedRight || matchedWords.length > 0),
      canReveal: !allMatched,
      solved: allMatched,
      onNext: handleNext,
    });
  }, [onStatusChange, allMatched, pickedLeft, pickedRight, matchedWords.length, handleNext]);

  const evaluate = (lWord: string, rWord: string) => {
    if (lWord === rWord) {
      setMatchedWords((prev) => (prev.includes(lWord) ? prev : [...prev, lWord]));
      setPickedLeft(null);
      setPickedRight(null);
      setWrongPair(null);
    } else {
      setWrongPair([lWord, rWord]);
    }
  };

  const tapLeft = (w: string) => {
    if (matchedWords.includes(w)) {
      onSelectWord(w);
      return;
    }
    setWrongPair(null);
    if (pickedLeft === w) {
      setPickedLeft(null);
      return;
    }
    if (pickedRight) {
      evaluate(w, pickedRight);
    } else {
      setPickedLeft(w);
    }
  };

  const tapRight = (w: string) => {
    if (matchedWords.includes(w)) {
      onSelectWord(w);
      return;
    }
    setWrongPair(null);
    if (pickedRight === w) {
      setPickedRight(null);
      return;
    }
    if (pickedLeft) {
      evaluate(pickedLeft, w);
    } else {
      setPickedRight(w);
    }
  };

  const advanceSwipe = useGameAdvance(allMatched, handleNext);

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
            <Quote size={15} style={{ color: 'var(--accent)' }} />
            <span className="eyebrow" style={{ color: 'var(--accent)' }}>Literal Match</span>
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
            <button className="bare-icon-btn" onClick={handleNext} aria-label="New literal match" title="New random set">
              <RefreshCw size={17} />
            </button>
          </div>
        </div>
      )}

      <p className="game-instruction">Pair each literal root phrase with its modern word</p>

      <div
        ref={boardRef}
        style={{
          position: 'relative',
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.15fr) minmax(0, 0.9fr)',
          columnGap: 'clamp(1.75rem, 6vw, 3.2rem)',
          alignItems: 'stretch',
        }}
      >
        {/* Connecting SVG Lines */}
        {lines.length > 0 && boardSize.w > 0 && (
          <svg
            width={boardSize.w}
            height={boardSize.h}
            style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 0 }}
            aria-hidden="true"
          >
            {lines.map((ln) => {
              const cx = (ln.x1 + ln.x2) / 2;
              const d = `M ${ln.x1} ${ln.y1} C ${cx} ${ln.y1}, ${cx} ${ln.y2}, ${ln.x2} ${ln.y2}`;
              return (
                <g key={ln.id}>
                  <path d={d} fill="none" stroke={ln.color} strokeWidth="2.4" strokeLinecap="round" opacity="0.82" />
                  <circle cx={ln.x1} cy={ln.y1} r="3.6" fill={ln.color} />
                  <circle cx={ln.x2} cy={ln.y2} r="3.6" fill={ln.color} />
                </g>
              );
            })}
          </svg>
        )}

        {/* Left: LIT. Phrases */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', position: 'relative', zIndex: 1 }}>
          {pairs.map((p) => {
            const mIdx = matchedWords.indexOf(p.word);
            const isMatched = mIdx !== -1;
            const pColor = isMatched ? PAIR_COLORS[mIdx % PAIR_COLORS.length] : null;
            const isWrong = wrongPair?.[0] === p.word;
            const isSel = pickedLeft === p.word;
            return (
              <button
                key={p.word}
                ref={(el) => {
                  leftRefs.current[p.word] = el;
                }}
                type="button"
                onClick={() => tapLeft(p.word)}
                className="word-specimen"
                style={{
                  minHeight: '52px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-start',
                  padding: '0.6rem 0.8rem',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '0.98rem',
                  fontWeight: 500,
                  fontStyle: 'italic',
                  textAlign: 'left',
                  lineHeight: 1.28,
                  background: isMatched
                    ? 'var(--bg-surface)'
                    : isWrong
                      ? 'var(--accent-amber-soft)'
                      : isSel
                        ? 'var(--accent-soft)'
                        : 'var(--bg-subtle)',
                  border: `1.5px solid ${
                    pColor || (isWrong ? 'var(--accent-amber)' : isSel ? 'var(--accent)' : 'var(--border-subtle)')
                  }`,
                  color: pColor || (isWrong ? 'var(--accent-amber)' : isSel ? 'var(--accent)' : 'var(--ink-primary)'),
                  transition: 'all 140ms ease',
                }}
              >
                “{p.literal}”
              </button>
            );
          })}
        </div>

        {/* Right: Modern English Words */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', position: 'relative', zIndex: 1 }}>
          {rightOrder.map((p) => {
            const mIdx = matchedWords.indexOf(p.word);
            const isMatched = mIdx !== -1;
            const pColor = isMatched ? PAIR_COLORS[mIdx % PAIR_COLORS.length] : null;
            const isWrong = wrongPair?.[1] === p.word;
            const isSel = pickedRight === p.word;
            return (
              <button
                key={p.word}
                ref={(el) => {
                  rightRefs.current[p.word] = el;
                }}
                type="button"
                onClick={() => tapRight(p.word)}
                className="word-specimen"
                style={{
                  minHeight: '52px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '0.6rem 0.7rem',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '1.12rem',
                  fontWeight: 500,
                  lineHeight: 1.2,
                  background: isMatched
                    ? 'var(--bg-surface)'
                    : isWrong
                      ? 'var(--accent-amber-soft)'
                      : isSel
                        ? 'var(--accent-soft)'
                        : 'var(--bg-subtle)',
                  border: `1.5px solid ${
                    pColor || (isWrong ? 'var(--accent-amber)' : isSel ? 'var(--accent)' : 'var(--border-subtle)')
                  }`,
                  color: pColor || (isWrong ? 'var(--accent-amber)' : isSel ? 'var(--accent)' : 'var(--ink-primary)'),
                  transition: 'all 140ms ease',
                }}
              >
                {p.word}
              </button>
            );
          })}
        </div>
      </div>

      {allMatched && !stickyFooter && (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button className="btn btn-primary game-next-btn" onClick={handleNext}>
            Next
          </button>
        </div>
      )}
    </div>
  );
};
