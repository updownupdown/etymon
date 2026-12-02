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
    <article>
      <p className="eyebrow">
        {KIND_LABEL[root.kind]} · {root.origin.replace("-", " ")}
      </p>
      <h1 className="headword">{root.forms.join(" · ")}</h1>
      <p className="lead">“{root.meaning}”</p>
      {root.note && (
        <p className="muted">
          {root.note.value} <Credit from={root.note.from} />
        </p>
      )}

      <div className="progress-block">
        <Progress value={p.known} max={p.target} />
        <p className="small">
          {ROOT_STATE_LABEL[p.state]} · {p.known} of {p.target} known to complete
          {p.learning > 0 && ` · ${p.learning} learning`}
        </p>
      </div>

      <h2>Family</h2>
      <ul className="family">
        {root.family.map((wid) => {
          const w = index.words.get(wid);
          return (
            <li key={wid}>
              <a href={href({ name: "word", id: wid })}>
                {w?.parts ? <Parts parts={w.parts.value} size="inline" /> : wid}
              </a>
              <span className="gloss">{w?.senses[0]?.definition.value}</span>
              <Status status={wordStatus(cards.get(wid), w)} />
            </li>
          );
        })}
      </ul>
    </article>
  );
}
