import { wordStatus } from "../../core/progress";
import { etymonlineUrl, wiktionaryUrl } from "../../core/sources";
import { Credit, Parts, Status } from "../components/bits";
import { useData } from "../data";
import { href } from "../router";

export function Word({ id }: { id: string }) {
  const { index, cards, captures, addWord } = useData();
  const mine = captures.filter((c) => c.word === id && c.sentence);
  const word = index.words.get(id);
  if (!word) {
    return (
      <section>
        <h1>{id}</h1>
        <p className="muted">This word isn't in Etymon's data yet.</p>
        <p>
          <a href={wiktionaryUrl(id)}>Look it up on Wiktionary</a> ·{" "}
          <a href={etymonlineUrl(id)}>Etymonline</a>
        </p>
      </section>
    );
  }
  const status = wordStatus(cards.get(id), word);
  const roots = index.rootsOfWord.get(id) ?? [];
  const family = [
    ...new Set(roots.filter((r) => r.kind === "root").flatMap((r) => r.family)),
  ].filter((w) => w !== id);

  return (
    <article className="word">
      <header className="word-head">
        <h1 className="headword">{word.id}</h1>
        <p className="muted">
          {word.ipa?.value} · {word.senses[0]?.partOfSpeech}
        </p>
        {word.review === "unreviewed" && (
          <p className="unreviewed">From Wiktionary, not reviewed. Doesn't count toward roots.</p>
        )}
        <div className="row">
          {cards.has(id) ? (
            <Status status={status} />
          ) : (
            <button onClick={() => addWord(id, "explore")}>Add to my words</button>
          )}
        </div>
      </header>

      {word.parts && (
        <section>
          <h2>Word parts</h2>
          <Parts parts={word.parts.value} />
          {word.literal && <p className="literal">Literally “{word.literal}”</p>}
        </section>
      )}

      <section>
        <h2>Meaning</h2>
        {word.senses.map((s, i) => (
          <div key={i} className="sense">
            <p>{s.definition.value}</p>
            {s.examples.map((e, j) => (
              <blockquote key={j}>{e.value}</blockquote>
            ))}
            <Credit from={s.definition.from} />
          </div>
        ))}
        {mine.map((c) => (
          <div key={c.id} className="sense">
            <blockquote>{c.sentence}</blockquote>
            <span className="credit">
              From your reading{c.book && <> · {c.book}</>}
              {c.page && <>, p. {c.page}</>}
            </span>
          </div>
        ))}
      </section>

      {word.etymology && (
        <section>
          <h2>How it reached English</h2>
          <ol className="timeline">
            {word.etymology.value.map((step, i) => (
              <li key={i}>
                <span className="lang">{step.language}</span> <em>{step.form}</em>
                {step.gloss && <> “{step.gloss}”</>}
                {step.note && <div className="muted small">{step.note}</div>}
              </li>
            ))}
          </ol>
          <Credit from={word.etymology.from} />{" "}
          <a className="small" href={etymonlineUrl(id)}>
            More on Etymonline
          </a>
        </section>
      )}

      {family.length > 0 && (
        <section>
          <h2>Same family</h2>
          <div className="chips">
            {family.map((w) => (
              <a key={w} className="chip" href={href({ name: "word", id: w })}>
                {w}
              </a>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
