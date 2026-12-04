import { ChevronRight, Search, Star, X } from "lucide-react";
import { useState } from "react";
import { wordStatus } from "../../core/progress";
import { Definition, Status } from "../components/bits";
import { useData } from "../data";
import { href } from "../router";

export function Explore() {
  const { index, cards, isFavourite } = useData();
  const [q, setQ] = useState("");
  const [starred, setStarred] = useState(false);
  const query = q.trim().toLowerCase();
  const words = [...index.words.values()]
    .filter((w) => !starred || isFavourite("word", w.id))
    .filter((w) => query || starred || w.tier !== "hidden")
    .filter((w) => !query || w.id.includes(query))
    .sort((a, b) =>
      query
        ? a.id.indexOf(query) - b.id.indexOf(query) || a.id.localeCompare(b.id)
        : (b.zipf ?? 0) - (a.zipf ?? 0) || a.id.localeCompare(b.id),
    );

  return (
    <section className="stack">
      <h1>Explore</h1>
      <form
        className="search"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (query) window.location.hash = href({ name: "word", id: query });
        }}
      >
        <Search size={18} aria-hidden />
        <input
          type="search"
          placeholder="Search any word"
          aria-label="Search any word"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
        />
        {q && (
          <button type="button" className="icon-button" aria-label="Clear" onClick={() => setQ("")}>
            <X size={18} />
          </button>
        )}
      </form>
      <div className="filters" role="tablist" aria-label="Filter words">
        <button
          role="tab"
          aria-selected={!starred}
          className="filter"
          onClick={() => setStarred(false)}
        >
          All words
        </button>
        <button
          role="tab"
          aria-selected={starred}
          className="filter"
          onClick={() => setStarred(true)}
        >
          <Star size={14} aria-hidden /> Favourites
        </button>
      </div>
      <ul className="list">
        {words.slice(0, 200).map((w) => (
          <li key={w.id}>
            <a href={href({ name: "word", id: w.id })}>
              <span className="list-main">
                <span className="list-word">{w.id}</span>
                <span className="gloss">
                  <Definition text={w.senses[0]?.definition.value} />
                </span>
              </span>
              {cards.has(w.id) && <Status status={wordStatus(cards.get(w.id), w)} />}
              <ChevronRight size={18} className="chev" aria-hidden />
            </a>
          </li>
        ))}
      </ul>
      {words.length > 200 && (
        <p className="muted small center">
          Showing 200 of {words.length}. Type to narrow the list.
        </p>
      )}
      {words.length === 0 &&
        (starred && !query ? (
          <p className="empty">No favourites yet. Tap the star on any word to keep it here.</p>
        ) : (
          <p className="empty">Nothing matches “{query}” yet. Press search to look it up anyway.</p>
        ))}
    </section>
  );
}
