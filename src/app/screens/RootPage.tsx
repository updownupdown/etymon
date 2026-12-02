import { ChevronRight } from "lucide-react";
import { rootProgress, wordStatus } from "../../core/progress";
import { Credit, Parts, Progress, ROOT_STATE_LABEL, Status } from "../components/bits";
import { useData } from "../data";
import { href } from "../router";

const KIND_LABEL = { root: "Root", prefix: "Prefix", suffix: "Suffix", other: "Part" };

export function RootPage({ id }: { id: string }) {
  const { index, cards } = useData();
  const root = index.roots.get(id);
  if (!root) return <p className="muted">No root called “{id}”.</p>;
  const p = rootProgress(root, index.words, cards);

  return (
    <article className="stack">
      <header>
        <p className="eyebrow">
          {KIND_LABEL[root.kind]} · {root.origin.replace("-", " ")}
        </p>
        <h1 className={`headword root-form part-${root.kind}`}>{root.forms.join(" · ")}</h1>
        <p className="lead">“{root.meaning}”</p>
        {root.note && (
          <p className="muted">
            {root.note.value}
            <br />
            <Credit from={root.note.from} />
          </p>
        )}
      </header>

      <div className="card progress-card">
        <div className="card-head">
          <strong>{ROOT_STATE_LABEL[p.state]}</strong>
          <span className="muted small">
            {p.known} of {p.target} known to complete
            {p.learning > 0 && ` · ${p.learning} learning`}
          </span>
        </div>
        <Progress value={p.known} max={p.target} label="Root progress" />
      </div>

      <section>
        <h2>Family</h2>
        <ul className="list">
          {root.family.map((wid) => {
            const w = index.words.get(wid);
            return (
              <li key={wid}>
                <a href={href({ name: "word", id: wid })}>
                  <span className="list-main">
                    <span className="list-word">
                      {w?.parts ? <Parts parts={w.parts.value} size="inline" /> : wid}
                    </span>
                    <span className="gloss">{w?.senses[0]?.definition.value}</span>
                  </span>
                  <Status status={wordStatus(cards.get(wid), w)} />
                  <ChevronRight size={18} className="chev" aria-hidden />
                </a>
              </li>
            );
          })}
        </ul>
      </section>
    </article>
  );
}
