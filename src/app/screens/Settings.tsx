import { ArrowUpRight, CircleCheck, LoaderCircle, RefreshCw, TriangleAlert } from "lucide-react";
import type { Accent } from "../../core/model";
import { ACCENTS, DEFAULT_ACCENT_ORDER, speak } from "../../core/pronounce";
import { SOURCES } from "../../core/sources";
import { useData } from "../data";
import { APP_VERSION, applyUpdate, BUILD_TIME, checkForUpdate, useUpdateState } from "../pwa";

export function Settings() {
  return (
    <section className="stack">
      <h1>Settings</h1>
      <Pronunciation />
      <Updates />
      <Credits />
    </section>
  );
}

const CHOICES: Accent[] = ["CA", "US", "UK"];

function Pronunciation() {
  const { accentOrder, setAccentOrder } = useData();
  const first = accentOrder[0] ?? "CA";
  function choose(a: Accent) {
    void setAccentOrder([a, ...DEFAULT_ACCENT_ORDER.filter((x) => x !== a)]);
    speak("pronunciation", a);
  }
  return (
    <div className="card">
      <h2>Pronunciation</h2>
      <p className="muted">
        Which accent to show first. When a word has no pronunciation in that accent, the next one is
        used: {accentOrder.map((a) => ACCENTS[a].long).join(", then ")}.
      </p>
      <div className="segmented" role="radiogroup" aria-label="Accent shown first">
        {CHOICES.map((a) => (
          <button
            key={a}
            role="radio"
            aria-checked={first === a}
            className="segment"
            onClick={() => choose(a)}
          >
            {ACCENTS[a].long}
          </button>
        ))}
      </div>
    </div>
  );
}

function Updates() {
  const state = useUpdateState();
  const built = new Date(BUILD_TIME).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
  const message = {
    idle: null,
    checking: null,
    current: (
      <>
        <CircleCheck size={16} aria-hidden /> You're on the latest version.
      </>
    ),
    ready: <>A new version is ready. Reload to start using it.</>,
    unavailable: (
      <>
        <TriangleAlert size={16} aria-hidden /> Can't check right now. Are you offline?
      </>
    ),
    error: (
      <>
        <TriangleAlert size={16} aria-hidden /> The check failed. Try again in a moment.
      </>
    ),
  }[state];

  return (
    <div className="card">
      <div className="card-head">
        <h2>App</h2>
        <span className="muted small">
          Version {APP_VERSION} · {built}
        </span>
      </div>
      <div className="row">
        {state === "ready" ? (
          <button className="button" onClick={applyUpdate}>
            <RefreshCw size={18} aria-hidden /> Reload to update
          </button>
        ) : (
          <button
            className="button secondary"
            onClick={() => void checkForUpdate()}
            disabled={state === "checking"}
          >
            {state === "checking" ? (
              <LoaderCircle size={18} className="spin" aria-hidden />
            ) : (
              <RefreshCw size={18} aria-hidden />
            )}
            {state === "checking" ? "Checking…" : "Check for updates"}
          </button>
        )}
      </div>
      {message && (
        <p className="note" role="status">
          {message}
        </p>
      )}
    </div>
  );
}

function Credits() {
  return (
    <div className="card">
      <h2>About and credits</h2>
      <p className="muted">
        Etymon teaches English words through the roots they share. Definitions, etymologies and
        examples from Wiktionary are shared under CC BY-SA 4.0, and each one links to its entry.
        Etymonline is linked, never copied.
      </p>
      <ul className="link-list">
        {Object.values(SOURCES)
          .filter((s) => s.url)
          .map((s) => (
            <li key={s.id}>
              <a href={s.url} target="_blank" rel="noreferrer">
                <span>{s.name}</span>
                <span className="muted small">{s.licence}</span>
                <ArrowUpRight size={16} aria-hidden />
              </a>
            </li>
          ))}
      </ul>
    </div>
  );
}
