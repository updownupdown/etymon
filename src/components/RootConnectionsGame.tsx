import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, Grid2X2, RefreshCw } from 'lucide-react';
import type { RootEntry } from '../types/lexicon';
import type { LexiconCore } from '../lib/lexiconStore';
import { sanitizeHistoricalForm } from './LinguisticPrimitives';
import { getOriginVisualStyle, OriginIconCircle } from './OriginBadge';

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

  // Shuffle eligible roots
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

    // Gather clean recognizable words belonging exclusively to this root among our 4 chosen groups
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

    // Shuffle candidates and pick 4 with distinct opening 3-letter stems so it's a real puzzle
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
      // Ensure no previously selected word also belongs to this root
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
}

export const RootConnectionsGame: React.FC<RootConnectionsGameProps> = ({
  core,
  onSelectWord,
  onSelectRoot,
  onOpenGames,
}) => {
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 10000));
  const [selected, setSelected] = useState<string[]>([]);
  const [solvedRootIds, setSolvedRootIds] = useState<string[]>([]);
  const [hintText, setHintText] = useState<string | null>(null);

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

  const handleToggle = (word: string) => {
    setHintText(null);
    setSelected((prev) => {
      if (prev.includes(word)) {
        return prev.filter((w) => w !== word);
      }
      if (prev.length >= 4) return prev;
      const next = [...prev, word];
      if (next.length === 4) {
        // Auto-check against unsolved groups
        const matched = groups.find(
          (g) => !solvedRootIds.includes(g.root.id) && next.every((w) => g.words.includes(w))
        );
        if (matched) {
          setSolvedRootIds((cur) => [...cur, matched.root.id]);
          return [];
        }
        // Check if 3 of 4 belong to one group ("One away!")
        const oneAway = groups.some(
          (g) => !solvedRootIds.includes(g.root.id) && next.filter((w) => g.words.includes(w)).length === 3
        );
        setHintText(oneAway ? 'One away! Tap a highlighted word to swap it.' : 'Not a shared root — tap any highlighted word to swap.');
      }
      return next;
    });
  };

  const handleNewBoard = () => {
    setSeed((s) => s + 1 + Math.floor(Math.random() * 23));
    setSelected([]);
    setSolvedRootIds([]);
    setHintText(null);
  };

  const handleRevealAll = () => {
    setSolvedRootIds(groups.map((g) => g.root.id));
    setSelected([]);
    setHintText(null);
  };

  if (groups.length < 4) {
    return (
      <div className="card" style={{ padding: '2rem', textAlign: 'center', color: 'var(--ink-muted)' }}>
        Loading 4×4 root grid…
      </div>
    );
  }

  return (
    <div
      className={`card ${allSolved ? 'celebrate' : ''}`}
      style={{ padding: '1.35rem 1.45rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}
    >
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

      <div style={{ fontSize: '0.96rem', color: 'var(--ink-secondary)' }}>
        Group the 16 words into 4 families of 4 that each share an ancient root.
      </div>

      {/* Solved Root Family Banners */}
      {solvedRootIds.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {solvedRootIds.map((rid) => {
            const g = groups.find((x) => x.root.id === rid);
            if (!g) return null;
            const style = getOriginVisualStyle(g.root.lang, g.root.langName);
            return (
              <div
                key={rid}
                className="view-enter"
                style={{
                  padding: '0.72rem 0.95rem',
                  borderRadius: 'var(--radius-md)',
                  background: style.bg,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.32rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                    <OriginIconCircle lang={g.root.lang} langName={g.root.langName} size={24} iconSize={13} />
                    <button
                      type="button"
                      onClick={() => onSelectRoot(g.root.id)}
                      className="word-specimen"
                      style={{ fontSize: '1.14rem', fontWeight: 700, fontStyle: 'italic', color: style.color, padding: 0 }}
                    >
                      {sanitizeHistoricalForm(g.root.form)}
                    </button>
                    <span style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>“{g.root.meaning}”</span>
                  </div>
                  <Check size={16} style={{ color: style.color }} />
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                  {g.words.map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => onSelectWord(w)}
                      className="word-specimen"
                      style={{
                        fontSize: '0.96rem',
                        fontWeight: 600,
                        color: 'var(--ink-primary)',
                        padding: '0.12rem 0.5rem',
                        borderRadius: 'var(--radius-pill)',
                        background: 'var(--bg-surface)',
                      }}
                    >
                      {w}
                    </button>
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
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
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
                  padding: '0.72rem 0.25rem',
                  borderRadius: 'var(--radius-md)',
                  background: bg,
                  border: `1.5px solid ${border}`,
                  color,
                  fontSize: 'clamp(0.88rem, 2.8vw, 1.06rem)',
                  fontWeight: 600,
                  textAlign: 'center',
                  overflowWrap: 'anywhere',
                  transition: 'all 140ms ease',
                }}
              >
                {w}
              </button>
            );
          })}
        </div>
      )}

      {/* Footer */}
      {!allSolved ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', minHeight: '24px' }}>
          {hintText ? (
            <span style={{ fontSize: '0.88rem', fontWeight: 500, color: 'var(--accent-amber)' }}>
              {hintText}
            </span>
          ) : (
            <span style={{ fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
              {selected.length} of 4 selected · {solvedRootIds.length}/4 families found
            </span>
          )}
          <button type="button" onClick={handleRevealAll} style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--ink-muted)' }}>
            Reveal all
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem' }}>
          <span style={{ fontSize: '0.92rem', fontWeight: 600, color: 'var(--accent-sage)' }}>
            All 4 ancient root families connected!
          </span>
          <button className="btn btn-primary btn-sm" onClick={handleNewBoard}>
            New Board →
          </button>
        </div>
      )}
    </div>
  );
};
