import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Grid2X2, RefreshCw } from 'lucide-react';
import type { RootEntry } from '../types/lexicon';
import type { LexiconCore } from '../lib/lexiconStore';
import { isCleanGameWord, type GameStageStatus } from '../lib/gameControls';
import { sanitizeHistoricalForm } from './LinguisticPrimitives';
import { getOriginVisualStyle, OriginIconCircle } from './OriginBadge';
import { useGameAdvance } from '../lib/useSwipe';
import { LoadingSpinner } from './LoadingSpinner';

interface ConnectionGroup {
  root: RootEntry;
  words: string[];
}

function tryPickConnectionsBoard(core: LexiconCore, seed: number): ConnectionGroup[] {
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
  const boardRootCounts = new Map<string, number>();

  for (const r of shuffledRoots) {
    if (chosenGroups.length >= 4) break;
    if (usedRootIds.has(r.id)) continue;
    if ((boardRootCounts.get(r.id) || 0) > 0) continue;

    const cands = r.wordIds
      .map((wid) => core.indexMap.get(wid))
      .filter((e): e is NonNullable<typeof e> =>
        Boolean(
          e &&
            e.tier <= 2 &&
            e.word.length >= 4 &&
            e.word.length <= 12 &&
            /^[a-z]+$/.test(e.word) &&
            isCleanGameWord(e.word, e.shortGloss) &&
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
    const endings = new Set<string>();
    const groupSecondaryRoots = new Map<string, number>();
    for (const c of cands) {
      const st = c.word.slice(0, 3);
      const en = c.word.length >= 6 ? c.word.slice(-4) : '';
      if (stems.has(st)) continue;
      if (en && endings.has(en)) continue;
      // Prevent 3+ words across the board from secretly sharing a 5th secondary root (e.g. -logy)
      const causesAmbiguousFifthRoot = c.rootIds.some(
        (rid) =>
          rid !== r.id &&
          (boardRootCounts.get(rid) || 0) + (groupSecondaryRoots.get(rid) || 0) >= 2
      );
      if (causesAmbiguousFifthRoot) continue;
      picked.push(c.id);
      stems.add(st);
      if (en) endings.add(en);
      for (const rid of c.rootIds) {
        if (rid !== r.id) {
          groupSecondaryRoots.set(rid, (groupSecondaryRoots.get(rid) || 0) + 1);
        }
      }
      if (picked.length === 4) break;
    }

    if (picked.length === 4) {
      chosenGroups.push({ root: r, words: picked });
      usedRootIds.add(r.id);
      for (const w of picked) {
        usedWords.add(w);
        const entry = core.indexMap.get(w);
        if (entry) {
          for (const rid of entry.rootIds) {
            boardRootCounts.set(rid, (boardRootCounts.get(rid) || 0) + 1);
          }
        }
      }
    }
  }

  return chosenGroups.length === 4 ? chosenGroups : [];
}

function pickConnectionsBoard(core: LexiconCore, seed: number): ConnectionGroup[] {
  for (let attempt = 0; attempt < 8; attempt++) {
    const board = tryPickConnectionsBoard(core, seed + attempt * 37);
    if (board.length === 4) return board;
  }
  return [];
}

interface RootConnectionsGameProps {
  core: LexiconCore;
  onSelectWord: (wordId: string) => void;
  onSelectRoot: (rootId: string) => void;
  onOpenGames?: () => void;
  hideHeader?: boolean;
  stickyFooter?: boolean;
  resetSignal?: number;
  clearSignal?: number;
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
  clearSignal = 0,
  revealSignal = 0,
  onStatusChange,
}) => {
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 10000));
  const [selected, setSelected] = useState<string[]>([]);
  const [solvedRootIds, setSolvedRootIds] = useState<string[]>([]);
  const [hintText, setHintText] = useState<string | null>(null);
  const lastResetRef = useRef(resetSignal);
  const lastClearRef = useRef(clearSignal);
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

  const isWrongFull = selected.length === 4;
  const allSolved = groups.length === 4 && solvedRootIds.length === 4;

  const handleNewBoard = useCallback(() => {
    setSeed((s) => s + 1 + Math.floor(Math.random() * 23));
    setSelected([]);
    setSolvedRootIds([]);
    setHintText(null);
  }, []);

  const handleRevealAll = useCallback(() => {
    setSolvedRootIds(groups.map((g) => g.root.id));
    setSelected([]);
    setHintText(null);
  }, [groups]);

  useEffect(() => {
    if (resetSignal !== lastResetRef.current) {
      lastResetRef.current = resetSignal;
      handleNewBoard();
    }
  }, [resetSignal, handleNewBoard]);

  useEffect(() => {
    if (clearSignal !== lastClearRef.current) {
      lastClearRef.current = clearSignal;
      if (!allSolved) {
        setSelected([]);
        setHintText(null);
      }
    }
  }, [clearSignal, allSolved]);

  useEffect(() => {
    if (revealSignal !== lastRevealRef.current) {
      lastRevealRef.current = revealSignal;
      if (!allSolved && groups.length === 4) handleRevealAll();
    }
  }, [revealSignal, allSolved, groups.length, handleRevealAll]);

  useEffect(() => {
    onStatusChange?.({
      canClear: !allSolved && selected.length > 0,
      canReveal: groups.length === 4 && !allSolved,
      solved: allSolved,
      onNext: handleNewBoard,
    });
  }, [onStatusChange, groups.length, allSolved, selected.length, handleNewBoard]);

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
        setHintText(oneAway ? 'One away!' : null);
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
        gap: '0.9rem',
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

      <p className="game-instruction">Group into 4 shared-root families</p>

      {/* Solved Root Family Boxes — compact, icon+root vertically centered left, meaning right-aligned, zero checkmarks */}
      {solvedRootIds.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
          {solvedRootIds.map((rid) => {
            const g = groups.find((x) => x.root.id === rid);
            if (!g) return null;
            const style = getOriginVisualStyle(g.root.lang, g.root.langName);
            return (
              <div
                key={rid}
                className="view-enter"
                style={{
                  padding: '0.68rem 0.88rem',
                  borderRadius: 'var(--radius-md)',
                  background: style.bg,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.38rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.46rem', flexShrink: 0 }}>
                    <OriginIconCircle lang={g.root.lang} langName={g.root.langName} size={24} iconSize={18} />
                    <button
                      type="button"
                      onClick={() => onSelectRoot(g.root.id)}
                      className="word-specimen"
                      style={{ fontSize: '1.14rem', fontWeight: 500, fontStyle: 'italic', color: style.color, padding: 0, lineHeight: 1.1 }}
                    >
                      {sanitizeHistoricalForm(g.root.form)}
                    </button>
                  </div>
                  <span
                    style={{
                      fontSize: '0.84rem',
                      color: 'var(--ink-secondary)',
                      textAlign: 'right',
                      lineHeight: 1.28,
                      minWidth: 0,
                    }}
                  >
                    “{g.root.meaning}”
                  </span>
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'baseline',
                    gap: '0.16rem 0.36rem',
                    paddingTop: '0.36rem',
                    borderTop: '1px solid color-mix(in srgb, var(--ink-primary) 12%, transparent)',
                  }}
                >
                  {g.words.map((w, idx) => (
                    <React.Fragment key={w}>
                      {idx > 0 && (
                        <span style={{ color: 'var(--ink-muted)', fontSize: '0.8rem', userSelect: 'none' }} aria-hidden="true">
                          ·
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => onSelectWord(w)}
                        className="word-specimen"
                        style={{
                          fontSize: '0.94rem',
                          fontWeight: 500,
                          color: 'var(--ink-primary)',
                          padding: '0.02rem 0.06rem',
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

      {/* Deterministic Column-Count Word Grid (always consistent for a given screen width) */}
      {remainingWords.length > 0 && (
        <div className="rc-word-grid">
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
                  padding: '0.78rem 0.3rem 0.68rem',
                  borderRadius: 'var(--radius-md)',
                  background: bg,
                  border: `1.5px solid ${border}`,
                  color,
                  fontSize: 'clamp(1.04rem, 3.2vw, 1.18rem)',
                  fontWeight: 500,
                  lineHeight: 1.05,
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

      {!allSolved && hintText && (
        <div style={{ fontSize: '0.88rem', fontWeight: 500, color: 'var(--accent-amber)' }}>
          {hintText}
        </div>
      )}

      {allSolved && !stickyFooter && (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button className="btn btn-primary game-next-btn" onClick={handleNewBoard}>
            Next
          </button>
        </div>
      )}
    </div>
  );
};
