import { useState } from "react";
import { wordStatus } from "../../core/progress";
import { Status } from "../components/bits";
import { useData } from "../data";
import { href } from "../router";

export function Explore() {
  const { index, cards } = useData();
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();
  const words = [...index.words.values()]
    .filter((w) => !query || w.id.includes(query))
    .sort(
      (a, b) => (query ? a.id.indexOf(query) - b.id.indexOf(query) : 0) || a.id.localeCompare(b.id),
    );

  return (
    <section>
      <h1>Explore</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (query) window.location.hash = href({ name: "word", id: query });
        }}
      >
        <input
          className="search"
          type="search"
          placeholder="Search a word"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
        />
      </form>
      <ul className="list">
        {words.map((w) => (
          <li key={w.id}>
            <a href={href({ name: "word", id: w.id })}>{w.id}</a>
            <span className="gloss">{w.senses[0]?.definition.value}</span>
            {cards.has(w.id) && <Status status={wordStatus(cards.get(w.id), w)} />}
          </li>
        ))}
      </ul>
    </section>
  );
}
