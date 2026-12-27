import React, { useMemo, useState } from 'react';
import { ArrowRight, Hammer, RefreshCw, Volume2 } from 'lucide-react';
import { loadWordDossier, type LexiconCore } from '../lib/lexiconStore';
import { playWordPronunciation } from '../lib/ipaData';
import type { GameStageStatus } from '../lib/gameControls';
import { useGameAdvance } from '../lib/useSwipe';
import forgeJson from '../data/games/word-forge.json';

type ForgeRole = 'prefix' | 'root' | 'suffix';

interface ForgePiece {
  text: string;
  means: string;
  kind: ForgeRole;
}

interface ForgeWord {
  word: string;
  clue: string;
  literal: string;
  /** One part per role, in order. Together they spell the word. */
  parts: ForgePiece[];
  decoys: ForgePiece[];
}

/** Written by hand; scripts/check_games.py guards the file. */
const FORGE_WORDS = forgeJson.words as ForgeWord[];

const ROLE_TONE: Record<ForgeRole, { bg: string; color: string; label: string }> = {
  prefix: { bg: 'var(--morph-prefix-bg)', color: 'var(--morph-prefix-ink)', label: 'PREFIX' },
  root: { bg: 'var(--morph-root-bg)', color: 'var(--morph-root-ink)', label: 'ROOT' },
  suffix: { bg: 'var(--morph-suffix-bg)', color: 'var(--morph-suffix-ink)', label: 'SUFFIX' },
};

const EXTRA_DECOYS = forgeJson.pool as ForgePiece[];

const SMALL_WORDS = new Set(['to', 'of', 'the', 'a', 'an', 'in', 'on', 'for', 'and', 'or', 'not', 'be']);
const senseWords = (s: string) =>
  s.toLowerCase().replace(/\([^)]*\)/g, '').split(/[^\p{L}]+/u).filter((w) => w && !SMALL_WORDS.has(w));

/** A decoy that is the right part in another spelling (pro-, proto-), or means the same, would be just as right. */
function tooClose(a: ForgePiece, b: ForgePiece): boolean {
  if (a.text.startsWith(b.text) || b.text.startsWith(a.text)) return true;
  const other = new Set(senseWords(b.means));
  return senseWords(a.means).some((w) => other.has(w));
}

function seededShuffle<T>(items: T[], seed: string): T[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    h = (Math.imul(h ^ (h >>> 15), 2246822507) + 1013904223) >>> 0;
    const j = h % (i + 1);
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

const SAME_STEM_POS_SIBLINGS = new Set([
  'euphoric',
  'introspective',
  'magnanimity',
  'unanimity',
  'contradictory',
  'predictive',
  'valedictory',
  'empathic',
  'synchronous',
  'autonomic',
  'autonomous',
  'anarchic',
  'anarchist',
  'symphonic',
  'metamorphic',
  'philanthropic',
  'philosophic',
  'agoraphobic',
  'resonance',
  'resonate',
  'incredulity',
  'ambiguity',
  'superfluity',
  'precocity',
  'anonymity',
  'symmetric',
]);

interface WordForgeGameProps {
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

export const WordForgeGame: React.FC<WordForgeGameProps> = ({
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
  const deckRef = React.useRef<number[]>(buildShuffledIndices(FORGE_WORDS.length));
  const [index, setIndex] = useState<number>(() => deckRef.current.pop() ?? 0);
  const [slots, setSlots] = useState<Partial<Record<ForgeRole, ForgePiece>>>({});
  const [solved, setSolved] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [litPeeked, setLitPeeked] = useState(false);
  const [solvedIpa, setSolvedIpa] = useState<string | null>(null);
  const [solvedAudioUrl, setSolvedAudioUrl] = useState<string | undefined>(undefined);
  const [speaking, setSpeaking] = useState(false);
  const lastResetRef = React.useRef(resetSignal);
  const lastClearRef = React.useRef(clearSignal);
  const lastRevealRef = React.useRef(revealSignal);

  const challenge = FORGE_WORDS[index % FORGE_WORDS.length];
  const columns = useMemo<ForgeRole[]>(() => challenge.parts.map((s) => s.kind), [challenge]);
  const filledCount = columns.filter((r) => Boolean(slots[r])).length;

  React.useEffect(() => {
    setLitPeeked(false);
    setSolvedIpa(null);
    setSolvedAudioUrl(undefined);
  }, [challenge.word, index]);

  React.useEffect(() => {
    if (!solved || !core) return;
    let cancelled = false;
    loadWordDossier(core, challenge.word.toLowerCase())
      .then((d) => {
        if (cancelled || !d) return;
        setSolvedIpa(d.ipa.us || d.ipa.uk || null);
        setSolvedAudioUrl(d.audio?.us || d.audio?.uk);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [solved, core, challenge.word]);

  const handleSpeakSolved = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (speaking) return;
    setSpeaking(true);
    try {
      await playWordPronunciation(challenge.word, solvedAudioUrl, 'us');
    } finally {
      setSpeaking(false);
    }
  };

  const handleNext = React.useCallback(() => {
    setIndex((cur) => {
      if (deckRef.current.length === 0) {
        deckRef.current = buildShuffledIndices(FORGE_WORDS.length);
      }
      let next = deckRef.current.pop() ?? 0;
      if (next === cur && FORGE_WORDS.length > 1) {
        if (deckRef.current.length === 0) {
          deckRef.current = buildShuffledIndices(FORGE_WORDS.length);
        }
        next = deckRef.current.pop() ?? ((cur + 1) % FORGE_WORDS.length);
      }
      return next;
    });
    setSlots({});
    setSolved(false);
    setRevealed(false);
    setLitPeeked(false);
  }, []);

  const handleReveal = React.useCallback(() => {
    const solvedSlots: Partial<Record<ForgeRole, ForgePiece>> = {};
    for (const p of challenge.parts) solvedSlots[p.kind] = p;
    setSlots(solvedSlots);
    setSolved(true);
    setRevealed(true);
  }, [challenge]);

  React.useEffect(() => {
    if (resetSignal !== lastResetRef.current) {
      lastResetRef.current = resetSignal;
      handleNext();
    }
  }, [resetSignal, handleNext]);

  React.useEffect(() => {
    if (clearSignal !== lastClearRef.current) {
      lastClearRef.current = clearSignal;
      if (!solved) setSlots({});
    }
  }, [clearSignal, solved]);

  React.useEffect(() => {
    if (revealSignal !== lastRevealRef.current) {
      lastRevealRef.current = revealSignal;
      if (!solved) handleReveal();
    }
  }, [revealSignal, solved, handleReveal]);

  React.useEffect(() => {
    onStatusChange?.({
      canClear: !solved && filledCount > 0,
      canReveal: !solved,
      solved,
      onNext: handleNext,
    });
  }, [onStatusChange, solved, filledCount, handleNext]);

  const columnTiles = useMemo(() => {
    const map: Record<ForgeRole, ForgePiece[]> = { prefix: [], root: [], suffix: [] };
    for (const p of [...challenge.parts, ...challenge.decoys]) {
      map[p.kind].push(p);
    }
    const solPrefix = challenge.parts.find((p) => p.kind === 'prefix')?.text || '';
    const solRoot = challenge.parts.find((p) => p.kind === 'root')?.text || '';
    const targetPerColumn = 4;
    for (const role of columns) {
      const right = challenge.parts.find((p) => p.kind === role)!;
      const extraCandidates = seededShuffle(
        EXTRA_DECOYS.filter((p) => p.kind === role),
        `pool:${challenge.word}:${role}:${index}`
      );
      for (const cand of extraCandidates) {
        if (map[role].length >= targetPerColumn) break;
        if (tooClose(cand, right) || map[role].some((p) => p.text === cand.text)) continue;
        if (role === 'suffix') {
          const siblingWord = `${solPrefix}${solRoot}${cand.text}`.toLowerCase();
          if (SAME_STEM_POS_SIBLINGS.has(siblingWord) || core?.indexMap.has(siblingWord)) {
            continue;
          }
        }
        map[role].push(cand);
      }
      map[role] = seededShuffle(map[role], `${challenge.word}:${role}:${index}`);
    }
    return map;
  }, [challenge, columns, index, core]);

  const forgedWord = columns.map((r) => slots[r]?.text || '').join('');
  const isWrongFull = !solved && filledCount === columns.length && forgedWord !== challenge.word;
  const isForgedRealWord = Boolean(isWrongFull && core?.indexMap.has(forgedWord.toLowerCase()));

  const handleTogglePiece = (piece: ForgePiece) => {
    if (solved) return;
    setSlots((prev) => {
      const next = { ...prev };
      if (next[piece.kind]?.text === piece.text) {
        delete next[piece.kind];
      } else {
        next[piece.kind] = piece;
      }

      const allFilled = columns.every((r) => Boolean(next[r]));
      if (allFilled) {
        const candidate = columns.map((r) => next[r]!.text).join('');
        if (candidate === challenge.word) {
          setSolved(true);
        }
      }
      return next;
    });
  };

  const handleClearSlot = (role: ForgeRole) => {
    if (solved) return;
    setSlots((prev) => {
      const next = { ...prev };
      delete next[role];
      return next;
    });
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
        gap: '0.9rem',
        transform: advanceSwipe.offsetX ? `translateX(${advanceSwipe.offsetX}px)` : undefined,
        transition: advanceSwipe.isDragging ? 'none' : 'transform 180ms var(--ease-smooth)',
      }}
    >
      {!hideHeader && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
            <Hammer size={15} style={{ color: 'var(--accent)' }} />
            <span className="eyebrow" style={{ color: 'var(--accent)' }}>
              Word Forge
            </span>
          </div>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            {onOpenGames && (
              <button
                onClick={onOpenGames}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  color: 'var(--accent)',
                }}
              >
                All games <ArrowRight size={14} />
              </button>
            )}
            <button
              className="bare-icon-btn"
              onClick={handleNext}
              aria-label="New word forge"
              title="New random word"
              style={{ padding: '0.32rem' }}
            >
              <RefreshCw size={17} />
            </button>
          </div>
        </div>
      )}

      {/* Definition & Progressive 5s Unblurring LIT. Clue Banner */}
      <div
        style={{
          padding: '0.72rem 0.95rem',
          borderRadius: 'var(--radius-md)',
          background: 'var(--bg-subtle)',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.26rem',
        }}
      >
        <div style={{ fontSize: 'clamp(1.02rem, 3.2vw, 1.15rem)', fontWeight: 600, color: 'var(--ink-primary)', lineHeight: 1.35 }}>
          “{challenge.clue}”
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.6rem',
            flexWrap: 'wrap',
            fontSize: '0.94rem',
            color: 'var(--ink-secondary)',
            lineHeight: 1.35,
          }}
        >
          <div style={{ minWidth: 0 }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.08em', color: 'var(--accent)', marginRight: '0.4rem' }}>
              LIT.
            </span>
            <span
              key={`${index}-${challenge.word}`}
              role={!solved ? 'button' : undefined}
              tabIndex={!solved ? 0 : undefined}
              aria-label={!solved && !litPeeked ? 'Tap to peek literal meaning' : undefined}
              title={!solved && !litPeeked ? 'Tap to peek' : undefined}
              onClick={!solved ? () => setLitPeeked((v) => !v) : undefined}
              onKeyDown={
                !solved
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setLitPeeked((v) => !v);
                      }
                    }
                  : undefined
              }
              className={`word-specimen ${solved || litPeeked ? '' : 'lit-unblur'}`}
              style={{
                fontStyle: 'italic',
                cursor: !solved ? 'pointer' : 'default',
              }}
            >
              “{challenge.literal}”
            </span>
          </div>

          {solved && (solvedIpa || solvedAudioUrl || core) && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.32rem', flexShrink: 0 }}>
              {solvedIpa && (
                <span className="mono-ipa" style={{ fontSize: '0.95rem', fontWeight: 500, color: 'var(--ipa-accent)' }}>
                  {solvedIpa}
                </span>
              )}
              <button
                type="button"
                className="bare-icon-btn"
                onClick={handleSpeakSolved}
                aria-label={`Pronounce ${challenge.word}`}
                title={`Hear ${challenge.word}`}
                style={{ padding: '0.18rem', color: speaking ? 'var(--ipa-accent)' : 'var(--ink-secondary)' }}
              >
                <Volume2 size={16} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Column Headers + Fixed-Height Anvil Row (merges smoothly into one combined word with ZERO height shift!) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.42rem' }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))`,
            gap: '0.5rem',
            opacity: solved ? 0.45 : 1,
            transition: 'opacity 240ms ease',
          }}
        >
          {columns.map((role) => (
            <div
              key={role}
              style={{
                fontSize: '0.68rem',
                fontWeight: 700,
                letterSpacing: '0.08em',
                color: ROLE_TONE[role].color,
                textAlign: 'center',
              }}
            >
              {ROLE_TONE[role].label}
            </div>
          ))}
        </div>

        <div className="wf-anvil-shell">
          {/* Playing slots */}
          <div
            className={`wf-anvil-slots ${solved ? 'merged' : ''}`}
            style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}
          >
            {columns.map((role) => {
              const tone = ROLE_TONE[role];
              const slotted = slots[role];
              return (
                <button
                  key={role}
                  type="button"
                  disabled={!slotted || solved}
                  onClick={() => slotted && handleClearSlot(role)}
                  style={{
                    width: '100%',
                    minHeight: '48px',
                    padding: '0.38rem 0.45rem',
                    borderRadius: 'var(--radius-md)',
                    border: `1.5px ${slotted ? 'solid' : 'dashed'} ${
                      isWrongFull ? 'var(--accent-amber)' : slotted ? tone.color : 'var(--border-strong)'
                    }`,
                    background: isWrongFull
                      ? 'var(--accent-amber-soft)'
                      : slotted
                        ? 'var(--bg-surface)'
                        : 'var(--bg-canvas)',
                    color: isWrongFull ? 'var(--accent-amber)' : slotted ? tone.color : 'var(--ink-muted)',
                    fontFamily: slotted ? 'var(--font-serif)' : 'var(--font-sans)',
                    fontSize: slotted ? '1.16rem' : '0.82rem',
                    fontWeight: 500,
                    cursor: slotted && !solved ? 'pointer' : 'default',
                    transition: 'all 140ms ease',
                  }}
                  title={slotted ? `Remove ${slotted.text}` : undefined}
                >
                  {slotted
                    ? role === 'prefix'
                      ? `${slotted.text}-`
                      : role === 'suffix'
                        ? `-${slotted.text}`
                        : slotted.text
                    : '—'}
                </button>
              );
            })}
          </div>

          {/* Merged combined word overlay (exact same height — zero page shift, zero checkmark!) */}
          <button
            type="button"
            tabIndex={solved ? 0 : -1}
            onClick={() => solved && onSelectWord(challenge.word)}
            className={`wf-anvil-merged ${solved ? 'visible' : ''} ${solved && !revealed ? 'win-glow' : ''}`}
            aria-label={`Open ${challenge.word}`}
            title={`Explore “${challenge.word}”`}
            style={{
              borderColor: revealed ? 'var(--border-strong)' : 'var(--accent-sage)',
              background: revealed ? 'var(--bg-surface)' : 'var(--accent-sage-soft)',
            }}
          >
            <span className="display-word" style={{ fontSize: 'clamp(1.5rem, 4.8vw, 1.85rem)', letterSpacing: '-0.015em' }}>
              {challenge.parts.map((p) => (
                <span key={p.kind} style={{ color: ROLE_TONE[p.kind].color }}>
                  {p.text}
                </span>
              ))}
            </span>
          </button>
        </div>

        {/* Fragment Columns — remain in place and softly grey out on solve so layout height never shifts */}
        <div
          className={`wf-columns-wrap ${solved ? 'dimmed' : ''}`}
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))`,
            gap: '0.5rem',
          }}
        >
          {columns.map((role) => {
            const tone = ROLE_TONE[role];
            const slotted = slots[role];
            const tiles = columnTiles[role];
            return (
              <div key={role} style={{ display: 'flex', flexDirection: 'column', gap: '0.38rem', minWidth: 0 }}>
                {tiles.map((tile) => {
                  const isPicked = slotted?.text === tile.text;
                  return (
                    <button
                      key={tile.text}
                      type="button"
                      tabIndex={solved ? -1 : 0}
                      onClick={() => handleTogglePiece(tile)}
                      style={{
                        width: '100%',
                        minHeight: '56px',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'flex-start',
                        justifyContent: 'center',
                        gap: '0.12rem',
                        padding: '0.44rem 0.62rem',
                        borderRadius: 'var(--radius-md)',
                        background: isPicked ? 'var(--bg-inset)' : tone.bg,
                        border: `1.5px solid ${isPicked ? tone.color : 'transparent'}`,
                        opacity: isPicked && !solved ? 0.55 : 1,
                        textAlign: 'left',
                        transition: 'opacity 140ms ease, border-color 140ms ease',
                      }}
                    >
                      <span className="word-specimen" style={{ fontSize: '1.08rem', fontWeight: 500, color: tone.color, lineHeight: 1.15 }}>
                        {role === 'prefix' ? `${tile.text}-` : role === 'suffix' ? `-${tile.text}` : tile.text}
                      </span>
                      <span style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', lineHeight: 1.24 }}>
                        {tile.means}
                      </span>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {isWrongFull && (
        <div style={{ fontSize: '0.88rem', fontWeight: 500, color: 'var(--accent-amber)' }}>
          {isForgedRealWord
            ? `“${forgedWord}” is a real word, but doesn’t match the clue above — swap a piece!`
            : `“${forgedWord}” isn’t quite right — swap any piece above`}
        </div>
      )}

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
