import React, { useMemo, useState } from 'react';
import type { WordDossier } from '../types/lexicon';
import { analyzeWordMorphemes, type MorphemeKind, type MorphemePart } from '../lib/morphemes';

interface WordAnatomyProps {
  dossier: WordDossier;
  compact?: boolean;
}

const KIND_META: Record<
  MorphemeKind,
  { label: string; bg: string; color: string; border: string }
> = {
  prefix: {
    label: 'Prefix',
    bg: 'var(--morph-prefix-bg)',
    color: 'var(--morph-prefix-ink)',
    border: 'var(--morph-prefix-border)',
  },
  root: {
    label: 'Root',
    bg: 'var(--morph-root-bg)',
    color: 'var(--morph-root-ink)',
    border: 'var(--morph-root-border)',
  },
  suffix: {
    label: 'Suffix',
    bg: 'var(--morph-suffix-bg)',
    color: 'var(--morph-suffix-ink)',
    border: 'var(--morph-suffix-border)',
  },
  connector: {
    label: 'Link',
    bg: 'var(--bg-subtle)',
    color: 'var(--ink-muted)',
    border: 'var(--border-subtle)',
  },
};

export const WordAnatomy: React.FC<WordAnatomyProps> = ({ dossier, compact = false }) => {
  const parts = useMemo(() => analyzeWordMorphemes(dossier), [dossier]);
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  if (!parts || parts.length < 2) return null;

  const activePart: MorphemePart | null = activeIdx !== null ? parts[activeIdx] || null : null;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: compact ? '0.55rem' : '0.7rem',
        padding: compact ? '0.85rem 1rem' : '1rem 1.15rem',
        borderRadius: 'var(--radius-md)',
        background: 'var(--bg-subtle)',
        border: '1px solid var(--border-subtle)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
        <span className="eyebrow">Word Breakdown</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
          {(['prefix', 'root', 'suffix'] as const)
            .filter((k) => parts.some((p) => p.kind === k))
            .map((k) => (
              <span key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.32rem' }}>
                <span
                  style={{
                    width: 9,
                    height: 9,
                    borderRadius: 3,
                    background: KIND_META[k].color,
                  }}
                />
                {KIND_META[k].label}
              </span>
            ))}
        </div>
      </div>

      {/* Color-coded segmented word tiles */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'stretch', gap: '0.45rem' }}>
        {parts.map((part, idx) => {
          const meta = KIND_META[part.kind];
          const isSelected = activeIdx === idx;
          const displayText =
            part.kind === 'prefix'
              ? `${part.text}-`
              : part.kind === 'suffix'
                ? `-${part.text}`
                : part.text;

          return (
            <button
              key={`${part.text}-${idx}`}
              onClick={() => setActiveIdx((cur) => (cur === idx ? null : idx))}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                gap: '0.15rem',
                padding: compact ? '0.45rem 0.78rem' : '0.55rem 0.9rem',
                borderRadius: 'var(--radius-sm)',
                background: meta.bg,
                border: `1.5px solid ${isSelected ? meta.color : meta.border}`,
                textAlign: 'left',
                transition: 'transform 140ms var(--ease-spring), border-color 140ms ease',
              }}
              title={`${meta.label}: ${part.meaning || ''}`}
            >
              <span
                className="serif"
                style={{
                  fontSize: compact ? '1.15rem' : '1.3rem',
                  fontWeight: 700,
                  color: meta.color,
                  lineHeight: 1.15,
                }}
              >
                {displayText}
              </span>
              {part.meaning && (
                <span
                  style={{
                    fontSize: '0.78rem',
                    color: 'var(--ink-secondary)',
                    lineHeight: 1.25,
                    maxWidth: '210px',
                  }}
                >
                  {part.meaning}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {activePart && (
        <div
          className="view-enter"
          style={{
            fontSize: '0.86rem',
            color: 'var(--ink-secondary)',
            paddingTop: '0.45rem',
            borderTop: '1px solid var(--border-subtle)',
          }}
        >
          <strong style={{ color: KIND_META[activePart.kind].color }}>
            {KIND_META[activePart.kind].label} “{activePart.text}”
          </strong>
          {activePart.meaning ? `: ${activePart.meaning}` : ''}
        </div>
      )}
    </div>
  );
};
