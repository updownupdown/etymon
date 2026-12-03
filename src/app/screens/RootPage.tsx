import { ChevronRight } from "lucide-react";
import { rootProgress, wordStatus } from "../../core/progress";
import type { WordEntry } from "../../core/model";
import {
  Credit,
  FavouriteButton,
  Parts,
  Progress,
  ROOT_STATE_LABEL,
  Status,
} from "../components/bits";
import { useData } from "../data";
import { href } from "../router";

const KIND_LABEL = { root: "Root", prefix: "Prefix", suffix: "Suffix", other: "Part" };

export function RootPage({ id }: { id: string }) {
  const { index, cards, reports } = useData();
  const root = index.roots.get(id);
  if (!root) return <p className="muted">No root called “{id}”.</p>;
  const hidden = new Set(reports.keys());
  const p = rootProgress(root, index.words, cards, hidden);
  const members = root.family.map((wid) => ({ wid, w: index.words.get(wid) }));
  const main = members.filter(({ wid, w }) => w?.tier === "core" && !hidden.has(wid));
  const extra = members.filter(({ wid, w }) => w?.tier === "extra" && !hidden.has(wid));
  const also = members.filter(({ wid, w }) => !w || w.tier === "hidden" || hidden.has(wid));

  return (
    <article className="stack">
      <header>
        <p className="eyebrow">
          {KIND_LABEL[root.kind]} · {root.origin.replace("-", " ")}
        </p>
        <div className="title-row">
          <h1 className={`headword root-form part-${root.kind}`}>{root.forms.join(" · ")}</h1>
          <FavouriteButton kind="root" id={root.id} />
        </div>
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

      <FamilyList title="Family" note="These count toward completing the root." items={main} />
      <FamilyList title="More words" items={extra} />
      {also.length > 0 && (
        <details className="also">
          <summary>
            Also from this root <span className="muted small">({also.length})</span>
          </summary>
          <p className="muted small">
            The root is hard to see in these, or you reported them, so they're kept out of practice.
          </p>
          <FamilyList items={also} />
        </details>
      )}
    </article>
  );
}

function FamilyList({
  title,
  note,
  items,
}: {
  title?: string;
  note?: string;
  items: { wid: string; w?: WordEntry }[];
}) {
  const { cards } = useData();
  if (!items.length) return null;
  return (
    <section>
      {title && <h2>{title}</h2>}
      {note && <p className="muted small">{note}</p>}
      <ul className="list">
        {items.map(({ wid, w }) => (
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
        ))}
      </ul>
    </section>
  );
}
