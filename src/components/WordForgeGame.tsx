import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Check, Flame, Hammer, RefreshCw, RotateCcw } from 'lucide-react';
import type { MorphemeKind } from '../lib/morphemes';

interface ForgePiece {
  id: string;
  text: string;
  meaning: string;
  kind: MorphemeKind;
}

interface ForgeChallenge {
  word: string;
  clue: string;
  literal: string;
  solution: ForgePiece[];
  decoys: ForgePiece[];
}

const FORGE_CHALLENGES: ForgeChallenge[] = [
  {
    word: 'perspicacious',
    clue: 'Keenly perceptive and quick to understand',
    literal: 'seeing right through',
    solution: [
      { id: 'per', text: 'per', meaning: 'through', kind: 'prefix' },
      { id: 'spic', text: 'spic', meaning: 'to look', kind: 'root' },
      { id: 'acious', text: 'acious', meaning: 'inclined to', kind: 'suffix' },
    ],
    decoys: [
      { id: 'circum', text: 'circum', meaning: 'around', kind: 'prefix' },
      { id: 'loqu', text: 'loqu', meaning: 'to speak', kind: 'root' },
      { id: 'less', text: 'less', meaning: 'without', kind: 'suffix' },
    ],
  },
  {
    word: 'circumspect',
    clue: 'Cautious and watchful before taking action',
    literal: 'looking all around',
    solution: [
      { id: 'circum', text: 'circum', meaning: 'around', kind: 'prefix' },
      { id: 'spect', text: 'spect', meaning: 'to look, watch', kind: 'root' },
    ],
    decoys: [
      { id: 'retro', text: 'retro', meaning: 'backward', kind: 'prefix' },
      { id: 'dict', text: 'dict', meaning: 'to speak', kind: 'root' },
      { id: 'trans', text: 'trans', meaning: 'across', kind: 'prefix' },
    ],
  },
  {
    word: 'mellifluous',
    clue: 'Sweet, smooth, and musical to hear',
    literal: 'flowing like honey',
    solution: [
      { id: 'melli', text: 'melli', meaning: 'honey', kind: 'prefix' },
      { id: 'flu', text: 'flu', meaning: 'to flow', kind: 'root' },
      { id: 'ous', text: 'ous', meaning: 'full of', kind: 'suffix' },
    ],
    decoys: [
      { id: 'bene', text: 'bene', meaning: 'well, good', kind: 'prefix' },
      { id: 'luc', text: 'luc', meaning: 'light', kind: 'root' },
      { id: 'ism', text: 'ism', meaning: 'doctrine', kind: 'suffix' },
    ],
  },
  {
    word: 'anachronism',
    clue: 'Something belonging to a different historical era',
    literal: 'placed backward in time',
    solution: [
      { id: 'ana', text: 'ana', meaning: 'back, against', kind: 'prefix' },
      { id: 'chron', text: 'chron', meaning: 'time', kind: 'root' },
      { id: 'ism', text: 'ism', meaning: 'state or instance', kind: 'suffix' },
    ],
    decoys: [
      { id: 'syn', text: 'syn', meaning: 'together', kind: 'prefix' },
      { id: 'path', text: 'path', meaning: 'feeling', kind: 'root' },
      { id: 'al', text: 'al', meaning: 'relating to', kind: 'suffix' },
    ],
  },
  {
    word: 'benediction',
    clue: 'A spoken blessing or expression of goodwill',
    literal: 'speaking well',
    solution: [
      { id: 'bene', text: 'bene', meaning: 'well, good', kind: 'prefix' },
      { id: 'dict', text: 'dict', meaning: 'to say, speak', kind: 'root' },
      { id: 'ion', text: 'ion', meaning: 'act of', kind: 'suffix' },
    ],
    decoys: [
      { id: 'male', text: 'male', meaning: 'badly, ill', kind: 'prefix' },
      { id: 'fer', text: 'fer', meaning: 'to carry', kind: 'root' },
      { id: 'ous', text: 'ous', meaning: 'full of', kind: 'suffix' },
    ],
  },
  {
    word: 'malediction',
    clue: 'A spoken curse or harsh condemnation',
    literal: 'speaking ill',
    solution: [
      { id: 'male', text: 'male', meaning: 'badly, ill', kind: 'prefix' },
      { id: 'dict', text: 'dict', meaning: 'to say, speak', kind: 'root' },
      { id: 'ion', text: 'ion', meaning: 'act of', kind: 'suffix' },
    ],
    decoys: [
      { id: 'bene', text: 'bene', meaning: 'well, good', kind: 'prefix' },
      { id: 'voc', text: 'voc', meaning: 'voice', kind: 'root' },
      { id: 'ary', text: 'ary', meaning: 'place for', kind: 'suffix' },
    ],
  },
  {
    word: 'ephemeral',
    clue: 'Fleeting and lasting for a very short time',
    literal: 'lasting a single day',
    solution: [
      { id: 'eph', text: 'eph', meaning: 'upon, for', kind: 'prefix' },
      { id: 'hemer', text: 'hemer', meaning: 'day (Greek hēmera)', kind: 'root' },
      { id: 'al', text: 'al', meaning: 'pertaining to', kind: 'suffix' },
    ],
    decoys: [
      { id: 'peri', text: 'peri', meaning: 'around', kind: 'prefix' },
      { id: 'chron', text: 'chron', meaning: 'time', kind: 'root' },
      { id: 'ist', text: 'ist', meaning: 'one who', kind: 'suffix' },
    ],
  },
  {
    word: 'soliloquy',
    clue: 'Voicing one’s inner thoughts aloud while alone',
    literal: 'speaking alone',
    solution: [
      { id: 'soli', text: 'soli', meaning: 'alone', kind: 'prefix' },
      { id: 'loqu', text: 'loqu', meaning: 'to speak', kind: 'root' },
      { id: 'y', text: 'y', meaning: 'act of', kind: 'suffix' },
    ],
    decoys: [
      { id: 'col', text: 'col', meaning: 'together', kind: 'prefix' },
      { id: 'vid', text: 'vid', meaning: 'to see', kind: 'root' },
      { id: 'ment', text: 'ment', meaning: 'result', kind: 'suffix' },
    ],
  },
  {
    word: 'verisimilitude',
    clue: 'The convincing appearance of being true or real',
    literal: 'likeness to truth',
    solution: [
      { id: 'veri', text: 'veri', meaning: 'true', kind: 'prefix' },
      { id: 'simil', text: 'simil', meaning: 'like, similar', kind: 'root' },
      { id: 'itude', text: 'itude', meaning: 'quality or state', kind: 'suffix' },
    ],
    decoys: [
      { id: 'equi', text: 'equi', meaning: 'equal', kind: 'prefix' },
      { id: 'lumin', text: 'lumin', meaning: 'light', kind: 'root' },
      { id: 'able', text: 'able', meaning: 'capable of', kind: 'suffix' },
    ],
  },
  {
    word: 'metaphor',
    clue: 'Describing one thing in terms of another',
    literal: 'carrying meaning across',
    solution: [
      { id: 'meta', text: 'meta', meaning: 'across, over', kind: 'prefix' },
      { id: 'phor', text: 'phor', meaning: 'to carry', kind: 'root' },
    ],
    decoys: [
      { id: 'para', text: 'para', meaning: 'beside', kind: 'prefix' },
      { id: 'gnos', text: 'gnos', meaning: 'knowledge', kind: 'root' },
      { id: 'trop', text: 'trop', meaning: 'turn', kind: 'root' },
    ],
  },
  {
    word: 'euphoria',
    clue: 'Intense elation and buoyant well-being',
    literal: 'bearing well',
    solution: [
      { id: 'eu', text: 'eu', meaning: 'well, good', kind: 'prefix' },
      { id: 'phor', text: 'phor', meaning: 'to bear, carry', kind: 'root' },
      { id: 'ia', text: 'ia', meaning: 'state or condition', kind: 'suffix' },
    ],
    decoys: [
      { id: 'dys', text: 'dys', meaning: 'bad, difficult', kind: 'prefix' },
      { id: 'path', text: 'path', meaning: 'feeling', kind: 'root' },
      { id: 'ic', text: 'ic', meaning: 'pertaining to', kind: 'suffix' },
    ],
  },
  {
    word: 'equivocate',
    clue: 'To use ambiguous wording to avoid committing',
    literal: 'calling with equal voice',
    solution: [
      { id: 'equi', text: 'equi', meaning: 'equal', kind: 'prefix' },
      { id: 'voc', text: 'voc', meaning: 'voice, call', kind: 'root' },
      { id: 'ate', text: 'ate', meaning: 'to make or use', kind: 'suffix' },
    ],
    decoys: [
      { id: 'uni', text: 'uni', meaning: 'one, single', kind: 'prefix' },
      { id: 'dict', text: 'dict', meaning: 'to say', kind: 'root' },
      { id: 'ous', text: 'ous', meaning: 'full of', kind: 'suffix' },
    ],
  },
  {
    word: 'evanescent',
    clue: 'Fading swiftly out of sight, memory, or existence',
    literal: 'beginning to vanish away',
    solution: [
      { id: 'e', text: 'e', meaning: 'out, away', kind: 'prefix' },
      { id: 'van', text: 'van', meaning: 'empty, vanish', kind: 'root' },
      { id: 'escent', text: 'escent', meaning: 'beginning to become', kind: 'suffix' },
    ],
    decoys: [
      { id: 're', text: 're', meaning: 'again, back', kind: 'prefix' },
      { id: 'splend', text: 'splend', meaning: 'to shine', kind: 'root' },
      { id: 'ive', text: 'ive', meaning: 'tending to', kind: 'suffix' },
    ],
  },
  {
    word: 'diagnosis',
    clue: 'Identifying an illness or cause by examining signs',
    literal: 'knowing thoroughly apart',
    solution: [
      { id: 'dia', text: 'dia', meaning: 'apart, through', kind: 'prefix' },
      { id: 'gnos', text: 'gnos', meaning: 'knowledge', kind: 'root' },
      { id: 'is', text: 'is', meaning: 'process or state', kind: 'suffix' },
    ],
    decoys: [
      { id: 'pro', text: 'pro', meaning: 'beforehand', kind: 'prefix' },
      { id: 'ly', text: 'ly', meaning: 'to loosen', kind: 'root' },
      { id: 'al', text: 'al', meaning: 'relating to', kind: 'suffix' },
    ],
  },
  {
    word: 'nostalgia',
    clue: 'A wistful, bittersweet longing for the past',
    literal: 'ache for homecoming',
    solution: [
      { id: 'nost', text: 'nost', meaning: 'homecoming', kind: 'root' },
      { id: 'alg', text: 'alg', meaning: 'pain, ache', kind: 'root' },
      { id: 'ia', text: 'ia', meaning: 'condition', kind: 'suffix' },
    ],
    decoys: [
      { id: 'chron', text: 'chron', meaning: 'time', kind: 'root' },
      { id: 'path', text: 'path', meaning: 'feeling', kind: 'root' },
      { id: 'ism', text: 'ism', meaning: 'doctrine', kind: 'suffix' },
    ],
  },
  {
    word: 'pellucid',
    clue: 'Translucently clear in light, style, or meaning',
    literal: 'shining right through',
    solution: [
      { id: 'pel', text: 'pel', meaning: 'through (per-)', kind: 'prefix' },
      { id: 'luc', text: 'luc', meaning: 'light, clear', kind: 'root' },
      { id: 'id', text: 'id', meaning: 'adjective quality', kind: 'suffix' },
    ],
    decoys: [
      { id: 'ob', text: 'ob', meaning: 'against', kind: 'prefix' },
      { id: 'frag', text: 'frag', meaning: 'to break', kind: 'root' },
      { id: 'ary', text: 'ary', meaning: 'pertaining to', kind: 'suffix' },
    ],
  },
  {
    word: 'incisive',
    clue: 'Sharp, clear, and penetrating in thought or speech',
    literal: 'cutting cleanly into',
    solution: [
      { id: 'in', text: 'in', meaning: 'into', kind: 'prefix' },
      { id: 'cis', text: 'cis', meaning: 'to cut', kind: 'root' },
      { id: 'ive', text: 'ive', meaning: 'tending to', kind: 'suffix' },
    ],
    decoys: [
      { id: 'ex', text: 'ex', meaning: 'out of', kind: 'prefix' },
      { id: 'flu', text: 'flu', meaning: 'to flow', kind: 'root' },
      { id: 'less', text: 'less', meaning: 'without', kind: 'suffix' },
    ],
  },
  {
    word: 'panacea',
    clue: 'A universal cure or remedy for all difficulties',
    literal: 'cure for everything',
    solution: [
      { id: 'pan', text: 'pan', meaning: 'all, every', kind: 'prefix' },
      { id: 'ace', text: 'ace', meaning: 'cure, remedy', kind: 'root' },
      { id: 'a', text: 'a', meaning: 'noun ending', kind: 'suffix' },
    ],
    decoys: [
      { id: 'mono', text: 'mono', meaning: 'single, one', kind: 'prefix' },
      { id: 'trop', text: 'trop', meaning: 'turn', kind: 'root' },
      { id: 'ist', text: 'ist', meaning: 'specialist', kind: 'suffix' },
    ],
  },
  {
    word: 'disaster',
    clue: 'A sudden catastrophe or grave misfortune',
    literal: 'an ill-starred event',
    solution: [
      { id: 'dis', text: 'dis', meaning: 'bad, ill, apart', kind: 'prefix' },
      { id: 'aster', text: 'aster', meaning: 'star', kind: 'root' },
    ],
    decoys: [
      { id: 'con', text: 'con', meaning: 'together', kind: 'prefix' },
      { id: 'sider', text: 'sider', meaning: 'constellation', kind: 'root' },
      { id: 'cata', text: 'cata', meaning: 'down', kind: 'prefix' },
    ],
  },
  {
    word: 'companion',
    clue: 'A close comrade, partner, or fellow traveler',
    literal: 'one who breaks bread with you',
    solution: [
      { id: 'com', text: 'com', meaning: 'with, together', kind: 'prefix' },
      { id: 'pan', text: 'pan', meaning: 'bread (Latin pānis)', kind: 'root' },
      { id: 'ion', text: 'ion', meaning: 'one who shares', kind: 'suffix' },
    ],
    decoys: [
      { id: 'sym', text: 'sym', meaning: 'with', kind: 'prefix' },
      { id: 'vi', text: 'vi', meaning: 'road, way', kind: 'root' },
      { id: 'ary', text: 'ary', meaning: 'place for', kind: 'suffix' },
    ],
  },
  {
    word: 'trivial',
    clue: 'Ordinary, commonplace, or of little importance',
    literal: 'found at the three-way crossroads',
    solution: [
      { id: 'tri', text: 'tri', meaning: 'three', kind: 'prefix' },
      { id: 'vi', text: 'vi', meaning: 'road, way', kind: 'root' },
      { id: 'al', text: 'al', meaning: 'pertaining to', kind: 'suffix' },
    ],
    decoys: [
      { id: 'bi', text: 'bi', meaning: 'two', kind: 'prefix' },
      { id: 'limin', text: 'limin', meaning: 'threshold', kind: 'root' },
      { id: 'ous', text: 'ous', meaning: 'full of', kind: 'suffix' },
    ],
  },
  {
    word: 'introspection',
    clue: 'Examining one’s own thoughts and inner motives',
    literal: 'looking inward',
    solution: [
      { id: 'intro', text: 'intro', meaning: 'inward, within', kind: 'prefix' },
      { id: 'spect', text: 'spect', meaning: 'to look', kind: 'root' },
      { id: 'ion', text: 'ion', meaning: 'act or process', kind: 'suffix' },
    ],
    decoys: [
      { id: 'retro', text: 'retro', meaning: 'backward', kind: 'prefix' },
      { id: 'dict', text: 'dict', meaning: 'to speak', kind: 'root' },
      { id: 'ive', text: 'ive', meaning: 'tending to', kind: 'suffix' },
    ],
  },
  {
    word: 'entropy',
    clue: 'Gradual drift from order into randomness and disorder',
    literal: 'turning inward',
    solution: [
      { id: 'en', text: 'en', meaning: 'in, inside', kind: 'prefix' },
      { id: 'trop', text: 'trop', meaning: 'turn, transformation', kind: 'root' },
      { id: 'y', text: 'y', meaning: 'state or measure', kind: 'suffix' },
    ],
    decoys: [
      { id: 'exo', text: 'exo', meaning: 'outside', kind: 'prefix' },
      { id: 'chron', text: 'chron', meaning: 'time', kind: 'root' },
      { id: 'al', text: 'al', meaning: 'relating to', kind: 'suffix' },
    ],
  },
  {
    word: 'verdict',
    clue: 'A formal decision or finding reached in court',
    literal: 'a true saying',
    solution: [
      { id: 'ver', text: 'ver', meaning: 'true', kind: 'prefix' },
      { id: 'dict', text: 'dict', meaning: 'saying, speech', kind: 'root' },
    ],
    decoys: [
      { id: 'pre', text: 'pre', meaning: 'before', kind: 'prefix' },
      { id: 'loqu', text: 'loqu', meaning: 'to talk', kind: 'root' },
      { id: 'contra', text: 'contra', meaning: 'against', kind: 'prefix' },
    ],
  },
];

const KIND_TONE: Record<MorphemeKind, { bg: string; color: string; label: string }> = {
  prefix: { bg: 'var(--morph-prefix-bg)', color: 'var(--morph-prefix-ink)', label: 'PREFIX' },
  root: { bg: 'var(--morph-root-bg)', color: 'var(--morph-root-ink)', label: 'ROOT' },
  suffix: { bg: 'var(--morph-suffix-bg)', color: 'var(--morph-suffix-ink)', label: 'SUFFIX' },
  connector: { bg: 'var(--bg-subtle)', color: 'var(--ink-muted)', label: 'LINK' },
};

function seededShuffle<T>(items: T[], seed: string): T[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    const j = Math.abs(h) % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

interface WordForgeGameProps {
  onSelectWord: (wordId: string) => void;
  onWordForged?: () => void;
}

export const WordForgeGame: React.FC<WordForgeGameProps> = ({ onSelectWord, onWordForged }) => {
  const [index, setIndex] = useState(() => new Date().getDate() % FORGE_CHALLENGES.length);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [solved, setSolved] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [streak, setStreak] = useState(0);

  const challenge = FORGE_CHALLENGES[index % FORGE_CHALLENGES.length];

  const allTiles = useMemo(
    () => seededShuffle([...challenge.solution, ...challenge.decoys], `${challenge.word}:${index}`),
    [challenge, index]
  );

  const tileMap = useMemo(() => {
    const m = new Map<string, ForgePiece>();
    for (const t of allTiles) m.set(t.id, t);
    return m;
  }, [allTiles]);

  const selectedPieces = selectedIds.map((id) => tileMap.get(id)).filter((p): p is ForgePiece => Boolean(p));
  const forgedWord = selectedPieces.map((p) => p.text).join('');
  const targetCount = challenge.solution.length;
  const isWrongFull = !solved && selectedIds.length === targetCount && forgedWord !== challenge.word;

  const handleToggleTile = (tileId: string) => {
    if (solved) return;
    setSelectedIds((prev) => {
      if (prev.includes(tileId)) {
        return prev.filter((x) => x !== tileId);
      }
      if (prev.length >= targetCount) return prev;
      const next = [...prev, tileId];
      const nextWord = next.map((id) => tileMap.get(id)?.text || '').join('');
      if (next.length === targetCount && nextWord === challenge.word) {
        setSolved(true);
        setStreak((s) => s + 1);
        onWordForged?.();
      }
      return next;
    });
  };

  const handleNext = () => {
    setIndex((i) => (i + 1) % FORGE_CHALLENGES.length);
    setSelectedIds([]);
    setSolved(false);
    setRevealed(false);
  };

  const handleReveal = () => {
    setSelectedIds(challenge.solution.map((p) => p.id));
    setSolved(true);
    setRevealed(true);
    setStreak(0);
  };

  return (
    <div
      className={`card ${solved && !revealed ? 'celebrate' : ''}`}
      style={{
        padding: '1.35rem 1.45rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '1.05rem',
      }}
    >
      {/* Top Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
          <Hammer size={15} style={{ color: 'var(--accent)' }} />
          <span className="eyebrow" style={{ color: 'var(--accent)' }}>
            Word Forge
          </span>
          {streak > 0 && (
            <span
              className="chip"
              style={{
                background: 'var(--accent-amber-soft)',
                color: 'var(--accent-amber)',
                borderColor: 'transparent',
                padding: '0.1rem 0.52rem',
                fontSize: '0.72rem',
                fontWeight: 700,
              }}
            >
              <Flame size={12} /> {streak}
            </span>
          )}
        </div>

        <button
          className="bare-icon-btn"
          onClick={handleNext}
          aria-label="Next word forge"
          title="Skip to another word"
          style={{ padding: '0.32rem' }}
        >
          <RefreshCw size={17} />
        </button>
      </div>

      {/* Clue Banner */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
        <h3 className="ui-heading" style={{ margin: 0, fontSize: '1.15rem', fontWeight: 600, color: 'var(--ink-primary)' }}>
          Forge the {targetCount}-part word for:
        </h3>
        <div
          style={{
            padding: '0.8rem 1rem',
            borderRadius: 'var(--radius-md)',
            background: 'var(--bg-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.2rem',
          }}
        >
          <div style={{ fontSize: '1.04rem', fontWeight: 600, color: 'var(--ink-primary)', lineHeight: 1.4 }}>
            “{challenge.clue}”
          </div>
          <div style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
            <span style={{ fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.08em', color: 'var(--accent)', marginRight: '0.35rem' }}>
              LIT.
            </span>
            <span className="word-specimen" style={{ fontStyle: 'italic' }}>
              “{challenge.literal}”
            </span>
          </div>
        </div>
      </div>

      {/* Anvil Slots */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.45rem',
          flexWrap: 'wrap',
          minHeight: '58px',
          padding: '0.7rem 0.9rem',
          borderRadius: 'var(--radius-md)',
          border: `1.5px dashed ${
            solved
              ? 'var(--accent-sage)'
              : isWrongFull
                ? 'var(--accent-amber)'
                : 'var(--border-strong)'
          }`,
          background: solved
            ? 'var(--accent-sage-soft)'
            : isWrongFull
              ? 'var(--accent-amber-soft)'
              : 'var(--bg-canvas)',
          transition: 'all 160ms ease',
        }}
      >
        {solved ? (
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.55rem' }}>
            <Check size={20} style={{ color: 'var(--accent-sage)' }} />
            <span className="display-word" style={{ fontSize: 'clamp(1.65rem, 5vw, 2.1rem)', letterSpacing: '-0.015em' }}>
              {challenge.solution.map((p, idx) => (
                <span key={`${p.id}-${idx}`} style={{ color: KIND_TONE[p.kind].color }}>
                  {p.text}
                </span>
              ))}
            </span>
          </div>
        ) : (
          Array.from({ length: targetCount }).map((_, slotIdx) => {
            const piece = selectedPieces[slotIdx];
            const expectedKind = challenge.solution[slotIdx].kind;
            const tone = KIND_TONE[piece ? piece.kind : expectedKind];
            return (
              <button
                key={slotIdx}
                type="button"
                disabled={!piece}
                onClick={() => piece && handleToggleTile(piece.id)}
                style={{
                  minWidth: '82px',
                  padding: '0.42rem 0.85rem',
                  borderRadius: 'var(--radius-sm)',
                  border: `1.5px ${piece ? 'solid' : 'dashed'} ${
                    isWrongFull ? 'var(--accent-amber)' : piece ? tone.color : 'var(--border-strong)'
                  }`,
                  background: piece ? 'var(--bg-surface)' : 'transparent',
                  color: piece ? tone.color : 'var(--ink-muted)',
                  fontFamily: piece ? 'var(--font-serif)' : 'var(--font-sans)',
                  fontSize: piece ? '1.16rem' : '0.72rem',
                  fontWeight: 700,
                  letterSpacing: piece ? '0' : '0.07em',
                  cursor: piece ? 'pointer' : 'default',
                }}
              >
                {piece ? piece.text : tone.label}
              </button>
            );
          })
        )}
      </div>

      {/* Morpheme Tile Tray */}
      {!solved && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 148px), 1fr))',
            gap: '0.55rem',
          }}
        >
          {allTiles.map((tile) => {
            const isPicked = selectedIds.includes(tile.id);
            const tone = KIND_TONE[tile.kind];
            return (
              <button
                key={tile.id}
                type="button"
                onClick={() => handleToggleTile(tile.id)}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  gap: '0.18rem',
                  padding: '0.62rem 0.82rem',
                  borderRadius: 'var(--radius-md)',
                  background: isPicked ? 'var(--bg-inset)' : tone.bg,
                  border: `1.5px solid ${isPicked ? tone.color : 'transparent'}`,
                  opacity: isPicked ? 0.55 : 1,
                  textAlign: 'left',
                  transition: 'opacity 140ms ease, border-color 140ms ease',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: '0.4rem' }}>
                  <span className="word-specimen" style={{ fontSize: '1.14rem', fontWeight: 700, color: tone.color }}>
                    {tile.kind === 'prefix' ? `${tile.text}-` : tile.kind === 'suffix' ? `-${tile.text}` : tile.text}
                  </span>
                  <span style={{ fontSize: '0.62rem', fontWeight: 700, letterSpacing: '0.07em', color: tone.color, opacity: 0.85 }}>
                    {tone.label}
                  </span>
                </div>
                <span style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', lineHeight: 1.25 }}>
                  {tile.meaning}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Footer Feedback */}
      {!solved ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
          {isWrongFull ? (
            <span style={{ fontSize: '0.88rem', fontWeight: 500, color: 'var(--accent-amber)' }}>
              “{forgedWord}” isn’t quite right — tap a slot above to swap
            </span>
          ) : (
            <span style={{ fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
              Tap tiles in order ({selectedIds.length} of {targetCount})
            </span>
          )}
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.75rem' }}>
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.28rem', fontSize: '0.84rem', fontWeight: 600, color: 'var(--ink-secondary)' }}
              >
                <RotateCcw size={13} /> Clear
              </button>
            )}
            <button
              type="button"
              onClick={handleReveal}
              style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--ink-muted)' }}
            >
              Reveal
            </button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.65rem' }}>
          <button className="btn btn-secondary btn-sm" onClick={() => onSelectWord(challenge.word)}>
            <ArrowUpRight size={15} /> Open Word
          </button>
          <button className="btn btn-primary btn-sm" onClick={handleNext}>
            Next Forge →
          </button>
        </div>
      )}
    </div>
  );
};
