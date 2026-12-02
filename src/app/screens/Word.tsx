import { BookOpen, Plus } from "lucide-react";
import { wordStatus } from "../../core/progress";
import { etymonlineUrl, wiktionaryUrl } from "../../core/sources";
import { Credit, ExternalLink, Parts, Status } from "../components/bits";
import { useData } from "../data";
import { href } from "../router";

export function Word({ id }: { id: string }) {
  const { index, cards, captures, addWord } = useData();
  const mine = captures.filter((c) => c.word === id && c.sentence);
  const word = index.words.get(id);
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
        <h1 className="headword">{word.id}</h1>
        <p className="pron">
          {word.ipa && <span className="ipa">{word.ipa.value}</span>}
          <span className="pos">{word.senses[0]?.partOfSpeech}</span>
        </p>
        {word.review === "unreviewed" && (
          <p className="unreviewed">From Wiktionary, not reviewed. Doesn't count toward roots.</p>
        )}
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
    </article>
  );
}
