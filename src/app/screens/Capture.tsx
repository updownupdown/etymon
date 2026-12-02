import { BookmarkCheck, Check } from "lucide-react";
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
    <section className="stack">
      <header>
        <h1>Capture</h1>
        <p className="muted">
          Add a word you met while reading. Its sentence becomes the word's first example.
        </p>
      </header>
      {saved && (
        <div className="card success" role="status">
          <BookmarkCheck size={20} aria-hidden />
          <p>
            Saved <a href={href({ name: "word", id: saved })}>{saved}</a>.{" "}
            {index.words.has(saved)
              ? "It's in your words now."
              : "It isn't in the dictionary yet, so it's kept with your captures."}
          </p>
        </div>
      )}
      <form className="card form" onSubmit={onSubmit}>
        <label>
          Word
          <input
            className="input word-input"
            value={word}
            onChange={(e) => setWord(e.target.value)}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
          />
        </label>
        <label>
          Sentence
          <textarea
            className="input usage-input"
            value={sentence}
            onChange={(e) => setSentence(e.target.value)}
            rows={3}
            placeholder="The sentence you found it in"
          />
        </label>
        <div className="row nowrap">
          <label className="grow">
            Book
            <input className="input" value={book} onChange={(e) => setBook(e.target.value)} />
          </label>
          <label className="narrow">
            Page
            <input
              className="input"
              value={page}
              onChange={(e) => setPage(e.target.value)}
              inputMode="numeric"
            />
          </label>
        </div>
        <button type="submit" className="button">
          <Check size={18} aria-hidden /> Save word
        </button>
      </form>
    </section>
  );
}
