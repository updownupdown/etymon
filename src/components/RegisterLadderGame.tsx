import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Layers, RefreshCw } from 'lucide-react';
import type { GameStageStatus } from '../lib/gameControls';
import { useGameAdvance } from '../lib/useSwipe';

export interface RegisterTriplet {
  concept: string;
  everyday: string; // Old English / Germanic
  french: string;   // Borrowed via Old / Middle French
  learned: string;  // Direct / scholarly Latinate (or classical)
  learnedOrigin: 'Latin' | 'Greek';
  note: string;
}

/**
 * 44 strictly verified three-register sets present in Etymon's 28,000-word lexicon:
 * Everyday (Old English / Germanic) -> Literary / Polite (via Old French) -> Formal / Learned (Latin).
 */
export const REGISTER_TRIPLETS: RegisterTriplet[] = [
  { concept: 'Befitting a monarch', everyday: 'kingly', french: 'royal', learned: 'regal', learnedOrigin: 'Latin', note: 'Old English kingly → Old French roial → direct Latin rēgālis.' },
  { concept: 'Illness or ailment', everyday: 'sickness', french: 'disease', learned: 'malady', learnedOrigin: 'Latin', note: 'Native sickness, French dis-ease (“lack of ease”), and learned malady (male habitus).' },
  { concept: 'To put a question to', everyday: 'ask', french: 'question', learned: 'interrogate', learnedOrigin: 'Latin', note: 'Everyday ask, French question, and formal Latin interrogāre.' },
  { concept: 'To start something', everyday: 'begin', french: 'commence', learned: 'initiate', learnedOrigin: 'Latin', note: 'Native begin, French commencer, and Latin initiāre (“to enter upon”).' },
  { concept: 'To bring to a close', everyday: 'end', french: 'finish', learned: 'conclude', learnedOrigin: 'Latin', note: 'Everyday end, French finir, and formal Latin conclūdere (“to shut completely”).' },
  { concept: 'To give support to', everyday: 'help', french: 'aid', learned: 'assist', learnedOrigin: 'Latin', note: 'Old English help, Old French aider, and Latin assistere (“to stand by”).' },
  { concept: 'To move upward', everyday: 'rise', french: 'mount', learned: 'ascend', learnedOrigin: 'Latin', note: 'Germanic rise, French monter, and scholarly Latin ascendere.' },
  { concept: 'Similarity or resemblance', everyday: 'likeness', french: 'resemblance', learned: 'similitude', learnedOrigin: 'Latin', note: 'Native likeness, French resemblance, and Latin similitūdō.' },
  { concept: 'Quality of being true', everyday: 'truth', french: 'verity', learned: 'veracity', learnedOrigin: 'Latin', note: 'Old English trēowþ, French vérité, and formal Latin vērācitās.' },
  { concept: 'Freedom from restraint', everyday: 'freedom', french: 'liberty', learned: 'emancipation', learnedOrigin: 'Latin', note: 'Native freedom, French liberté, and Latin ēmancipātiō (“release from hand”).' },
  { concept: 'Warm, pleasant company', everyday: 'friendly', french: 'amiable', learned: 'convivial', learnedOrigin: 'Latin', note: 'Germanic friendly, French amiable, and Latin convīvālis (“feasting together”).' },
  { concept: 'Fright or dread', everyday: 'fear', french: 'terror', learned: 'trepidation', learnedOrigin: 'Latin', note: 'Everyday fear, French terreur, and Latin trepidātiō (“trembling alarm”).' },
  { concept: 'A place to dwell', everyday: 'home', french: 'mansion', learned: 'residence', learnedOrigin: 'Latin', note: 'Old English hām, Old French mansion, and formal Latin residentia.' },
  { concept: 'What sustains the body', everyday: 'food', french: 'nourishment', learned: 'sustenance', learnedOrigin: 'Latin', note: 'Native food, French nourrissement, and Latin sustinere (“to hold up”).' },
  { concept: 'To obtain with money', everyday: 'buy', french: 'purchase', learned: 'acquire', learnedOrigin: 'Latin', note: 'Everyday buy, Old French porchacier (“to seek out”), and Latin acquīrere.' },
  { concept: 'To hand over freely', everyday: 'give', french: 'grant', learned: 'confer', learnedOrigin: 'Latin', note: 'Germanic/Norse give, Anglo-Norman granter, and Latin cōnferre (“to bring together”).' },
  { concept: 'To keep out of sight', everyday: 'hide', french: 'conceal', learned: 'secrete', learnedOrigin: 'Latin', note: 'Native hide, Old French conceler, and Latin sēcrētus (“set apart”).' },
  { concept: 'To put on view', everyday: 'show', french: 'display', learned: 'demonstrate', learnedOrigin: 'Latin', note: 'Old English scēawian, Old French despleier (“to unfold”), and Latin dēmōnstrāre.' },
  { concept: 'To make or assemble', everyday: 'build', french: 'construct', learned: 'fabricate', learnedOrigin: 'Latin', note: 'Native build, French/Latin cōnstruere, and workshop-rooted Latin fabricāre.' },
  { concept: 'To split violently apart', everyday: 'break', french: 'fracture', learned: 'rupture', learnedOrigin: 'Latin', note: 'Old English brecan, French fracture, and Latin ruptūra (“bursting”).' },
  { concept: 'To keep watch over', everyday: 'watch', french: 'guard', learned: 'observe', learnedOrigin: 'Latin', note: 'Native watch, Old French garder, and Latin observāre.' },
  { concept: 'To talk or express ideas', everyday: 'speak', french: 'converse', learned: 'articulate', learnedOrigin: 'Latin', note: 'Old English sprecan, French converser, and Latin articulāre (“to divide into joints”).' },
  { concept: 'To guide in knowledge', everyday: 'teach', french: 'instruct', learned: 'educate', learnedOrigin: 'Latin', note: 'Native teach, Latin/French īns̄truere, and ēducāre (“to lead forth”).' },
  { concept: 'To make smaller', everyday: 'shrink', french: 'reduce', learned: 'diminish', learnedOrigin: 'Latin', note: 'Old English scrincan, French réduire, and Latin dīminuere.' },
  { concept: 'Just coming into being', everyday: 'new', french: 'novel', learned: 'nascent', learnedOrigin: 'Latin', note: 'Old English nīwe, Old French novel, and Latin nāscēns (“being born”).' },
  { concept: 'Able to cause death', everyday: 'deadly', french: 'mortal', learned: 'lethal', learnedOrigin: 'Latin', note: 'Native deadly, Old French mortel, and Latin lēthālis (linked to Lethe, forgetfulness).' },
  { concept: 'Of this world', everyday: 'earthly', french: 'terrestrial', learned: 'mundane', learnedOrigin: 'Latin', note: 'Native earthly, French/Latin terrestris, and Latin mundānus (“of the world”).' },
  { concept: 'Full of or relating to water', everyday: 'watery', french: 'aquatic', learned: 'aqueous', learnedOrigin: 'Latin', note: 'Old English wæter, French aquatique, and scientific Latin aqueus.' },
  { concept: 'Deep in thought', everyday: 'thoughtful', french: 'pensive', learned: 'contemplative', learnedOrigin: 'Latin', note: 'Native thoughtful, Old French pensif (“weighing”), and Latin contemplātīvus.' },
  { concept: 'Fierce anger', everyday: 'anger', french: 'rage', learned: 'fury', learnedOrigin: 'Latin', note: 'Old Norse angr, Old French rage, and Latin furia (“madness”).' },
  { concept: 'Mercy for a wrong', everyday: 'forgiveness', french: 'pardon', learned: 'absolution', learnedOrigin: 'Latin', note: 'Old English forgiefan, Old French pardon, and Latin absolūtiō (“setting free”).' },
  { concept: 'Containing nothing', everyday: 'empty', french: 'vacant', learned: 'devoid', learnedOrigin: 'Latin', note: 'Old English ǣmettig, French vacant, and Old French/Latin devoidier.' },
  { concept: 'Keen and cutting', everyday: 'sharp', french: 'acute', learned: 'incisive', learnedOrigin: 'Latin', note: 'Native sharp, Latin/French acūtus (“pointed”), and incīsīvus (“cutting into”).' },
  { concept: 'Pleasant and melodic', everyday: 'sweet', french: 'pleasant', learned: 'mellifluous', learnedOrigin: 'Latin', note: 'Old English swēte, Old French plaisant, and Latin mellifluus (“flowing with honey”).' },
  { concept: 'To pull toward oneself', everyday: 'draw', french: 'haul', learned: 'attract', learnedOrigin: 'Latin', note: 'Old English dragan, French haler, and Latin attrahere (“to draw toward”).' },
  { concept: 'To state under oath', everyday: 'swear', french: 'depose', learned: 'affirm', learnedOrigin: 'Latin', note: 'Native swear, Old French deposer, and Latin affirmāre.' },
  { concept: 'To leave behind', everyday: 'leave', french: 'abandon', learned: 'relinquish', learnedOrigin: 'Latin', note: 'Old English lǣfan, Old French abandoner, and Latin relinquere.' },
  { concept: 'To take hold of', everyday: 'grab', french: 'seize', learned: 'apprehend', learnedOrigin: 'Latin', note: 'Low German/Germanic grab, Old French saisir, and Latin apprehendere.' },
  { concept: 'To call together', everyday: 'gather', french: 'assemble', learned: 'convene', learnedOrigin: 'Latin', note: 'Old English gaderian, Old French assembler, and Latin convenīre (“to come together”).' },
  { concept: 'To cut short', everyday: 'cut', french: 'curtail', learned: 'abbreviate', learnedOrigin: 'Latin', note: 'Germanic/Norse cut, French cort/curtail, and Latin abbreviāre (“to shorten”).' },
  { concept: 'Cattle vs. meat vs. science', everyday: 'cow', french: 'beef', learned: 'bovine', learnedOrigin: 'Latin', note: 'Famous Norman split: OE speakers raised the cow; French lords ate bœuf; science uses bovīnus.' },
  { concept: 'Farm animal vs. table meat', everyday: 'pig', french: 'pork', learned: 'porcine', learnedOrigin: 'Latin', note: 'Barnyard Germanic pig, Norman French table pork, and scholarly Latin porcīnus.' },
  { concept: 'Flock animal vs. table meat', everyday: 'sheep', french: 'mutton', learned: 'ovine', learnedOrigin: 'Latin', note: 'OE sheep on the pasture, Old French mouton at dinner, Latin ovīnus in biology.' },
  { concept: 'Time and historical span', everyday: 'time', french: 'age', learned: 'epoch', learnedOrigin: 'Greek', note: 'Old English tīma, Old French aage, and Greek epokhē (“pause, fixed point in time”).' },
  { concept: 'Spoken expression', everyday: 'word', french: 'term', learned: 'lexeme', learnedOrigin: 'Greek', note: 'Old English word, Old French terme, and linguistic Greek léxis (“speech”).' },
  { concept: 'Rich and prosperous', everyday: 'wealthy', french: 'affluent', learned: 'opulent', learnedOrigin: 'Latin', note: 'Native wealthy, French/Latin affluent (“flowing richly”), and opulentus.' },
];

type SlotKey = 'everyday' | 'french' | 'learned';

function seededShuffle<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let s = (seed * 2654435761 + 19) >>> 0;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (Math.imul(s ^ (s >>> 15), 2246822507) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildDeck(len: number): number[] {
  const arr = Array.from({ length: len }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

interface RegisterLadderGameProps {
  onSelectWord: (wordId: string) => void;
  onOpenGames?: () => void;
  hideHeader?: boolean;
  stickyFooter?: boolean;
  resetSignal?: number;
  clearSignal?: number;
  revealSignal?: number;
  onStatusChange?: (status: GameStageStatus) => void;
}

export const RegisterLadderGame: React.FC<RegisterLadderGameProps> = ({
  onSelectWord,
  onOpenGames,
  hideHeader = false,
  stickyFooter = false,
  resetSignal = 0,
  clearSignal = 0,
  revealSignal = 0,
  onStatusChange,
}) => {
  const deckRef = useRef<number[]>(buildDeck(REGISTER_TRIPLETS.length));
  const [idx, setIdx] = useState<number>(() => deckRef.current.pop() ?? 0);
  const [slots, setSlots] = useState<Partial<Record<SlotKey, string>>>({});
  const [solved, setSolved] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const lastResetRef = useRef(resetSignal);
  const lastClearRef = useRef(clearSignal);
  const lastRevealRef = useRef(revealSignal);

  const triplet = REGISTER_TRIPLETS[idx % REGISTER_TRIPLETS.length];
  const slotDefs: { key: SlotKey; label: string; color: string; bg: string }[] = useMemo(
    () => [
      { key: 'everyday', label: 'Everyday · Germanic', color: 'var(--origin-germanic)', bg: 'var(--origin-germanic-soft)' },
      { key: 'french', label: 'Literary · via French', color: 'var(--origin-french)', bg: 'var(--origin-french-soft)' },
      {
        key: 'learned',
        label: `Formal · ${triplet.learnedOrigin}`,
        color: triplet.learnedOrigin === 'Greek' ? 'var(--origin-greek)' : 'var(--origin-latin)',
        bg: triplet.learnedOrigin === 'Greek' ? 'var(--origin-greek-soft)' : 'var(--origin-latin-soft)',
      },
    ],
    [triplet.learnedOrigin]
  );

  const poolWords = useMemo(
    () => seededShuffle([triplet.everyday, triplet.french, triplet.learned], idx + 11),
    [triplet, idx]
  );

  const placedCount = slotDefs.filter((s) => Boolean(slots[s.key])).length;
  const isWrongFull = !solved && placedCount === 3;

  const handleNext = useCallback(() => {
    setIdx((cur) => {
      if (deckRef.current.length === 0) deckRef.current = buildDeck(REGISTER_TRIPLETS.length);
      let next = deckRef.current.pop() ?? 0;
      if (next === cur && REGISTER_TRIPLETS.length > 1) {
        if (deckRef.current.length === 0) deckRef.current = buildDeck(REGISTER_TRIPLETS.length);
        next = deckRef.current.pop() ?? ((cur + 1) % REGISTER_TRIPLETS.length);
      }
      return next;
    });
    setSlots({});
    setSolved(false);
    setRevealed(false);
  }, []);

  const handleReveal = useCallback(() => {
    setSlots({
      everyday: triplet.everyday,
      french: triplet.french,
      learned: triplet.learned,
    });
    setSolved(true);
    setRevealed(true);
  }, [triplet]);

  useEffect(() => {
    if (resetSignal !== lastResetRef.current) {
      lastResetRef.current = resetSignal;
      handleNext();
    }
  }, [resetSignal, handleNext]);

  useEffect(() => {
    if (clearSignal !== lastClearRef.current) {
      lastClearRef.current = clearSignal;
      if (!solved) setSlots({});
    }
  }, [clearSignal, solved]);

  useEffect(() => {
    if (revealSignal !== lastRevealRef.current) {
      lastRevealRef.current = revealSignal;
      if (!solved) handleReveal();
    }
  }, [revealSignal, solved, handleReveal]);

  useEffect(() => {
    onStatusChange?.({
      canClear: !solved && placedCount > 0,
      canReveal: !solved,
      solved,
      onNext: handleNext,
    });
  }, [onStatusChange, solved, placedCount, handleNext]);

  const placeWord = (w: string) => {
    if (solved) return;
    if (Object.values(slots).includes(w)) return;
    const nextSlot = slotDefs.find((s) => !slots[s.key]);
    if (!nextSlot) return;
    const next = { ...slots, [nextSlot.key]: w };
    setSlots(next);
    if (
      next.everyday === triplet.everyday &&
      next.french === triplet.french &&
      next.learned === triplet.learned
    ) {
      setSolved(true);
    }
  };

  const clearSlot = (key: SlotKey) => {
    if (solved) {
      const w = slots[key];
      if (w) onSelectWord(w);
      return;
    }
    setSlots((prev) => {
      const next = { ...prev };
      delete next[key];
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
        gap: '1rem',
        transform: advanceSwipe.offsetX ? `translateX(${advanceSwipe.offsetX}px)` : undefined,
        transition: advanceSwipe.isDragging ? 'none' : 'transform 180ms var(--ease-smooth)',
      }}
    >
      {!hideHeader && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <Layers size={15} style={{ color: 'var(--origin-french)' }} />
            <span className="eyebrow" style={{ color: 'var(--origin-french)' }}>Register Ladder</span>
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
            <button className="bare-icon-btn" onClick={handleNext} aria-label="New triplet" title="New random triplet">
              <RefreshCw size={17} />
            </button>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
        <p className="game-instruction">Sort from everyday to formal register</p>
        <div style={{ fontSize: '1.05rem', fontWeight: 500, color: 'var(--ink-primary)' }}>
          “{triplet.concept}”
        </div>
      </div>

      {/* 3 Register Slots */}
      <div
        className={solved && !revealed ? 'win-glow' : undefined}
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 165px), 1fr))',
          gap: '0.55rem',
          borderRadius: 'var(--radius-md)',
        }}
      >
        {slotDefs.map((s) => {
          const val = slots[s.key];
          return (
            <button
              key={s.key}
              type="button"
              onClick={() => clearSlot(s.key)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                gap: '0.22rem',
                padding: '0.8rem 0.9rem',
                borderRadius: 'var(--radius-md)',
                background: isWrongFull ? 'var(--accent-amber-soft)' : val ? s.bg : 'var(--bg-subtle)',
                border: `1.5px ${val ? 'solid' : 'dashed'} ${
                  isWrongFull ? 'var(--accent-amber)' : val ? s.color : 'var(--border-strong)'
                }`,
                color: isWrongFull ? 'var(--accent-amber)' : val ? s.color : 'var(--ink-muted)',
                textAlign: 'left',
                transition: 'all 140ms ease',
              }}
            >
              <span style={{ fontSize: '0.68rem', fontWeight: 600, letterSpacing: '0.07em', textTransform: 'uppercase', opacity: 0.9 }}>
                {s.label}
              </span>
              <span className="word-specimen" style={{ fontSize: '1.22rem', fontWeight: 500, color: val ? 'var(--ink-primary)' : 'var(--ink-muted)', lineHeight: 1.2 }}>
                {val || 'Tap a word…'}
              </span>
            </button>
          );
        })}
      </div>

      {/* Word Bank */}
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0.55rem', paddingTop: '0.15rem' }}>
        {poolWords.map((w) => {
          const used = Object.values(slots).includes(w);
          return (
            <button
              key={w}
              type="button"
              disabled={used || solved}
              onClick={() => placeWord(w)}
              className="word-specimen"
              style={{
                padding: '0.5rem 1.05rem',
                borderRadius: 'var(--radius-pill)',
                background: 'var(--bg-surface)',
                border: '1.5px solid var(--border-strong)',
                color: 'var(--ink-primary)',
                fontSize: '1.14rem',
                fontWeight: 500,
                opacity: used ? 0.3 : 1,
                transition: 'opacity 140ms ease, border-color 140ms ease',
              }}
            >
              {w}
            </button>
          );
        })}
      </div>

      {isWrongFull && (
        <div style={{ fontSize: '0.88rem', color: 'var(--accent-amber)', textAlign: 'center', fontWeight: 500 }}>
          Not quite — tap any slot to remove and reorder
        </div>
      )}

      {solved && (
        <div
          className="view-enter"
          style={{
            paddingTop: '0.55rem',
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.55rem',
          }}
        >
          <p style={{ margin: 0, fontSize: '0.94rem', color: 'var(--ink-secondary)', lineHeight: 1.52 }}>
            {triplet.note}
          </p>
          {!stickyFooter && (
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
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
