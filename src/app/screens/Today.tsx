import { ArrowRight, Plus, RotateCcw, Sparkles } from "lucide-react";
import { buildSession } from "../../core/session";
import { Progress } from "../components/bits";
import { useData } from "../data";
import { href } from "../router";

export function Today() {
  const { index, cards, addWord, favourites, reports } = useData();
  const plan = buildSession(index.bundle, cards, {
    favourites: new Set([...favourites.values()].filter((f) => f.kind === "word").map((f) => f.id)),
    hidden: new Set(reports.keys()),
  });
  const date = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  const s = plan.suggestedRoot;

  return (
    <section className="stack">
      <header>
        <p className="eyebrow">{date}</p>
        <h1>Today</h1>
      </header>

      {s && (
        <a className="root-card" href={href({ name: "root", id: s.root.id })}>
          <span className="root-card-top">
            <span className="eyebrow">Suggested root</span>
            <ArrowRight size={18} aria-hidden />
          </span>
          <span className="root-card-form">{s.root.forms.join(" · ")}</span>
          <span className="root-card-meaning">“{s.root.meaning}”</span>
          <Progress value={s.known} max={s.target} label="Root progress" />
          <span className="small">
            {s.known} of {s.target} known to complete
          </span>
        </a>
      )}

      <div className="stats">
        <div className="stat">
          <RotateCcw size={20} aria-hidden />
          <span className="stat-value">{plan.reviews.length}</span>
          <span className="stat-label">reviews due</span>
        </div>
        <div className="stat">
          <Sparkles size={20} aria-hidden />
          <span className="stat-value">{plan.newWords.length}</span>
          <span className="stat-label">new words</span>
        </div>
      </div>

      {plan.newWords.length > 0 && (
        <div className="card">
          <h2>New today</h2>
          <div className="chips">
            {plan.newWords.map((w) => (
              <a key={w} className="chip word-chip" href={href({ name: "word", id: w })}>
                {w}
              </a>
            ))}
          </div>
          <button
            className="button"
            onClick={() => Promise.all(plan.newWords.map((w) => addWord(w, "suggested")))}
          >
            <Plus size={18} aria-hidden /> Add to my words
          </button>
        </div>
      )}
      <p className="muted small center">Practice sessions are coming next.</p>
    </section>
  );
}
