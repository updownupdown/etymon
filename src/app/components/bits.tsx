import type { WordPart } from "../../core/model";
import type { RootState, WordStatus } from "../../core/progress";
import { SOURCES, type Source } from "../../core/sources";
import { href } from "../router";

export function Parts({ parts, size = "large" }: { parts: WordPart[]; size?: "large" | "inline" }) {
  if (size === "inline") {
    return (
      <span className="parts-inline">
        {parts.map((p, i) => (
          <span key={i} className={`part-${p.kind}`}>
            {p.text}
          </span>
        ))}
      </span>
    );
  }
  return (
    <div className="parts">
      {parts.map((p, i) => {
        const body = (
          <>
            <span className="part-text">{p.text}</span>
            <span className="part-gloss">{p.gloss}</span>
          </>
        );
        return p.rootId ? (
          <a key={i} className={`part part-${p.kind}`} href={href({ name: "root", id: p.rootId })}>
            {body}
          </a>
        ) : (
          <span key={i} className={`part part-${p.kind}`}>
            {body}
          </span>
        );
      })}
    </div>
  );
}

const STATUS_LABEL: Record<WordStatus, string> = {
  known: "Known",
  learning: "Learning",
  "not-yet": "Not yet",
};

export function Status({ status }: { status: WordStatus }) {
  return <span className={`status status-${status}`}>{STATUS_LABEL[status]}</span>;
}

export const ROOT_STATE_LABEL: Record<RootState, string> = {
  complete: "Complete",
  most: "Most",
  started: "Started",
  "not-yet": "Not yet",
};

export function Credit({ from }: { from: Source }) {
  const info = SOURCES[from.source];
  return (
    <span className="credit">
      Source: {from.url ? <a href={from.url}>{info.name}</a> : info.name}
      {info.licence !== "Yours" && <>, {info.licence}</>}
      {from.citation && <> · {from.citation}</>}
    </span>
  );
}

export function Progress({ value, max }: { value: number; max: number }) {
  return (
    <div className="bar" role="progressbar" aria-valuenow={value} aria-valuemax={max}>
      <div style={{ width: `${max ? Math.min(100, (value / max) * 100) : 0}%` }} />
    </div>
  );
}
