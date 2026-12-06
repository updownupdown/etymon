import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Grid2X2, RefreshCw } from 'lucide-react';
import type { RootEntry } from '../types/lexicon';
import type { LexiconCore } from '../lib/lexiconStore';
import type { GameStageStatus } from '../lib/gameControls';
import { sanitizeHistoricalForm } from './LinguisticPrimitives';
import { getOriginVisualStyle, OriginIconCircle } from './OriginBadge';
import { useGameAdvance } from '../lib/useSwipe';
import { LoadingSpinner } from './LoadingSpinner';

interface ConnectionGroup {
  root: RootEntry;
  words: string[];
}

function pickConnectionsBoard(core: LexiconCore, seed: number): ConnectionGroup[] {
  const eligible = core.roots.filter((r) => {
    const m = (r.meaning || '').trim();
    return r.wordIds.length >= 6 && m.length >= 2 && !/\broot$/i.test(m);
  });
  if (eligible.length < 4) return [];

  let s = (seed * 2654435761 + 97) >>> 0;
  const rand = () => {
    s = (Math.imul(s ^ (s >>> 15), 2246822507) + 1013904223) >>> 0;
    return s;
  };

  const shuffledRoots = [...eligible];
  for (let i = shuffledRoots.length - 1; i > 0; i--) {
    const j = rand() % (i + 1);
    [shuffledRoots[i], shuffledRoots[j]] = [shuffledRoots[j], shuffledRoots[i]];
  }

  const chosenGroups: ConnectionGroup[] = [];
  const usedWords = new Set<string>();
  const usedRootIds = new Set<string>();

  for (const r of shuffledRoots) {
    if (chosenGroups.length >= 4) break;
    if (usedRootIds.has(r.id)) continue;

    const cands = r.wordIds
      .map((wid) => core.indexMap.get(wid))
      .filter((e): e is NonNullable<typeof e> =>
        Boolean(
          e &&
            e.tier <= 2 &&
            e.word.length >= 4 &&
            e.word.length <= 12 &&
            /^[a-z]+$/.test(e.word) &&
            !usedWords.has(e.id) &&
            !e.rootIds.some((rid) => usedRootIds.has(rid))
        )
      );

    for (let i = cands.length - 1; i > 0; i--) {
      const j = rand() % (i + 1);
      [cands[i], cands[j]] = [cands[j], cands[i]];
    }

    const picked: string[] = [];
    const stems = new Set<string>();
    for (const c of cands) {
      const st = c.word.slice(0, 3);
      if (stems.has(st)) continue;
      picked.push(c.id);
      stems.add(st);
      if (picked.length === 4) break;
    }

    if (picked.length === 4) {
      const overlap = Array.from(usedWords).some((w) => {
        const entry = core.indexMap.get(w);
        return entry?.rootIds.includes(r.id);
      });
      if (overlap) continue;

      chosenGroups.push({ root: r, words: picked });
      usedRootIds.add(r.id);
      for (const w of picked) usedWords.add(w);
    }
  }

  return chosenGroups.length === 4 ? chosenGroups : [];
}

interface RootConnectionsGameProps {
  core: LexiconCore;
  onSelectWord: (wordId: string) => void;
  onSelectRoot: (rootId: string) => void;
  onOpenGames?: () => void;
  hideHeader?: boolean;
  stickyFooter?: boolean;
  resetSignal?: number;
  revealSignal?: number;
  onStatusChange?: (status: GameStageStatus) => void;
}

export const RootConnectionsGame: React.FC<RootConnectionsGameProps> = ({
  core,
  onSelectWord,
  onSelectRoot,
  onOpenGames,
  hideHeader = false,
  stickyFooter = false,
  resetSignal = 0,
  revealSignal = 0,
  onStatusChange,
}) => {
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 10000));
  const [selected, setSelected] = useState<string[]>([]);
  const [solvedRootIds, setSolvedRootIds] = useState<string[]>([]);
  const [hintText, setHintText] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const lastResetRef = useRef(resetSignal);
  const lastRevealRef = useRef(revealSignal);

  const groups = useMemo(() => pickConnectionsBoard(core, seed), [core, seed]);

  const remainingWords = useMemo(() => {
    const solvedSet = new Set(solvedRootIds);
    const words = groups
      .filter((g) => !solvedSet.has(g.root.id))
      .flatMap((g) => g.words);
    let s = (seed * 16777619 + 31) >>> 0;
    const arr = [...words];
    for (let i = arr.length - 1; i > 0; i--) {
      s = (Math.imul(s ^ (s >>> 15), 2246822507) + 1013904223) >>> 0;
      const j = s % (i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }, [groups, solvedRootIds, seed]);

  // Switch the 4-column board to 2 columns whenever the longest word on the board
  // (measured with the real rendered font) would not fit on one line in a 4-col cell.
  const gridRef = useRef<HTMLDivElement | null>(null);
  const [gridCols, setGridCols] = useState<2 | 4>(4);
  const boardWordsKey = groups.flatMap((g) => g.words).join('|');

  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid || !boardWordsKey) return;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const words = boardWordsKey.split('|');
    const measure = () => {
      const cell = grid.firstElementChild as HTMLElement | null;
      if (!ctx || !cell) return;
      const cs = getComputedStyle(cell);
      const gs = getComputedStyle(grid);
      ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const gap = parseFloat(gs.columnGap) || 0;
      const chrome =
        parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) +
        parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth);
      const available = (grid.clientWidth - gap * 3) / 4 - chrome;
      const longest = Math.max(...words.map((w) => ctx.measureText(w).width));
      setGridCols(longest + 2 > available ? 2 : 4);
    };
    measure();
    document.fonts?.ready.then(measure).catch(() => undefined);
    const ro = new ResizeObserver(measure);
    ro.observe(grid);
    return () => ro.disconnect();
  }, [boardWordsKey, remainingWords.length > 0]);

  const isWrongFull = selected.length === 4;
  const allSolved = groups.length === 4 && solvedRootIds.length === 4;

  const handleNewBoard = useCallback(() => {
    setSeed((s) => s + 1 + Math.floor(Math.random() * 23));
    setSelected([]);
    setSolvedRootIds([]);
    setHintText(null);
    setRevealed(false);
  }, []);

  const handleRevealAll = useCallback(() => {
    setSolvedRootIds(groups.map((g) => g.root.id));
    setSelected([]);
    setHintText(null);
    setRevealed(true);
  }, [groups]);

  useEffect(() => {
    if (resetSignal !== lastResetRef.current) {
      lastResetRef.current = resetSignal;
      handleNewBoard();
    }
  }, [resetSignal, handleNewBoard]);

  useEffect(() => {
    if (revealSignal !== lastRevealRef.current) {
      lastRevealRef.current = revealSignal;
      if (!allSolved && groups.length === 4) handleRevealAll();
    }
  }, [revealSignal, allSolved, groups.length, handleRevealAll]);

  useEffect(() => {
    onStatusChange?.({
      canReveal: groups.length === 4 && !allSolved,
      solved: allSolved,
      onNext: handleNewBoard,
    });
  }, [onStatusChange, groups.length, allSolved, handleNewBoard]);

  const handleToggle = (word: string) => {
    setHintText(null);
    setSelected((prev) => {
      if (prev.includes(word)) {
        return prev.filter((w) => w !== word);
      }
      if (prev.length >= 4) return prev;
      const next = [...prev, word];
      if (next.length === 4) {
        const matched = groups.find(
          (g) => !solvedRootIds.includes(g.root.id) && next.every((w) => g.words.includes(w))
        );
        if (matched) {
          setSolvedRootIds((cur) => [...cur, matched.root.id]);
          return [];
        }
        const oneAway = groups.some(
          (g) => !solvedRootIds.includes(g.root.id) && next.filter((w) => g.words.includes(w)).length === 3
        );
        setHintText(oneAway ? 'One away! Tap a highlighted word to swap it.' : 'Not a shared root — tap any highlighted word to swap.');
      }
      return next;
    });
  };

  const advanceSwipe = useGameAdvance(allSolved, handleNewBoard);

  if (groups.length < 4) {
    return (
      <div className="card" style={{ padding: '1.8rem' }}>
        <LoadingSpinner size={30} minHeight="200px" label="Loading 4×4 root grid" />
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <Grid2X2 size={15} style={{ color: 'var(--root-accent)' }} />
            <span className="eyebrow" style={{ color: 'var(--root-accent)' }}>Root Connections</span>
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
            <button className="bare-icon-btn" onClick={handleNewBoard} aria-label="New 4x4 board" title="New random board">
              <RefreshCw size={17} />
            </button>
          </div>
        </div>
      )}

      <h3 className="ui-heading game-instruction">Group into 4 shared-root families</h3>

      {/* Solved Root Family Banners */}
      {solvedRootIds.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.58rem' }}>
          {solvedRootIds.map((rid) => {
            const g = groups.find((x) => x.root.id === rid);
            if (!g) return null;
            const style = getOriginVisualStyle(g.root.lang, g.root.langName);
            return (
              <div
                key={rid}
                className="view-enter"
                style={{
                  padding: '0.85rem 1.05rem',
                  borderRadius: 'var(--radius-md)',
                  background: style.bg,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.55rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.52rem', flexWrap: 'wrap' }}>
                    <OriginIconCircle lang={g.root.lang} langName={g.root.langName} size={24} iconSize={13} />
                    <button
                      type="button"
                      onClick={() => onSelectRoot(g.root.id)}
                      className="word-specimen"
                      style={{ fontSize: '1.18rem', fontWeight: 500, fontStyle: 'italic', color: style.color, padding: 0, lineHeight: 1 }}
                    >
                      {sanitizeHistoricalForm(g.root.form)}
                    </button>
                    <span style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>“{g.root.meaning}”</span>
                  </div>
                  <Check size={16} style={{ color: style.color, flexShrink: 0 }} />
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'baseline',
                    gap: '0.35rem 0.55rem',
                    paddingTop: '0.45rem',
                    borderTop: '1px solid rgba(15, 23, 42, 0.08)',
                  }}
                >
                  {g.words.map((w, idx) => (
                    <React.Fragment key={w}>
                      {idx > 0 && (
                        <span style={{ color: 'var(--ink-muted)', fontSize: '0.85rem', userSelect: 'none' }} aria-hidden="true">
                          ·
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => onSelectWord(w)}
                        className="word-specimen"
                        style={{
                          fontSize: '1.05rem',
                          fontWeight: 500,
                          color: 'var(--ink-primary)',
                          padding: '0.06rem 0.12rem',
                          lineHeight: 1.2,
                        }}
                      >
                        {w}
                      </button>
                    </React.Fragment>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 4x4 Interactive Word Grid */}
      {remainingWords.length > 0 && (
        <div
          ref={gridRef}
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))`,
            gap: '0.48rem',
          }}
        >
          {remainingWords.map((w) => {
            const isPicked = selected.includes(w);
            let bg = 'var(--bg-subtle)';
            let border = 'var(--border-subtle)';
            let color = 'var(--ink-primary)';

            if (isWrongFull && isPicked) {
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
                type="button"
                onClick={() => handleToggle(w)}
                className="word-specimen"
                style={{
                  padding: '0.78rem 0.25rem 0.68rem',
                  borderRadius: 'var(--radius-md)',
                  background: bg,
                  border: `1.5px solid ${border}`,
                  color,
                  fontSize: 'clamp(0.88rem, 2.8vw, 1.06rem)',
                  fontWeight: 500,
                  lineHeight: 1,
                  textAlign: 'center',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  transition: 'background 140ms ease, border-color 140ms ease, color 140ms ease',
                }}
              >
                {w}
              </button>
            );
          })}
        </div>
      )}

      {/* Hint text while playing, or completion banner */}
      {!allSolved ? (
        hintText ? (
          <div style={{ fontSize: '0.88rem', fontWeight: 500, color: 'var(--accent-amber)' }}>
            {hintText}
          </div>
        ) : null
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
          <span style={{ fontSize: '0.94rem', fontWeight: 600, color: !revealed ? 'var(--accent-sage)' : 'var(--ink-primary)' }}>
            {!revealed ? 'All 4 ancient root families connected!' : 'Here are all 4 root families.'}
          </span>
          {!stickyFooter && (
            <button className="btn btn-primary game-next-btn" onClick={handleNewBoard}>
              Next
            </button>
          )}
        </div>
      )}
    </div>
  );
};
