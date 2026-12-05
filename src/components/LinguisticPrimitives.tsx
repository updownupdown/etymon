import React from 'react';
import { GitBranch } from 'lucide-react';
import type { LineageStep, RootEntry } from '../types/lexicon';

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
        style={{ color: 'var(--accent)', flexShrink: 0, alignSelf: 'center' }}
      />
      <span
        className="word-specimen"
        style={{
          fontSize: formSize,
          fontWeight: 600,
          fontStyle: 'italic',
          color: onClick ? 'var(--accent)' : 'var(--ink-primary)',
          textDecoration: onClick ? 'underline' : 'none',
          textDecorationStyle: 'dotted',
          textUnderlineOffset: '3px',
        }}
      >
        {form}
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

  return (
    <ol className="lineage-list">
      {steps.map((step, i) => {
        const isFirst = i === 0;
        const linkedRoot = onSelectRoot
          ? roots.find(
              (r) => r.lang === step.lang && r.form.toLowerCase() === step.form.toLowerCase()
            )
          : undefined;
        return (
          <li key={`${step.lang}-${step.form}-${i}`} className={`lineage-item ${isFirst ? 'root-step' : ''}`}>
            <span className="lineage-dot">{i + 1}</span>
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
