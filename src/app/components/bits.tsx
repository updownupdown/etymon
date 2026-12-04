import { ArrowUpRight, Check, Circle, Info, Sprout, Star } from "lucide-react";
import type { ReactNode } from "react";
import type { Tier, WordEntry, WordPart } from "../../core/model";
import type { RootState, WordStatus } from "../../core/progress";
import { SOURCES, type Source } from "../../core/sources";
import { useData } from "../data";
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

export function FavouriteButton({ kind, id }: { kind: "word" | "root"; id: string }) {
  const { isFavourite, toggleFavourite } = useData();
  const on = isFavourite(kind, id);
  return (
    <button
      className={`icon-button star${on ? " on" : ""}`}
      aria-pressed={on}
      aria-label={on ? "Remove from favourites" : "Add to favourites"}
      title={on ? "Favourite" : "Add to favourites"}
      onClick={() => void toggleFavourite(kind, id)}
    >
      <Star size={22} strokeWidth={1.75} fill={on ? "currentColor" : "none"} aria-hidden />
    </button>
  );
}

const TIER_NOTE: Record<Exclude<Tier, "core">, string> = {
  extra: "Extra word: doesn't count toward completing its root.",
  hidden: "The root is hard to see in this word, so it's kept out of practice.",
};

const REASON_NOTE: Record<string, string> = {
  rare: "It's less common than the root's main words.",
  "derived form": "It's a plain derivative of another word in the family (like -ly or -ness).",
  "parts incomplete": "Its word parts aren't fully worked out yet.",
  "definition unclear": "Its definition needs tidying.",
  opaque: "",
  flagged: "",
};

export function TierNote({ word }: { word: WordEntry }) {
  if (word.tier === "core") return null;
  const why = word.tierReason ? REASON_NOTE[word.tierReason] : "";
  return (
    <p className="tier-note">
      <Info size={15} aria-hidden /> {TIER_NOTE[word.tier]} {why}
    </p>
  );
}

/** "(transitive, obsolete) To disown." -> usage labels as small tags, then the text. */
export function Definition({ text }: { text?: string }) {
  if (!text) return null;
  const m = text.match(/^\(([^)]*)\)\s*/);
  const labels = m ? m[1]!.split(/,\s*/).filter(Boolean) : [];
  const rest = m ? text.slice(m[0].length) : text;
  return (
    <>
      {labels.map((l) => (
        <span key={l} className="usage-label">
          {l}
        </span>
      ))}
      {rest}
    </>
  );
}
