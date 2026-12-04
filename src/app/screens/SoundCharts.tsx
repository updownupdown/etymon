import { X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { WordEntry } from "../../core/model";
import { SOUNDS, type Manner, type Place, type Sound } from "../../core/pronounce";

/**
 * The two classic IPA pictures for English: the vowel trapezoid (where the
 * tongue sits) and the consonant grid (where and how the sound is made).
 * Every symbol is a button that opens the sound's details.
 */

type Pick = (symbol: string) => void;

// --- vowel trapezoid ------------------------------------------------------

const VW = 360;
const VH = 270;
const PAD = { l: 58, r: 24, t: 40, b: 40 };

/** Chart position (front 0-1, open 0-1) to SVG point; the front edge slants like the IPA chart. */
function pt(front: number, open: number, box = { w: VW, h: VH, pad: PAD }): [number, number] {
  const w = box.w - box.pad.l - box.pad.r;
  const h = box.h - box.pad.t - box.pad.b;
  const slant = 0.42 * open; // the open row starts further back
  return [box.pad.l + (slant + front * (1 - slant)) * w, box.pad.t + open * h];
}

function Frame({ box }: { box?: { w: number; h: number; pad: typeof PAD } }) {
  const corners = [pt(0, 0, box), pt(1, 0, box), pt(1, 1, box), pt(0, 1, box)];
  return <polygon className="vc-frame" points={corners.map((c) => c.join(",")).join(" ")} />;
}

export function VowelChart({
  mode,
  focus,
  onPick,
}: {
  mode: "vowels" | "diphthongs";
  focus: Set<string>;
  onPick: Pick;
}) {
  if (mode === "diphthongs") return <DiphthongGrid focus={focus} onPick={onPick} />;
  const vowels = SOUNDS.filter((s) => s.front !== undefined);
  const [cx0, cy0] = pt(0, 0);
  const [, cy1] = pt(0, 1);
  return (
    <svg className="vowel-chart" viewBox={`0 0 ${VW} ${VH}`} role="group" aria-label="Vowel chart">
      <Frame />
      {[1 / 3, 2 / 3].map((r) => (
        <line
          key={r}
          className="vc-grid"
          x1={pt(0, r)[0]}
          y1={pt(0, r)[1]}
          x2={pt(1, r)[0]}
          y2={pt(1, r)[1]}
        />
      ))}
      <line
        className="vc-grid"
        x1={pt(0.5, 0)[0]}
        y1={pt(0.5, 0)[1]}
        x2={pt(0.5, 1)[0]}
        y2={pt(0.5, 1)[1]}
      />
      <text className="vc-axis" x={cx0} y={14}>
        Front
      </text>
      <text className="vc-axis" x={pt(0.5, 0)[0]} y={14} textAnchor="middle">
        Central
      </text>
      <text className="vc-axis" x={pt(1, 0)[0]} y={14} textAnchor="end">
        Back
      </text>
      <text className="vc-axis" x={4} y={cy0 + 4}>
        Close
      </text>
      <text className="vc-axis" x={4} y={cy1 + 4}>
        Open
      </text>
      <text className="vc-axis" x={VW - 4} y={VH - 8} textAnchor="end">
        Close: tongue high · Open: jaw low
      </text>
      {vowels.map((s) => {
        const [x, y] = pt(s.front!, s.open!);
        return (
          <SymbolDot
            key={s.symbol}
            sound={s}
            x={x}
            y={y}
            focus={focus.has(s.symbol)}
            onPick={onPick}
          />
        );
      })}
    </svg>
  );
}

const MINI = { w: 120, h: 92, pad: { l: 14, r: 12, t: 14, b: 12 } };

/** One small chart per diphthong, the arrow showing the tongue's glide. */
function DiphthongGrid({ focus, onPick }: { focus: Set<string>; onPick: Pick }) {
  return (
    <div className="diph-grid">
      {SOUNDS.filter((s) => s.glide).map((s) => {
        const [[f1, o1], [f2, o2]] = s.glide!;
        const [x1, y1] = pt(f1, o1, MINI);
        const [x2, y2] = pt(f2, o2, MINI);
        // stop the arrow short of its end so the head sits on the point
        const len = Math.hypot(x2 - x1, y2 - y1) || 1;
        const ex = x2 - ((x2 - x1) / len) * 4;
        const ey = y2 - ((y2 - y1) / len) * 4;
        return (
          <button
            key={s.symbol}
            className={`diph${focus.has(s.symbol) ? " focus" : ""}`}
            onClick={() => onPick(s.symbol)}
            aria-label={`${s.symbol}: ${s.says}`}
          >
            <svg viewBox={`0 0 ${MINI.w} ${MINI.h}`} aria-hidden>
              <defs>
                <marker
                  id={`arrow-${s.symbol}`}
                  viewBox="0 0 10 10"
                  refX="6"
                  refY="5"
                  markerWidth="5"
                  markerHeight="5"
                  orient="auto"
                >
                  <path d="M0 0 L10 5 L0 10 z" fill="currentColor" />
                </marker>
              </defs>
              <Frame box={MINI} />
              <circle cx={x1} cy={y1} r={4} fill="currentColor" />
              <line
                x1={x1}
                y1={y1}
                x2={ex}
                y2={ey}
                stroke="currentColor"
                strokeWidth={2.5}
                markerEnd={`url(#arrow-${s.symbol})`}
              />
            </svg>
            <span className="diph-sym">{s.symbol}</span>
            <span className="diph-says">{s.says}</span>
          </button>
        );
      })}
    </div>
  );
}

function SymbolDot({
  sound,
  x,
  y,
  focus,
  onPick,
}: {
  sound: Sound;
  x: number;
  y: number;
  focus: boolean;
  onPick: Pick;
}) {
  return (
    <g
      className={`vc-dot${focus ? " focus" : ""}${sound.rounded ? " rounded" : ""}`}
      role="button"
      tabIndex={0}
      aria-label={`${sound.symbol}: ${sound.says}`}
      onClick={() => onPick(sound.symbol)}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onPick(sound.symbol)}
    >
      <circle cx={x} cy={y} r={15} />
      <text x={x} y={y + 6} textAnchor="middle">
        {sound.symbol}
      </text>
    </g>
  );
}

// --- consonant grid -------------------------------------------------------

const PLACES: { id: Place; label: string; where: string }[] = [
  { id: "bilabial", label: "Lips", where: "both lips" },
  { id: "labiodental", label: "Lip-teeth", where: "lower lip on upper teeth" },
  { id: "dental", label: "Teeth", where: "tongue tip at the teeth" },
  { id: "alveolar", label: "Ridge", where: "tongue on the ridge behind the teeth" },
  { id: "postalveolar", label: "Behind ridge", where: "tongue just behind the ridge" },
  { id: "palatal", label: "Palate", where: "tongue at the hard palate" },
  { id: "velar", label: "Soft palate", where: "back of the tongue at the soft palate" },
  { id: "glottal", label: "Throat", where: "the vocal folds" },
];

const MANNERS: { id: Manner; label: string; short: string; how: string }[] = [
  { id: "plosive", label: "Stop", short: "Stop", how: "air blocked, then released" },
  { id: "nasal", label: "Nasal", short: "Nasal", how: "air through the nose" },
  { id: "fricative", label: "Fricative", short: "Hiss", how: "air hisses through a narrow gap" },
  {
    id: "affricate",
    label: "Affricate",
    short: "Stop + hiss",
    how: "a stop that releases into a hiss",
  },
  {
    id: "approximant",
    label: "Approximant",
    short: "Glide",
    how: "parts come close but air flows freely",
  },
];

export const placeInfo = (p?: Place) => PLACES.find((x) => x.id === p);
export const mannerInfo = (m?: Manner) => MANNERS.find((x) => x.id === m);

export function ConsonantChart({ focus, onPick }: { focus: Set<string>; onPick: Pick }) {
  const consonants = SOUNDS.filter((s) => s.manner);
  // Places run down the side (lips at the top, throat at the bottom) so the
  // chart fits a phone without sideways scrolling.
  const places = PLACES.filter((p) => consonants.some((s) => s.place === p.id));
  return (
    <table className="cons-chart">
      <thead>
        <tr>
          <th scope="col">
            <span className="sr-only">Where</span>
          </th>
          {MANNERS.map((m) => (
            <th key={m.id} scope="col" title={m.how}>
              {m.short}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {places.map((p) => (
          <tr key={p.id}>
            <th scope="row" title={p.where}>
              {p.label}
            </th>
            {MANNERS.map((m) => {
              const here = consonants
                .filter((s) => s.manner === m.id && s.place === p.id)
                .sort((a, b) => Number(a.voiced) - Number(b.voiced));
              return (
                <td key={m.id}>
                  <div className="cons-cell">
                    {here.map((s) => (
                      <button
                        key={s.symbol}
                        className={`cons-sym${s.voiced ? " voiced" : ""}${focus.has(s.symbol) ? " focus" : ""}`}
                        onClick={() => onPick(s.symbol)}
                        aria-label={`${s.symbol}: ${s.says}`}
                      >
                        {s.symbol}
                      </button>
                    ))}
                  </div>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// --- overlay --------------------------------------------------------------

export function describe(s: Sound): string {
  if (s.manner) {
    const where = placeInfo(s.place)?.where;
    const how = mannerInfo(s.manner)?.how;
    return `${s.voiced ? "Voiced" : "Voiceless"}${s.lateral ? ", air around the sides of the tongue" : ""}: ${where}; ${how}.`;
  }
  if (s.glide) return "A glide from one vowel position to another, in one syllable.";
  if (s.front !== undefined) {
    const height =
      s.open! < 0.25 ? "high" : s.open! < 0.55 ? "mid-high" : s.open! < 0.8 ? "mid-low" : "low";
    const where = s.front < 0.3 ? "front" : s.front < 0.7 ? "middle" : "back";
    return `Tongue ${height} at the ${where} of the mouth, lips ${s.rounded ? "rounded" : "spread or relaxed"}.`;
  }
  return "";
}

export function SoundSheet({
  sound,
  examples,
  renderExample,
  onClose,
}: {
  sound: Sound;
  examples: { word: WordEntry; ipa: string }[];
  renderExample: (e: { word: WordEntry; ipa: string }) => ReactNode;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    document.body.classList.add("sheet-open");
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.classList.remove("sheet-open");
    };
  }, [onClose]);
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={`Sound ${sound.symbol}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-grip" aria-hidden />
        <div className="sheet-head">
          <span className="sheet-symbol">{sound.symbol}</span>
          <div className="sheet-title">
            <strong>{sound.says}</strong>
            <span className="muted small">{sound.kind}</span>
          </div>
          <button ref={closeRef} className="icon-button" aria-label="Close" onClick={onClose}>
            <X size={22} />
          </button>
        </div>
        <p>{describe(sound)}</p>
        {sound.alt?.length ? (
          <p className="muted small">
            Also written {sound.alt.map((a) => `/${a}/`).join(", ")} in some dictionaries.
          </p>
        ) : null}
        {examples.length > 0 ? (
          <div className="sheet-examples">
            <h2>In words</h2>
            {examples.map((e) => (
              <div key={e.word.id} className="sound-example">
                {renderExample(e)}
              </div>
            ))}
          </div>
        ) : (
          <p className="muted small">No dictionary word with this sound yet.</p>
        )}
      </div>
    </div>
  );
}

export function useSoundSheet() {
  const [open, setOpen] = useState<string>();
  return { open, setOpen, close: () => setOpen(undefined) };
}
