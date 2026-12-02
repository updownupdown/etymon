import { ArrowUpRight, Check, Circle, Sprout } from "lucide-react";
import type { ReactNode } from "react";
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
            <span className="part-kind">{p.kind}</span>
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

const STATUS: Record<WordStatus, { label: string; icon: ReactNode }> = {
  known: { label: "Known", icon: <Check size={13} strokeWidth={2.5} aria-hidden /> },
  learning: { label: "Learning", icon: <Sprout size={13} strokeWidth={2.25} aria-hidden /> },
  "not-yet": { label: "Not yet", icon: <Circle size={11} strokeWidth={2.25} aria-hidden /> },
};

export function Status({ status }: { status: WordStatus }) {
  const s = STATUS[status];
  return (
    <span className={`status status-${status}`}>
      {s.icon}
      {s.label}
    </span>
  );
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
      {from.url ? (
        <a href={from.url} target="_blank" rel="noreferrer">
          {info.name}
        </a>
      ) : (
        info.name
      )}
      {info.licence !== "Yours" && <> · {info.licence}</>}
      {from.citation && <> · {from.citation}</>}
    </span>
  );
}

export function ExternalLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <a className="external" href={to} target="_blank" rel="noreferrer">
      {children}
      <ArrowUpRight size={14} aria-hidden />
    </a>
  );
}

export function Progress({ value, max, label }: { value: number; max: number; label?: string }) {
  return (
    <div
      className="bar"
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
    >
      <div style={{ width: `${max ? Math.min(100, (value / max) * 100) : 0}%` }} />
    </div>
  );
}
