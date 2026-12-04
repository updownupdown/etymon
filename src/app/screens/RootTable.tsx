import { Check } from "lucide-react";
import { useState } from "react";
import type { Origin, PartKind } from "../../core/model";
import { overview } from "../../core/progress";
import { Progress, ROOT_STATE_LABEL } from "../components/bits";
import { useData } from "../data";
import { href } from "../router";

type Filter = "all" | "starred" | Origin | Exclude<PartKind, "root" | "other">;
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "starred", label: "Favourites" },
  { id: "latin", label: "Latin" },
  { id: "greek", label: "Greek" },
  { id: "old-english", label: "Old English" },
  { id: "prefix", label: "Prefixes" },
  { id: "suffix", label: "Suffixes" },
];

export function RootTable() {
  const { index, cards, isFavourite } = useData();
  const [filter, setFilter] = useState<Filter>("all");
  const o = overview(index.bundle, cards);
  const shown = o.roots.filter(({ root }) => {
    if (filter === "all") return true;
    if (filter === "starred") return isFavourite("root", root.id);
    if (filter === "prefix" || filter === "suffix") return root.kind === filter;
    return root.origin === filter && root.kind === "root";
  });

  return (
    <section className="stack">
      <header>
        <h1>Roots</h1>
        <div className="summary">
          <span>
            <strong>{o.rootsComplete}</strong> of {o.rootsCounted} complete
          </span>
          <span>
            <strong>{o.wordsKnown}</strong> words known
          </span>
        </div>
        <Progress value={o.rootsComplete} max={o.rootsCounted} label="Roots complete" />
      </header>
      <div className="filters" role="tablist" aria-label="Filter roots">
        {FILTERS.filter(
          (f) =>
            f.id === "all" ||
            f.id === "starred" ||
            o.roots.some(({ root }) =>
              f.id === "prefix" || f.id === "suffix"
                ? root.kind === f.id
                : root.origin === f.id && root.kind === "root",
            ),
        ).map((f) => (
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
            className={`tile tile-${state} tile-kind-${root.kind}`}
            href={href({ name: "root", id: root.id })}
            aria-label={`${root.forms[0]}, ${root.meaning}: ${ROOT_STATE_LABEL[state]}, ${known} of ${target}`}
          >
            <span className="tile-form">
              {root.kind === "prefix" ? `${root.forms[0]}-` : root.forms[0]}
            </span>
            <span className="tile-meaning">{root.meaning}</span>
            <span className="tile-count">
              {state === "complete" ? <Check size={14} strokeWidth={2.5} aria-hidden /> : null}
              {known}/{target}
            </span>
          </a>
        ))}
      </div>
      {shown.length === 0 && (
        <p className="empty">
          {filter === "starred"
            ? "No favourite roots yet. Tap the star on a root's page."
            : "No roots in this group yet."}
        </p>
      )}
      <p className="legend">
        <span className="swatch tile-complete" /> Complete
        <span className="swatch tile-most" /> Most
        <span className="swatch tile-started" /> Started
        <span className="swatch tile-not-yet" /> Not yet
      </p>
    </section>
  );
}
