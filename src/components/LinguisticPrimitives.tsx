import React from 'react';
import { GitBranch } from 'lucide-react';
import type { LineageStep, RootEntry } from '../types/lexicon';
import { getOriginVisualStyle } from './OriginBadge';

const GREEK_LENGTH_MAP: Record<string, string> = {
  '\u1fb0': 'α', '\u1fb1': 'α', '\u1fb8': 'Α', '\u1fb9': 'Α',
  '\u1fd0': 'ι', '\u1fd1': 'ι', '\u1fd8': 'Ι', '\u1fd9': 'Ι',
  '\u1fe0': 'υ', '\u1fe1': 'υ', '\u1fe8': 'Υ', '\u1fe9': 'Υ',
};

/** Defense-in-depth cleanup for legacy glued Wiktionary tags, missing comma spaces, detached Greek vrachy/breve diacritics, and tofu-prone ancient scripts. */
export function sanitizeHistoricalForm(form: string): string {
  return form
    .replace(/<[^>]*>?/g, '')
    .replace(/(?<=[\-\)])(?:back-form|slbor|ubor|lbor|influ|calq|bor|inh|der|nom|aff|cmp|vr)\.?$/i, '')
    .replace(/,(?=\S)/g, ', ')
    .replace(/[\u1fb0\u1fb1\u1fb8\u1fb9\u1fd0\u1fd1\u1fd8\u1fd9\u1fe0\u1fe1\u1fe8\u1fe9]/g, (ch) => GREEK_LENGTH_MAP[ch] || ch)
    .normalize('NFD')
    .replace(/\u0306/g, '')
    .replace(/([\u0370-\u03ff\u1f00-\u1fff])\u0304/g, '$1')
    .replace(/[\u{12000}-\u{1467F}\u{10800}-\u{109FF}]/gu, '')
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim();
}

interface RootTokenProps {
  form: string;
  lang?: string;
  langName?: string;
  meaning?: string;
  onClick?: () => void;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Unified visual representation of an ancient root/etymon across all views:
 * subtle branch icon + Newsreader root form + optional meaning + smaller language tag,
 * colored cleanly by the root's true origin family.
 */
export const RootToken: React.FC<RootTokenProps> = ({
  form,
  lang = '',
  langName,
  meaning,
  onClick,
  size = 'md',
}) => {
  const cleanForm = sanitizeHistoricalForm(form);
  const formSize = size === 'lg' ? '1.45rem' : size === 'sm' ? '1.08rem' : '1.22rem';
  const originColor = getOriginVisualStyle(lang, langName || '').color;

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
        style={{ color: originColor, flexShrink: 0, alignSelf: 'center' }}
      />
      <span
        className="word-specimen"
        style={{
          fontSize: formSize,
          fontWeight: 500,
          fontStyle: 'italic',
          color: originColor,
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
            {step.uncertain && <span className="origin-maybe" style={{ marginRight: '0.4rem' }}>possibly</span>}
            <RootToken
              form={step.form}
              lang={step.lang}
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
            <span style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--accent)' }}>
              Modern English
            </span>
          </div>
        </li>
      )}
    </ol>
  );
};
