import { useState } from "react";
import type { Origin, PartKind } from "../../core/model";
import { overview } from "../../core/progress";
import { ROOT_STATE_LABEL } from "../components/bits";
import { useData } from "../data";
import { href } from "../router";

type Filter = "all" | Origin | Exclude<PartKind, "root" | "other">;
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "latin", label: "Latin" },
  { id: "greek", label: "Greek" },
  { id: "old-english", label: "Old English" },
  { id: "prefix", label: "Prefixes" },
  { id: "suffix", label: "Suffixes" },
];

export function RootTable() {
  const { index, cards } = useData();
  const [filter, setFilter] = useState<Filter>("all");
  const o = overview(index.bundle, cards);
  const shown = o.roots.filter(({ root }) => {
    if (filter === "all") return true;
    if (filter === "prefix" || filter === "suffix") return root.kind === filter;
    return root.origin === filter && root.kind === "root";
  });

  return (
    <section>
      <h1>Roots</h1>
      <p className="muted">
        {o.rootsComplete} of {o.rootsCounted} complete · {o.wordsKnown} words known
      </p>
      <div className="filters" role="tablist">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            role="tab"
            aria-selected={filter === f.id}
            className="filter"
            onClick={() => setFilter(f.id)}
          >
            {f.label}
          </button>
        ))}
      </div>
      <div className="table">
        {shown.map(({ root, known, target, state }) => (
          <a
            key={root.id}
            className={`tile tile-${state}`}
            href={href({ name: "root", id: root.id })}
            title={ROOT_STATE_LABEL[state]}
          >
            <span className="tile-form">{root.forms[0]}</span>
            <span className="tile-meaning">{root.meaning}</span>
            <span className="tile-count">
              {known}/{target}
            </span>
          </a>
        ))}
        {shown.length === 0 && <p className="muted">No roots here yet.</p>}
      </div>
      <p className="legend small">
        <span className="tile-complete swatch" /> Complete <span className="tile-most swatch" />{" "}
        Most <span className="tile-started swatch" /> Started{" "}
        <span className="tile-not-yet swatch" /> Not yet
      </p>
    </section>
  );
}
