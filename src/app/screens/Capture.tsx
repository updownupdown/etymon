import { useState } from "react";
import { useData } from "../data";
import { href } from "../router";

export function Capture() {
  const { index, capture } = useData();
  const [word, setWord] = useState("");
  const [sentence, setSentence] = useState("");
  const [book, setBook] = useState("");
  const [page, setPage] = useState("");
  const [saved, setSaved] = useState<string>();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const w = word.trim().toLowerCase();
    if (!w) return;
    await capture({
      id: crypto.randomUUID(),
      word: w,
      sentence: sentence.trim() || undefined,
      book: book.trim() || undefined,
      page: page.trim() || undefined,
      capturedAt: new Date().toISOString(),
    });
    setSaved(w);
    setWord("");
    setSentence("");
    setPage("");
  }

  return (
    <section>
      <h1>Capture</h1>
      <p className="muted">
        Add a word you met while reading. The sentence becomes its first example.
      </p>
      <form className="form" onSubmit={onSubmit}>
        <label>
          Word
          <input
            value={word}
            onChange={(e) => setWord(e.target.value)}
            autoCapitalize="none"
            required
          />
        </label>
        <label>
          Sentence
          <textarea value={sentence} onChange={(e) => setSentence(e.target.value)} rows={3} />
        </label>
        <div className="row">
          <label className="grow">
            Book
            <input value={book} onChange={(e) => setBook(e.target.value)} />
          </label>
          <label className="narrow">
            Page
            <input value={page} onChange={(e) => setPage(e.target.value)} inputMode="numeric" />
          </label>
        </div>
        <button type="submit">Save</button>
      </form>
      {saved && (
        <p role="status">
          Saved <a href={href({ name: "word", id: saved })}>{saved}</a>.{" "}
          {index.words.has(saved)
            ? "It's in your words now."
            : "It isn't in Etymon's data yet, so it's kept with your captures for later."}
        </p>
      )}
    </section>
  );
}
