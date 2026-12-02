import { buildSession } from "../../core/session";
import { Progress } from "../components/bits";
import { useData } from "../data";
import { href } from "../router";

export function Today() {
  const { index, cards, addWord } = useData();
  const plan = buildSession(index.bundle, cards);
  const date = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  const s = plan.suggestedRoot;

  return (
    <section>
      <p className="eyebrow">{date}</p>
      <h1>Today</h1>

      {s && (
        <a className="root-card" href={href({ name: "root", id: s.root.id })}>
          <span className="eyebrow">Suggested root</span>
          <span className="root-card-form">{s.root.forms.join(" · ")}</span>
          <span>“{s.root.meaning}”</span>
          <Progress value={s.known} max={s.target} />
          <span className="small">
            {s.known} of {s.target} known to complete
          </span>
        </a>
      )}

      <h2>Session plan</h2>
      <ul className="plan">
        <li>
          <strong>{plan.reviews.length}</strong> reviews due
        </li>
        <li>
          <strong>{plan.newWords.length}</strong> new words
          {plan.newWords.length > 0 && <>: {plan.newWords.join(", ")}</>}
        </li>
      </ul>
      {plan.newWords.length > 0 && (
        <button onClick={() => Promise.all(plan.newWords.map((w) => addWord(w, "suggested")))}>
          Add today's new words
        </button>
      )}
      <p className="muted small">Practice sessions are coming next.</p>
    </section>
  );
}
