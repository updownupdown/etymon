import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Link2, RefreshCw } from 'lucide-react';
import type { GameStageStatus } from '../lib/gameControls';
import { useGameAdvance } from '../lib/useSwipe';

interface DoubletPair {
  left: string;
  right: string;
  source: string;
  sourceLang: string;
  note: string;
}

const DOUBLET_PAIRS: DoubletPair[] = [
  { left: 'fragile', right: 'frail', source: 'fragilis', sourceLang: 'Latin', note: '“Frail” softened through Old French; “fragile” was borrowed straight from Latin.' },
  { left: 'hostel', right: 'hospital', source: 'hospitāle', sourceLang: 'Latin', note: 'Medieval French dropped the -s- and -p- to yield “hostel” (and “hotel”); scholars later took “hospital” directly.' },
  { left: 'royal', right: 'regal', source: 'rēgālis', sourceLang: 'Latin', note: '“Royal” came via Old French roial; “regal” kept the crisp Latin g.' },
  { left: 'shirt', right: 'skirt', source: '*skurtijǭ', sourceLang: 'Proto-Germanic', note: 'Old English palatalized sk- to sh- (“shirt”); Old Norse vikings brought hard sk- (“skirt”).' },
  { left: 'warden', right: 'guardian', source: '*wardōną', sourceLang: 'Proto-Germanic', note: 'Norman French kept Germanic w- (“warden”); Central French turned w- into gu- (“guardian”).' },
  { left: 'canal', right: 'channel', source: 'canālis', sourceLang: 'Latin', note: 'Old French softened ca- to cha- (“channel”); Middle French later re-borrowed Latin “canal”.' },
  { left: 'cavalier', right: 'chevalier', source: 'caballārius', sourceLang: 'Late Latin', note: '“Cavalier” arrived via Italian cavaliere; “chevalier” came straight from French.' },
  { left: 'chief', right: 'chef', source: 'caput', sourceLang: 'Latin', note: 'Both come from French chef (“head”) — “chief” entered in Middle English, “chef” in the 1800s.' },
  { left: 'cloak', right: 'clock', source: 'clocca', sourceLang: 'Medieval Latin', note: 'Both stem from “bell” — a cloak is bell-shaped, and early clocks chimed bells.' },
  { left: 'secure', right: 'sure', source: 'sēcūrus', sourceLang: 'Latin', note: 'French compressed sēcūrus down to “sure”; English later borrowed “secure” directly from Latin.' },
  { left: 'poison', right: 'potion', source: 'pōtiō', sourceLang: 'Latin', note: 'Old French turned pōtiō (“drink”) into “poison”; English later took “potion” straight from Latin.' },
  { left: 'ray', right: 'radius', source: 'radius', sourceLang: 'Latin', note: '“Ray” traveled through French rai; “radius” was adopted straight from Latin geometry.' },
  { left: 'compute', right: 'count', source: 'computāre', sourceLang: 'Latin', note: 'French eroded computāre to conter (“count”); scholars later re-borrowed “compute”.' },
  { left: 'fact', right: 'feat', source: 'factum', sourceLang: 'Latin', note: 'Old French fait became “feat”; Renaissance scholars borrowed “fact” straight from Latin.' },
  { left: 'mint', right: 'money', source: 'Monēta', sourceLang: 'Latin', note: 'Old English borrowed monēta early as “mint”; Old French later gave English “money”.' },
  { left: 'cardiac', right: 'heart', source: '*ḱḗr', sourceLang: 'PIE', note: 'Native Germanic sound shifts gave “heart”; Greek kardía gave medical “cardiac”.' },
  { left: 'tooth', right: 'dental', source: '*h₃dónts', sourceLang: 'PIE', note: 'Germanic inherited “tooth”; Latin dēns/dentis later supplied “dental”.' },
  { left: 'star', right: 'astral', source: '*h₂stḗr', sourceLang: 'PIE', note: 'Native Germanic gave “star”; Greek astḗr via Latin gave “astral”.' },
  { left: 'cow', right: 'beef', source: '*gʷṓws', sourceLang: 'PIE', note: 'Old English kept “cow” for the animal; Norman French boef gave “beef” for the table.' },
  { left: 'shadow', right: 'shade', source: 'sceadu', sourceLang: 'Old English', note: '“Shade” comes from the nominative case of Old English sceadu; “shadow” from its oblique stem sceadwe.' },
];

const PAIR_COLORS = ['#0D766E', '#4349C4', '#0284C7', '#2A7E3B'];

function pickRoundPairs(seed: number): DoubletPair[] {
  const arr = [...DOUBLET_PAIRS];
  let s = (seed * 2654435761 + 19) >>> 0;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (Math.imul(s ^ (s >>> 15), 2246822507) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.slice(0, 4);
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
  revealSignal?: number;
  onStatusChange?: (status: GameStageStatus) => void;
}

export const DoubletMatchmakerGame: React.FC<DoubletMatchmakerGameProps> = ({
  onSelectWord,
  onOpenGames,
  hideHeader = false,
  stickyFooter = false,
  resetSignal = 0,
  revealSignal = 0,
  onStatusChange,
}) => {
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 5000));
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
  const lastRevealRef = useRef(revealSignal);

  const pairs = useMemo(() => pickRoundPairs(seed), [seed]);
  const rightOrder = useMemo(() => {
    const arr = [...pairs];
    let s = (seed * 16777619 + 73) >>> 0;
    for (let i = arr.length - 1; i > 0; i--) {
      s = (Math.imul(s ^ (s >>> 15), 2246822507) + 1013904223) >>> 0;
      const j = s % (i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    if (arr.every((p, i) => p.left === pairs[i].left) && arr.length > 1) {
      [arr[0], arr[1]] = [arr[1], arr[0]];
    }
    return arr;
  }, [pairs, seed]);

  // Measure button edge centers so SVG curves connect matched words precisely
  const recomputeLines = () => {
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
  };

  useLayoutEffect(() => {
    recomputeLines();
    const board = boardRef.current;
    if (!board || typeof ResizeObserver === 'undefined') return;
    const obs = new ResizeObserver(() => recomputeLines());
    obs.observe(board);
    return () => obs.disconnect();
  }, [matchedLefts, pairs, rightOrder]);

  const allMatched = matchedLefts.length === pairs.length;

  const handleNext = useCallback(() => {
    setSeed((s) => s + 1 + Math.floor(Math.random() * 19));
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
    if (revealSignal !== lastRevealRef.current) {
      lastRevealRef.current = revealSignal;
      if (!allMatched) handleReveal();
    }
  }, [revealSignal, allMatched, handleReveal]);

  useEffect(() => {
    onStatusChange?.({
      canReveal: !allMatched,
      solved: allMatched,
      onNext: handleNext,
    });
  }, [onStatusChange, allMatched, handleNext]);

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
        gap: '1.05rem',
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

      <h3 className="ui-heading game-instruction">Match each word with its twin</h3>

      {/* 2 Columns + Central SVG Connector Lane (zero checkmarks — connected by smooth curves!) */}
      <div
        ref={boardRef}
        style={{
          position: 'relative',
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) clamp(42px, 11vw, 84px) minmax(0, 1fr)',
          alignItems: 'stretch',
        }}
      >
        {/* SVG Connector Overlay */}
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
                  fontWeight: 600,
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

        {/* Spacer lane where SVG curves arc cleanly */}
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
                  fontWeight: 600,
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
          <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
            {lastMatchedPair.note}
          </p>
          {allMatched && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.25rem' }}>
              <span style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
                Tap any word above to open its dossier
              </span>
              {!stickyFooter && (
                <button className="btn btn-primary game-next-btn" onClick={handleNext}>
                  Next
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
