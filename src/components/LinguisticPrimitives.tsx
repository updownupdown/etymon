import React from 'react';
import { GitBranch } from 'lucide-react';
import type { LineageStep, RootEntry } from '../types/lexicon';

/** Defense-in-depth cleanup for any legacy glued Wiktionary tree suffixes like "*per-der" or "καρώ (karṓ)der". */
export function sanitizeHistoricalForm(form: string): string {
  return form
    .replace(/<[^>]*>?/g, '')
    .replace(/(?<=[\-\)])(?:back-form|slbor|ubor|lbor|influ|calq|bor|inh|der|nom|aff|cmp|vr)\.?$/i, '')
    .replace(/,(?=\S)/g, ', ')
    .trim();
}

interface RootTokenProps {
  form: string;
  langName?: string;
  meaning?: string;
  onClick?: () => void;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Unified visual representation of an ancient root/etymon across all views:
 * subtle branch icon + Newsreader root form + optional meaning + smaller language tag.
 */
export const RootToken: React.FC<RootTokenProps> = ({
  form,
  langName,
  meaning,
  onClick,
  size = 'md',
}) => {
  const cleanForm = sanitizeHistoricalForm(form);
  const formSize = size === 'lg' ? '1.45rem' : size === 'sm' ? '1.08rem' : '1.22rem';
  const content = (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'baseline',
        gap: '0.42rem',
        flexWrap: 'wrap',
        lineHeight: 1.35,
      }}
    >
      <GitBranch
        size={size === 'lg' ? 15 : 13}
        style={{ color: 'var(--root-accent)', flexShrink: 0, alignSelf: 'center' }}
      />
      <span
        className="word-specimen"
        style={{
          fontSize: formSize,
          fontWeight: 600,
          fontStyle: 'italic',
          color: onClick ? 'var(--root-accent)' : 'var(--ink-primary)',
          textDecoration: onClick ? 'underline' : 'none',
          textDecorationStyle: 'dotted',
          textUnderlineOffset: '3px',
        }}
      >
        {cleanForm}
      </span>
      {meaning && (
        <span style={{ fontSize: '0.92rem', color: 'var(--ink-secondary)' }}>
          “{meaning}”
        </span>
      )}
      {langName && (
        <span style={{ fontSize: '0.76rem', fontWeight: 500, color: 'var(--ink-muted)' }}>
          {langName}
        </span>
      )}
    </span>
  );

  if (onClick) {
    return (
      <button onClick={onClick} style={{ textAlign: 'left', padding: 0 }}>
        {content}
      </button>
    );
  }
  return content;
};

function isCompoundLineage(steps: LineageStep[]): boolean {
  const pieCount = steps.filter((s) => s.lang === 'ine-pro').length;
  if (pieCount >= 2) return true;
  // Detect repeated identical era languages with unrelated stems (parallel compound constituents)
  const seenLangs = new Set<string>();
  for (const s of steps) {
    if (s.lang === 'enm' || s.lang === 'la' || s.lang === 'grc' || s.lang === 'de') {
      if (seenLangs.has(s.lang)) return true;
      seenLangs.add(s.lang);
    }
  }
  return false;
}

interface OriginLineageProps {
  lineage: LineageStep[];
  currentWord?: string;
  roots?: RootEntry[];
  onSelectRoot?: (rootId: string) => void;
  maxSteps?: number;
  showModernEnd?: boolean;
}

/**
 * Unified vertical etymology lineage stack used consistently on Word Dossier & Practice cards.
 * Uses numbered sequential steps ONLY for single linear descents; switches to branch bullets
 * for compound/multi-root words so parallel roots are never misrepresented as evolving into each other.
 */
export const OriginLineage: React.FC<OriginLineageProps> = ({
  lineage,
  currentWord,
  roots = [],
  onSelectRoot,
  maxSteps,
  showModernEnd = true,
}) => {
  const steps = maxSteps
    ? lineage
        .filter((st, idx, arr) => arr.findIndex((x) => x.langName === st.langName) === idx)
        .slice(0, maxSteps)
    : lineage;

  if (!steps.length) return null;

  const compound = isCompoundLineage(steps);

  return (
    <ol className="lineage-list">
      {steps.map((step, i) => {
        const isRootStep = step.lang.endsWith('-pro') || i === 0;
        const linkedRoot = onSelectRoot
          ? roots.find(
              (r) =>
                r.lang === step.lang &&
                sanitizeHistoricalForm(r.form).toLowerCase() === sanitizeHistoricalForm(step.form).toLowerCase()
            )
          : undefined;
        return (
          <li key={`${step.lang}-${step.form}-${i}`} className={`lineage-item ${isRootStep ? 'root-step' : ''}`}>
            <span className="lineage-dot">{compound ? '•' : i + 1}</span>
            <RootToken
              form={step.form}
              langName={step.langName}
              meaning={step.meaning}
              onClick={linkedRoot && onSelectRoot ? () => onSelectRoot(linkedRoot.id) : undefined}
              size="md"
            />
          </li>
        );
      })}
      {showModernEnd && currentWord && (
        <li className="lineage-item current-step">
          <span className="lineage-dot">★</span>
          <div style={{ display: 'inline-flex', alignItems: 'baseline', gap: '0.45rem' }}>
            <span className="word-specimen" style={{ fontWeight: 700, fontSize: '1.2rem' }}>
              {currentWord}
            </span>
            <span style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--accent-teal)' }}>
              Modern English
            </span>
          </div>
        </li>
      )}
    </ol>
  );
};
