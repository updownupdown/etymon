import React, { useMemo, useState } from 'react';
import { ArrowRight, Earth, RefreshCw } from 'lucide-react';
import type { GameStageStatus } from '../lib/gameControls';
import { CountryFlag } from './CountryFlag';
import { useGameAdvance } from '../lib/useSwipe';

interface CognateOption {
  code: string;
  lang: string;
  word: string;
  trueMeaning: string;
  isFalseFriend: boolean;
}

interface CognateChallenge {
  id: string;
  english: string;
  englishHint: string;
  options: CognateOption[];
  explanation: string;
}

const CHALLENGES: CognateChallenge[] = [
  {
    id: 'gift',
    english: 'gift',
    englishHint: 'a present freely given',
    options: [
      { code: 'NL', lang: 'Dutch', word: 'gift', trueMeaning: 'donation, gift', isFalseFriend: false },
      { code: 'SV', lang: 'Swedish', word: 'gåva', trueMeaning: 'gift, present', isFalseFriend: false },
      { code: 'DA', lang: 'Danish', word: 'gave', trueMeaning: 'gift, present', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Gift', trueMeaning: 'poison', isFalseFriend: true },
    ],
    explanation: 'German “Gift” shifted from “something given” (a dose) to specifically mean “poison” — though it shares the same Proto-Germanic root *gebaną (“to give”)!',
  },
  {
    id: 'embarrass',
    english: 'embarrass',
    englishHint: 'to make self-conscious or ashamed',
    options: [
      { code: 'FR', lang: 'French', word: 'embarrasser', trueMeaning: 'to embarrass, encumber', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'imbarazzare', trueMeaning: 'to embarrass', isFalseFriend: false },
      { code: 'PT', lang: 'Portuguese', word: 'embaraçar', trueMeaning: 'to embarrass, tangle', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'embarazar', trueMeaning: 'to impregnate', isFalseFriend: true },
    ],
    explanation: 'Spanish “embarazar” / “embarazada” shifted from “to encumber” to “to impregnate / pregnant”, whereas French, Italian, and Portuguese match English “embarrass”.',
  },
  {
    id: 'library',
    english: 'library',
    englishHint: 'a place to borrow books',
    options: [
      { code: 'FR', lang: 'French', word: 'bibliothèque', trueMeaning: 'library', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Bibliothek', trueMeaning: 'library', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'biblioteca', trueMeaning: 'library', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'librería', trueMeaning: 'bookstore (shop)', isFalseFriend: true },
    ],
    explanation: 'Spanish “librería” (like French “librairie”) is a bookstore where you buy books, NOT a lending library (“biblioteca”).',
  },
  {
    id: 'actually',
    english: 'actually',
    englishHint: 'in truth, in reality',
    options: [
      { code: 'DE', lang: 'German', word: 'eigentlich', trueMeaning: 'actually, really', isFalseFriend: false },
      { code: 'NL', lang: 'Dutch', word: 'eigenlijk', trueMeaning: 'actually, really', isFalseFriend: false },
      { code: 'SV', lang: 'Swedish', word: 'egentligen', trueMeaning: 'actually', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'actuellement', trueMeaning: 'currently, right now', isFalseFriend: true },
    ],
    explanation: 'French “actuellement” (and Spanish “actualmente” / German “aktuell”) means “currently, at the moment” — not “in fact”!',
  },
  {
    id: 'sensible',
    english: 'sensible',
    englishHint: 'practical, level-headed, wise',
    options: [
      { code: 'DE', lang: 'German', word: 'vernünftig', trueMeaning: 'sensible, reasonable', isFalseFriend: false },
      { code: 'NL', lang: 'Dutch', word: 'verstandig', trueMeaning: 'sensible, prudent', isFalseFriend: false },
      { code: 'SV', lang: 'Swedish', word: 'förnuftig', trueMeaning: 'sensible, rational', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'sensible', trueMeaning: 'sensitive, easily hurt', isFalseFriend: true },
    ],
    explanation: 'French “sensible” (and Spanish/German “sensible/sensibel”) means “sensitive” — English split the two meanings into “sensible” vs. “sensitive”.',
  },
  {
    id: 'fabric',
    english: 'fabric',
    englishHint: 'woven cloth or textile',
    options: [
      { code: 'FR', lang: 'French', word: 'tissu', trueMeaning: 'fabric, cloth', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'tessuto', trueMeaning: 'fabric, textile', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'tejido', trueMeaning: 'fabric, weave', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Fabrik', trueMeaning: 'factory', isFalseFriend: true },
    ],
    explanation: 'German “Fabrik” (like French “fabrique” and Spanish “fábrica”) kept Latin fabrica’s meaning of “workshop / factory”, while English narrowed it to cloth.',
  },
  {
    id: 'eventually',
    english: 'eventually',
    englishHint: 'in the end, finally',
    options: [
      { code: 'FR', lang: 'French', word: 'finalement', trueMeaning: 'finally, eventually', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'finalmente', trueMeaning: 'eventually, finally', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'alla fine', trueMeaning: 'in the end, eventually', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'eventuell', trueMeaning: 'possibly, maybe', isFalseFriend: true },
    ],
    explanation: 'German “eventuell” (and French “éventuellement”) means “possibly / perhaps” — never “in the end”!',
  },
  {
    id: 'sympathetic',
    english: 'sympathetic',
    englishHint: 'compassionate, feeling pity or concern',
    options: [
      { code: 'DE', lang: 'German', word: 'mitfühlend', trueMeaning: 'compassionate, sympathetic', isFalseFriend: false },
      { code: 'NL', lang: 'Dutch', word: 'meelevend', trueMeaning: 'sympathetic, caring', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'compatissant', trueMeaning: 'compassionate, sympathetic', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'simpático', trueMeaning: 'nice, likeable, friendly', isFalseFriend: true },
    ],
    explanation: 'Spanish “simpático” (and French “sympathique” / Italian “simpatico”) means “likeable, charming, friendly” rather than feeling sorrow for someone.',
  },
  {
    id: 'become',
    english: 'become',
    englishHint: 'to grow or turn into',
    options: [
      { code: 'FR', lang: 'French', word: 'devenir', trueMeaning: 'to become', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'diventare', trueMeaning: 'to become', isFalseFriend: false },
      { code: 'NL', lang: 'Dutch', word: 'worden', trueMeaning: 'to become', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'bekommen', trueMeaning: 'to receive, get', isFalseFriend: true },
    ],
    explanation: 'German “bekommen” means “to get / receive” (causing the famous traveler slip “I become a steak”!), whereas German for “become” is “werden”.',
  },
  {
    id: 'bald',
    english: 'bald',
    englishHint: 'lacking hair on the head',
    options: [
      { code: 'FR', lang: 'French', word: 'chauve', trueMeaning: 'bald', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'calvo', trueMeaning: 'bald', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'calvo', trueMeaning: 'bald', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'bald', trueMeaning: 'soon', isFalseFriend: true },
    ],
    explanation: 'German “bald” means “soon” (cognate with English “bold” — quick, eager!), not hairless (“kahl” / “glatzköpfig”).',
  },
  {
    id: 'pretend',
    english: 'pretend',
    englishHint: 'to make believe or act as if',
    options: [
      { code: 'ES', lang: 'Spanish', word: 'fingir', trueMeaning: 'to pretend, feign', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'fingere', trueMeaning: 'to pretend', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'vortäuschen', trueMeaning: 'to pretend, feign', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'prétendre', trueMeaning: 'to claim, assert', isFalseFriend: true },
    ],
    explanation: 'French “prétendre” means “to claim or maintain” (closer to Latin praetendere, “stretch forth”), rather than playfully making believe.',
  },
  {
    id: 'mist',
    english: 'mist',
    englishHint: 'light fog or fine water droplets',
    options: [
      { code: 'NL', lang: 'Dutch', word: 'mist', trueMeaning: 'fog, mist', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'brume', trueMeaning: 'mist, haze', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'niebla', trueMeaning: 'mist, fog', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Mist', trueMeaning: 'manure, rubbish', isFalseFriend: true },
    ],
    explanation: 'German “Mist” means “manure, dung, or nonsense” — completely unrelated to Dutch and English “mist” (fine fog)!',
  },
  {
    id: 'brave',
    english: 'brave',
    englishHint: 'courageous, fearless in danger',
    options: [
      { code: 'FR', lang: 'French', word: 'courageux', trueMeaning: 'brave, courageous', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'valiente', trueMeaning: 'brave, valiant', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'coraggioso', trueMeaning: 'brave, courageous', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'brav', trueMeaning: 'well-behaved, obedient', isFalseFriend: true },
    ],
    explanation: 'German “brav” means “good, obedient, well-behaved” (used for children or dogs), not fearless in battle (“mutig / tapfer”).',
  },
  {
    id: 'attend',
    english: 'attend',
    englishHint: 'to be present at an event',
    options: [
      { code: 'ES', lang: 'Spanish', word: 'asistir', trueMeaning: 'to attend an event', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'teilnehmen', trueMeaning: 'to attend, take part', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'partecipare', trueMeaning: 'to attend, participate', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'attendre', trueMeaning: 'to wait for', isFalseFriend: true },
    ],
    explanation: 'French “attendre” means “to wait” (both descend from Latin attendere, “to stretch one’s mind toward” — waiting vs. paying attention!).',
  },
  {
    id: 'deception',
    english: 'deception',
    englishHint: 'trickery, deliberate misleading',
    options: [
      { code: 'ES', lang: 'Spanish', word: 'engaño', trueMeaning: 'deception, trick', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Täuschung', trueMeaning: 'deception, illusion', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'inganno', trueMeaning: 'deception, fraud', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'déception', trueMeaning: 'disappointment', isFalseFriend: true },
    ],
    explanation: 'French “déception” (and Spanish “decepción”) means “disappointment”, not deceit or fraud (“tromperie”).',
  },
  {
    id: 'chef',
    english: 'chef',
    englishHint: 'a professional head cook',
    options: [
      { code: 'ES', lang: 'Spanish', word: 'cocinero', trueMeaning: 'cook, chef', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'cuoco', trueMeaning: 'cook, chef', isFalseFriend: false },
      { code: 'EL', lang: 'Greek', word: 'μάγειρας', trueMeaning: 'cook, chef', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Chef', trueMeaning: 'boss, manager (any field)', isFalseFriend: true },
    ],
    explanation: 'German “Chef” (borrowed from French chef, “head / chief”) simply means “boss” in any office — English kept only the culinary “chef de cuisine” sense!',
  },
  {
    id: 'preservative',
    english: 'preservative',
    englishHint: 'substance keeping food fresh',
    options: [
      { code: 'DE', lang: 'German', word: 'Konservierungsmittel', trueMeaning: 'food preservative', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'conservante', trueMeaning: 'food preservative', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'conservante', trueMeaning: 'food preservative', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'préservatif', trueMeaning: 'condom', isFalseFriend: true },
    ],
    explanation: 'French “préservatif” (and Spanish “preservativo”) means “condom” — food preservatives are “conservateurs”!',
  },
  {
    id: 'fast',
    english: 'fast',
    englishHint: 'moving quickly, swift',
    options: [
      { code: 'NL', lang: 'Dutch', word: 'snel', trueMeaning: 'fast, quick', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'rapide', trueMeaning: 'fast, rapid', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'rápido', trueMeaning: 'fast, quick', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'fast', trueMeaning: 'almost, nearly', isFalseFriend: true },
    ],
    explanation: 'German “fast” means “almost / nearly” (evolved from “firmly, very close to”), whereas English “fast” shifted from “firmly” to “vigorously / swiftly”.',
  },
  {
    id: 'lecture',
    english: 'lecture',
    englishHint: 'an educational talk or speech',
    options: [
      { code: 'DE', lang: 'German', word: 'Vorlesung', trueMeaning: 'university lecture', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'conferencia', trueMeaning: 'lecture, talk', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'lezione', trueMeaning: 'lecture, lesson', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'lecture', trueMeaning: 'reading (silent or aloud)', isFalseFriend: true },
    ],
    explanation: 'French “lecture” (and Spanish “lectura”) kept Latin lectura’s original meaning of “reading”, while English shifted it in the 1530s to a professor’s spoken talk.',
  },
  {
    id: 'camera',
    english: 'camera',
    englishHint: 'a device for taking photographs',
    options: [
      { code: 'FR', lang: 'French', word: 'appareil photo', trueMeaning: 'photo camera', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Kamera', trueMeaning: 'camera', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'cámara', trueMeaning: 'camera, chamber', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'camera', trueMeaning: 'room, bedroom', isFalseFriend: true },
    ],
    explanation: 'Italian “camera” simply means “room / bedroom” — English “camera” clipped Latin camera obscura (“darkened chamber”) down to its first word!',
  },
  {
    id: 'morbid',
    english: 'morbid',
    englishHint: 'grisly, unhealthy, fixated on death',
    options: [
      { code: 'FR', lang: 'French', word: 'morbide', trueMeaning: 'morbid, diseased', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'morbid', trueMeaning: 'morbid, decaying', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'mórbido', trueMeaning: 'morbid, diseased', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'morbido', trueMeaning: 'soft, tender, fluffy', isFalseFriend: true },
    ],
    explanation: 'Italian “morbido” shifted from “delicate / languid” to mean pleasantly “soft, plush, or tender” (like a pillow or cake!), unlike Latin morbus (“disease”).',
  },
  {
    id: 'gymnasium',
    english: 'gymnasium',
    englishHint: 'an indoor sports and fitness hall',
    options: [
      { code: 'ES', lang: 'Spanish', word: 'gimnasio', trueMeaning: 'sports gym', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'palestra', trueMeaning: 'sports gym', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'gymnase', trueMeaning: 'sports hall', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Gymnasium', trueMeaning: 'academic high school', isFalseFriend: true },
    ],
    explanation: 'In German (and Dutch/Scandinavian), a “Gymnasium” is a college-preparatory secondary school, honoring ancient Athens’s philosophical gymnasia rather than exercise rooms.',
  },
  {
    id: 'assist',
    english: 'assist',
    englishHint: 'to help or lend a hand',
    options: [
      { code: 'DE', lang: 'German', word: 'helfen', trueMeaning: 'to help, assist', isFalseFriend: false },
      { code: 'NL', lang: 'Dutch', word: 'assisteren', trueMeaning: 'to assist, help', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'aiutare', trueMeaning: 'to help, assist', isFalseFriend: false },
      { code: 'FR', lang: 'French', word: 'assister (à)', trueMeaning: 'to attend, witness', isFalseFriend: true },
    ],
    explanation: 'French “assister à” (and Spanish “asistir a”) primarily means “to attend or witness” (literally “stand beside”, Latin assistere) rather than actively helping.',
  },
  {
    id: 'collar',
    english: 'collar',
    englishHint: 'neckband of a shirt or coat',
    options: [
      { code: 'FR', lang: 'French', word: 'col', trueMeaning: 'shirt collar', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'colletto', trueMeaning: 'shirt collar', isFalseFriend: false },
      { code: 'DE', lang: 'German', word: 'Kragen', trueMeaning: 'shirt collar', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'collar', trueMeaning: 'necklace', isFalseFriend: true },
    ],
    explanation: 'Spanish “collar” (like French “collier”) means a piece of jewelry (“necklace”), whereas a shirt collar in Spanish is “cuello”.',
  },
  {
    id: 'carpet',
    english: 'carpet',
    englishHint: 'thick woven floor covering',
    options: [
      { code: 'DE', lang: 'German', word: 'Teppich', trueMeaning: 'carpet, rug', isFalseFriend: false },
      { code: 'IT', lang: 'Italian', word: 'tappeto', trueMeaning: 'carpet, rug', isFalseFriend: false },
      { code: 'NL', lang: 'Dutch', word: 'tapijt', trueMeaning: 'carpet', isFalseFriend: false },
      { code: 'ES', lang: 'Spanish', word: 'carpeta', trueMeaning: 'file folder, binder', isFalseFriend: true },
    ],
    explanation: 'Centuries ago “carpet” meant a woolen table-cloth on a writing desk — Spanish “carpeta” kept the desk sense (“portfolio / folder”), while English moved it to the floor!',
  },
];

function seededShuffle<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let s = seed || 1;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (Math.imul(s ^ (s >>> 15), 2246822507) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

interface CognateDetectiveGameProps {
  onSelectWord: (wordId: string) => void;
  onOpenGames?: () => void;
  hideHeader?: boolean;
  stickyFooter?: boolean;
  resetSignal?: number;
  revealSignal?: number;
  onStatusChange?: (status: GameStageStatus) => void;
}

export const CognateDetectiveGame: React.FC<CognateDetectiveGameProps> = ({
  onSelectWord,
  onOpenGames,
  hideHeader = false,
  stickyFooter = false,
  resetSignal = 0,
  revealSignal = 0,
  onStatusChange,
}) => {
  const [idx, setIdx] = useState(() => Math.floor(Math.random() * CHALLENGES.length));
  const [wrongClicks, setWrongClicks] = useState<string[]>([]);
  const [solved, setSolved] = useState(false);
  const lastResetRef = React.useRef(resetSignal);
  const lastRevealRef = React.useRef(revealSignal);

  const handleNext = React.useCallback(() => {
    setIdx((cur) => {
      let next = Math.floor(Math.random() * CHALLENGES.length);
      if (next === cur) next = (cur + 1) % CHALLENGES.length;
      return next;
    });
    setWrongClicks([]);
    setSolved(false);
  }, []);

  const handleReveal = React.useCallback(() => {
    setSolved(true);
  }, []);

  React.useEffect(() => {
    if (resetSignal !== lastResetRef.current) {
      lastResetRef.current = resetSignal;
      handleNext();
    }
  }, [resetSignal, handleNext]);

  React.useEffect(() => {
    if (revealSignal !== lastRevealRef.current) {
      lastRevealRef.current = revealSignal;
      if (!solved) handleReveal();
    }
  }, [revealSignal, solved, handleReveal]);

  React.useEffect(() => {
    onStatusChange?.({
      canReveal: !solved,
      solved,
      onNext: handleNext,
    });
  }, [onStatusChange, solved, handleNext]);

  const challenge = CHALLENGES[idx % CHALLENGES.length];
  const options = useMemo(() => seededShuffle(challenge.options, idx * 31 + 17), [challenge, idx]);

  const handlePick = (opt: CognateOption) => {
    if (solved) return;
    if (opt.isFalseFriend) {
      setSolved(true);
    } else if (!wrongClicks.includes(opt.code + opt.word)) {
      setWrongClicks((prev) => [...prev, opt.code + opt.word]);
    }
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
        gap: '1.05rem',
        transform: advanceSwipe.offsetX ? `translateX(${advanceSwipe.offsetX}px)` : undefined,
        transition: advanceSwipe.isDragging ? 'none' : 'transform 180ms var(--ease-smooth)',
      }}
    >
      {!hideHeader && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
            <Earth size={15} style={{ color: 'var(--origin-greek)' }} />
            <span className="eyebrow" style={{ color: 'var(--origin-greek)' }}>Cognate Detective</span>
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
            <button className="bare-icon-btn" onClick={handleNext} aria-label="Next cognate puzzle" title="New puzzle">
              <RefreshCw size={17} />
            </button>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
        <p className="game-instruction">Spot the false friend</p>
        <div
          style={{
            padding: '0.8rem 1rem',
            borderRadius: 'var(--radius-md)',
            background: 'var(--bg-subtle)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            gap: '0.2rem',
          }}
        >
          <button
            type="button"
            onClick={() => onSelectWord(challenge.english === 'embarrassed' ? 'embarrass' : challenge.english)}
            className="word-specimen"
            style={{ fontSize: '1.55rem', fontWeight: 500, color: 'var(--ink-primary)', padding: 0, lineHeight: 1.2 }}
          >
            {challenge.english}
          </button>
          <span style={{ fontSize: '0.94rem', color: 'var(--ink-secondary)', fontStyle: 'italic', lineHeight: 1.4 }}>
            “{challenge.englishHint}”
          </span>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: '0.65rem' }}>
        {options.map((opt) => {
          const key = opt.code + opt.word;
          const wasWrong = wrongClicks.includes(key);
          const isWinner = solved && opt.isFalseFriend;

          let bg = 'var(--bg-subtle)';
          let border = 'var(--border-subtle)';
          let color = 'var(--ink-primary)';

          if (isWinner) {
            bg = 'var(--accent-sage-soft)';
            border = 'var(--accent-sage)';
            color = 'var(--accent-sage)';
          } else if (wasWrong) {
            bg = 'var(--accent-amber-soft)';
            border = 'var(--accent-amber)';
            color = 'var(--accent-amber)';
          }

          return (
            <button
              key={key}
              type="button"
              onClick={() => handlePick(opt)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                gap: '0.25rem',
                padding: '0.78rem 0.95rem',
                borderRadius: 'var(--radius-md)',
                background: bg,
                border: `1.5px solid ${border}`,
                textAlign: 'left',
                transition: 'all 140ms ease',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: '0.6rem' }}>
                <span className="word-specimen" style={{ fontSize: '1.25rem', fontWeight: 500, color, lineHeight: 1.25, overflowWrap: 'anywhere', minWidth: 0 }}>
                  {opt.word}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--ink-muted)' }}>{opt.lang}</span>
                  <CountryFlag code={opt.code} title={opt.lang} size={22} />
                </span>
              </div>
              {(solved || wasWrong) && (
                <span style={{ fontSize: '0.86rem', color: isWinner ? 'var(--accent-sage)' : 'var(--ink-secondary)' }}>
                  “{opt.trueMeaning}”
                </span>
              )}
            </button>
          );
        })}
      </div>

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
