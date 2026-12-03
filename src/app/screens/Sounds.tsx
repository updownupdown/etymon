import { Check, GraduationCap, RotateCcw, Volume2, X } from "lucide-react";
import { useMemo, useState } from "react";
import type { WordEntry } from "../../core/model";
import {
  ACCENTS,
  examplesBySound,
  mainPronunciation,
  MARKS,
  SOUNDS,
  soundsIn,
  speak,
  tokenize,
  type Sound,
  type SoundKind,
} from "../../core/pronounce";
import { isDue, newCard, Rating, review } from "../../core/scheduler";
import { SOUND_CARD_PREFIX } from "../../core/storage";
import { Credit } from "../components/bits";
import { useData } from "../data";
import { href } from "../router";

const GROUPS: { kind: SoundKind; title: string }[] = [
  { kind: "consonant", title: "Consonants" },
  { kind: "short vowel", title: "Short vowels" },
  { kind: "long vowel", title: "Long vowels" },
  { kind: "diphthong", title: "Diphthongs (two vowels gliding together)" },
  { kind: "r-coloured", title: "Vowels with an r" },
];

type Examples = Map<string, { word: WordEntry; ipa: string }[]>;

export function Sounds({ word: wordId }: { word?: string }) {
  const { index, accentOrder } = useData();
  const examples = useMemo(
    () => examplesBySound(index.words.values(), accentOrder, 8),
    [index, accentOrder],
  );
  const word = wordId ? index.words.get(wordId) : undefined;
  const focusIpa = word ? mainPronunciation(word, accentOrder)?.value : undefined;
  const focus = focusIpa ? soundsIn(focusIpa) : new Set<string>();
  const [practising, setPractising] = useState(false);

  return (
    <section className="stack">
      <header>
        <h1>Sounds</h1>
        <p className="muted">
          Dictionaries spell out how a word sounds with the International Phonetic Alphabet (IPA):
          one symbol for each sound, whatever the spelling. Most of English needs about 44.
        </p>
      </header>

      {word && focusIpa && <WordSounds word={word} ipa={focusIpa} />}

      {practising ? (
        <Practice examples={examples} onDone={() => setPractising(false)} />
      ) : (
        <button className="button" onClick={() => setPractising(true)}>
          <GraduationCap size={18} aria-hidden /> Practise reading IPA
        </button>
      )}

      {GROUPS.map((g) => (
        <section key={g.kind} className="card">
          <h2>{g.title}</h2>
          <ul className="sound-list">
            {SOUNDS.filter((s) => s.kind === g.kind).map((s) => (
              <SoundRow
                key={s.symbol}
                sound={s}
                examples={(examples.get(s.symbol) ?? []).slice(0, 3)}
                focus={focus.has(s.symbol)}
              />
            ))}
          </ul>
        </section>
      ))}

      <section className="card">
        <h2>Marks</h2>
        <ul className="sound-list">
          {MARKS.map((m) => (
            <li key={m.name} className="sound-row">
              <span className="sound-symbol">{m.symbol}</span>
              <span className="sound-body">
                <strong>{m.name}</strong>
                <span className="muted">{m.says}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <p className="muted small">
        Accents: words show the {ACCENTS[accentOrder[0]!].long.toLowerCase()} pronunciation when the
        dictionary has one, then follow your accent order in Settings. Example words and their IPA
        come from Wiktionary; the sound descriptions are written for Etymon. Audio uses your
        device's own voice.
      </p>
      <Credit
        from={{
          source: "wiktionary",
          url: "https://en.wiktionary.org/wiki/Appendix:English_pronunciation",
        }}
      />
    </section>
  );
}

function WordSounds({ word, ipa }: { word: WordEntry; ipa: string }) {
  return (
    <div className="card focus-card">
      <div className="card-head">
        <h2>
          Sounds in{" "}
          <a href={href({ name: "word", id: word.id })} className="inline-word">
            {word.id}
          </a>
        </h2>
        <SayButton text={word.id} />
      </div>
      <p className="ipa-big">
        {tokenize(ipa).map((t, i) =>
          t.sound ? (
            <a key={i} href={`#sound-${encodeURIComponent(t.sound.symbol)}`} className="ipa-token">
              {t.text}
            </a>
          ) : (
            <span key={i} className="ipa-mark">
              {t.text}
            </span>
          ),
        )}
      </p>
      <p className="muted small">The highlighted rows below are the sounds in this word.</p>
    </div>
  );
}

function SoundRow({
  sound,
  examples,
  focus,
}: {
  sound: Sound;
  examples: { word: WordEntry; ipa: string }[];
  focus: boolean;
}) {
  return (
    <li id={`sound-${sound.symbol}`} className={`sound-row${focus ? " focus" : ""}`}>
      <span className="sound-symbol">{sound.symbol}</span>
      <span className="sound-body">
        <span>{sound.says}</span>
        {examples.length > 0 && (
          <span className="sound-examples">
            {examples.map(({ word, ipa }) => (
              <span key={word.id} className="sound-example">
                <a href={href({ name: "word", id: word.id })} className="inline-word">
                  {word.id}
                </a>{" "}
                <Highlighted ipa={ipa} symbol={sound.symbol} />
                <SayButton text={word.id} />
              </span>
            ))}
          </span>
        )}
      </span>
    </li>
  );
}

function Highlighted({ ipa, symbol }: { ipa: string; symbol: string }) {
  return (
    <span className="ipa">
      {tokenize(ipa).map((t, i) =>
        t.sound?.symbol === symbol ? <mark key={i}>{t.text}</mark> : <span key={i}>{t.text}</span>,
      )}
    </span>
  );
}

function SayButton({ text }: { text: string }) {
  const { accentOrder } = useData();
  return (
    <button
      className="icon-button small"
      aria-label={`Say ${text}`}
      onClick={() => speak(text, accentOrder[0])}
    >
      <Volume2 size={16} aria-hidden />
    </button>
  );
}

// --- practice -------------------------------------------------------------

interface Question {
  symbol: string;
  answer: WordEntry;
  ipa: string;
  options: WordEntry[];
}

function shuffle<T>(xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Due sounds first, then the next sound not yet practised, in chart order. */
function nextQuestion(
  examples: Examples,
  cards: Map<string, { card: Parameters<typeof isDue>[0] }>,
  skip?: string,
): Question | undefined {
  const usable = SOUNDS.filter((s) => (examples.get(s.symbol)?.length ?? 0) > 0);
  const now = new Date();
  const due = usable.filter((s) => {
    const c = cards.get(SOUND_CARD_PREFIX + s.symbol);
    return c && isDue(c.card, now);
  });
  const fresh = usable.filter((s) => !cards.has(SOUND_CARD_PREFIX + s.symbol));
  const pool = [...due, ...fresh].filter((s) => s.symbol !== skip);
  const sound = pool[0] ?? shuffle(usable)[0];
  if (!sound) return undefined;
  const { word: answer, ipa } = shuffle(examples.get(sound.symbol)!)[0]!;
  const others = new Map<string, WordEntry>();
  for (const list of shuffle([...examples.values()])) {
    for (const { word } of list) if (word.id !== answer.id) others.set(word.id, word);
    if (others.size > 30) break;
  }
  const options = shuffle([answer, ...shuffle([...others.values()]).slice(0, 3)]);
  return { symbol: sound.symbol, answer, ipa, options };
}

function Practice({ examples, onDone }: { examples: Examples; onDone: () => void }) {
  const { cards, saveCard } = useData();
  const [q, setQ] = useState(() => nextQuestion(examples, cards));
  const [picked, setPicked] = useState<string>();
  const [score, setScore] = useState({ right: 0, total: 0 });

  if (!q) return <p className="muted">There aren't enough words with IPA to practise yet.</p>;

  async function choose(id: string) {
    if (picked || !q) return;
    setPicked(id);
    const right = id === q.answer.id;
    setScore((s) => ({ right: s.right + (right ? 1 : 0), total: s.total + 1 }));
    const key = SOUND_CARD_PREFIX + q.symbol;
    const existing = cards.get(key);
    await saveCard({
      wordId: key,
      card: review(existing?.card ?? newCard(), right ? Rating.Good : Rating.Again),
      addedAt: existing?.addedAt ?? new Date().toISOString(),
      via: "sounds",
    });
  }

  return (
    <div className="card practice">
      <div className="card-head">
        <h2>Which word is this?</h2>
        <span className="muted small">
          {score.right} of {score.total} right
        </span>
      </div>
      <p className="ipa-big">
        <Highlighted ipa={q.ipa} symbol={q.symbol} />
      </p>
      <div className="options">
        {q.options.map((o) => {
          const state = !picked
            ? ""
            : o.id === q.answer.id
              ? " right"
              : o.id === picked
                ? " wrong"
                : "";
          return (
            <button key={o.id} className={`option${state}`} onClick={() => void choose(o.id)}>
              {o.id}
              {state === " right" && <Check size={18} aria-hidden />}
              {state === " wrong" && <X size={18} aria-hidden />}
            </button>
          );
        })}
      </div>
      {picked && (
        <p className="note">
          <mark className="ipa">{q.symbol}</mark> {SOUNDS.find((s) => s.symbol === q.symbol)?.says}.
        </p>
      )}
      <div className="row">
        {picked && (
          <button
            className="button"
            onClick={() => {
              setQ(nextQuestion(examples, cards, q.symbol));
              setPicked(undefined);
            }}
          >
            <RotateCcw size={18} aria-hidden /> Next
          </button>
        )}
        <button className="button secondary" onClick={onDone}>
          Done
        </button>
      </div>
    </div>
  );
}
