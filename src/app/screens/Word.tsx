import { BookOpen, Flag, Plus, Undo2, Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import type { WordEntry } from "../../core/model";
import { ACCENTS, orderPronunciations, speak } from "../../core/pronounce";
import { wordStatus } from "../../core/progress";
import { etymonlineUrl, wiktionaryUrl } from "../../core/sources";
import type { ReportReason } from "../../core/storage";
import { Credit, ExternalLink, FavouriteButton, Parts, Status, TierNote } from "../components/bits";
import { useData } from "../data";
import { href } from "../router";

export function Word({ id }: { id: string }) {
  const { index, cards, captures, addWord, reports } = useData();
  const mine = captures.filter((c) => c.word === id && c.sentence);
  const word = useFullWord(id);
  if (!word) {
    return (
      <section className="stack">
        <h1 className="headword">{id}</h1>
        <p className="muted">This word isn't in Etymon's dictionary yet.</p>
        <div className="row">
          <ExternalLink to={wiktionaryUrl(id)}>Wiktionary</ExternalLink>
          <ExternalLink to={etymonlineUrl(id)}>Etymonline</ExternalLink>
        </div>
      </section>
    );
  }
  const status = wordStatus(cards.get(id), word);
  const roots = index.rootsOfWord.get(id) ?? [];
  const family = [
    ...new Set(roots.filter((r) => r.kind === "root").flatMap((r) => r.family)),
  ].filter((w) => w !== id);

  return (
    <article className="stack">
      <header className="word-head">
        <div className="title-row">
          <h1 className="headword">{word.id}</h1>
          <FavouriteButton kind="word" id={id} />
        </div>
        <Pronunciations word={word} />
        <TierNote word={word} />
        <div className="row">
          {cards.has(id) ? (
            <Status status={status} />
          ) : (
            <button className="button" onClick={() => addWord(id, "explore")}>
              <Plus size={18} aria-hidden /> Add to my words
            </button>
          )}
        </div>
      </header>

      {word.parts && (
        <section className="card">
          <h2>Word parts</h2>
          <Parts parts={word.parts.value} />
          {word.literal && (
            <p className="literal">
              Literally <q>{word.literal}</q>
            </p>
          )}
        </section>
      )}

      <section className="card">
        <h2>Meaning</h2>
        {word.senses.map((s, i) => (
          <div key={i} className="sense">
            <p className="definition">{s.definition.value}</p>
            {s.examples.map((e, j) => (
              <blockquote key={j} className="usage">
                {e.value}
              </blockquote>
            ))}
            <Credit from={s.definition.from} />
          </div>
        ))}
        {mine.map((c) => (
          <div key={c.id} className="sense">
            <blockquote className="usage">{c.sentence}</blockquote>
            <span className="credit">
              <BookOpen size={13} aria-hidden /> From your reading
              {c.book && <> · {c.book}</>}
              {c.page && <>, p. {c.page}</>}
            </span>
          </div>
        ))}
      </section>

      {word.etymology && (
        <section className="card">
          <h2>How it reached English</h2>
          <ol className="timeline">
            {word.etymology.value.map((step, i) => (
              <li key={i}>
                <span className="lang">{step.language}</span>
                <span className="step-form">{step.form}</span>
                {step.gloss && <span className="step-gloss">“{step.gloss}”</span>}
                {step.note && <span className="step-note">{step.note}</span>}
              </li>
            ))}
          </ol>
          <div className="card-foot">
            <Credit from={word.etymology.from} />
            <ExternalLink to={etymonlineUrl(id)}>Etymonline</ExternalLink>
          </div>
        </section>
      )}

      {family.length > 0 && (
        <section className="card">
          <h2>Same family</h2>
          <div className="chips">
            {family.map((w) => (
              <a key={w} className="chip word-chip" href={href({ name: "word", id: w })}>
                {w}
              </a>
            ))}
          </div>
        </section>
      )}

      {reports.has(id) ? <Reported id={id} /> : <ReportProblem id={id} />}
    </article>
  );
}

function Pronunciations({ word }: { word: WordEntry }) {
  const { accentOrder } = useData();
  const [showAll, setShowAll] = useState(false);
  const list = word.ipa ? orderPronunciations(word.ipa.value, accentOrder) : [];
  const [main, ...rest] = list;
  const pos = word.senses[0]?.partOfSpeech;
  return (
    <div className="pron-block">
      <p className="pron">
        {main && (
          <>
            {main.accent && <span className="accent-tag">{ACCENTS[main.accent].label}</span>}
            <a
              className="ipa"
              href={href({ name: "sounds", word: word.id })}
              title="What these symbols mean"
            >
              {main.value}
            </a>
            <button
              className="icon-button small"
              aria-label={`Say ${word.id}`}
              onClick={() => speak(word.id, main.accent ?? accentOrder[0])}
            >
              <Volume2 size={18} aria-hidden />
            </button>
          </>
        )}
        <span className="pos">{pos}</span>
      </p>
      {rest.length > 0 && (
        <>
          <button className="link-button" onClick={() => setShowAll(!showAll)}>
            {showAll
              ? "Hide other accents"
              : `${rest.length} more pronunciation${rest.length > 1 ? "s" : ""}`}
          </button>
          {showAll && (
            <ul className="alt-prons">
              {rest.map((p, i) => (
                <li key={i}>
                  <span className="accent-tag">{p.accent ? ACCENTS[p.accent].label : "—"}</span>
                  <span className="ipa">{p.value}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

const REASONS: { id: ReportReason; label: string }[] = [
  { id: "wrong-family", label: "It isn't from this root" },
  { id: "wrong-parts", label: "The word parts are wrong" },
  { id: "bad-definition", label: "The definition is wrong or garbled" },
  { id: "other", label: "Something else" },
];

function ReportProblem({ id }: { id: string }) {
  const { report } = useData();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>("wrong-family");
  const [note, setNote] = useState("");
  if (!open) {
    return (
      <button className="link-button quiet" onClick={() => setOpen(true)}>
        <Flag size={15} aria-hidden /> Report a problem
      </button>
    );
  }
  return (
    <form
      className="card form"
      onSubmit={(e) => {
        e.preventDefault();
        void report({
          wordId: id,
          reason,
          note: note.trim() || undefined,
          reportedAt: new Date().toISOString(),
        });
      }}
    >
      <h2>Report a problem</h2>
      <p className="muted small">
        The word is hidden from your lists and practice. Reports go into your export, and fixes are
        made in the rules that build the dictionary.
      </p>
      <div className="choices" role="radiogroup">
        {REASONS.map((r) => (
          <label key={r.id} className="choice">
            <input
              type="radio"
              name="reason"
              checked={reason === r.id}
              onChange={() => setReason(r.id)}
            />
            {r.label}
          </label>
        ))}
      </div>
      <label>
        Note (optional)
        <input className="input" value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <div className="row">
        <button type="submit" className="button">
          <Flag size={18} aria-hidden /> Report and hide
        </button>
        <button type="button" className="button secondary" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function Reported({ id }: { id: string }) {
  const { unreport } = useData();
  return (
    <div className="card reported">
      <p>
        <Flag size={16} aria-hidden /> You reported this word, so it's hidden from your lists and
        practice.
      </p>
      <button className="button secondary small-quiet" onClick={() => void unreport(id)}>
        <Undo2 size={18} aria-hidden /> Undo
      </button>
    </div>
  );
}

/** The index summary at once, then the full entry from its word file. */
function useFullWord(id: string): WordEntry | undefined {
  const { index } = useData();
  const [full, setFull] = useState<WordEntry>();
  useEffect(() => {
    let live = true;
    setFull(undefined);
    index.loadWord(id).then(
      (w) => live && setFull(w),
      () => undefined, // offline and not cached yet: keep the summary
    );
    return () => {
      live = false;
    };
  }, [index, id]);
  return full?.id === id ? full : index.words.get(id);
}
