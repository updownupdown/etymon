import React, { useEffect, useMemo, useState } from 'react';
import type { WordDossier } from '../types/lexicon';
import { loadWordDossier, type LexiconCore } from '../lib/lexiconStore';
import { analyzeWordMorphemes, extractEnglishBaseWord, type MorphemeKind } from '../lib/morphemes';

const baseDossierCache = new Map<string, WordDossier | null>();

function useResolvedBaseDossier(dossier: WordDossier, core?: LexiconCore): WordDossier | null {
  const baseWord = useMemo(() => extractEnglishBaseWord(dossier), [dossier]);
  const [baseDossier, setBaseDossier] = useState<WordDossier | null>(() => {
    if (!baseWord) return null;
    return baseDossierCache.has(baseWord) ? baseDossierCache.get(baseWord) ?? null : null;
  });

  useEffect(() => {
    if (!baseWord || !core || !core.indexMap.has(baseWord)) {
      setBaseDossier(null);
      return;
    }
    if (baseDossierCache.has(baseWord)) {
      setBaseDossier(baseDossierCache.get(baseWord) ?? null);
      return;
    }
    let cancelled = false;
    loadWordDossier(core, baseWord)
      .then((res) => {
        baseDossierCache.set(baseWord, res);
        if (!cancelled) setBaseDossier(res);
      })
      .catch(() => {
        if (!cancelled) setBaseDossier(null);
      });
    return () => {
      cancelled = true;
    };
  }, [baseWord, core]);

  return baseDossier;
}

const KIND_STYLE: Record<MorphemeKind, { label: string; bg: string; color: string }> = {
  prefix: { label: 'PREFIX', bg: 'var(--morph-prefix-bg)', color: 'var(--morph-prefix-ink)' },
  root: { label: 'ROOT', bg: 'var(--morph-root-bg)', color: 'var(--morph-root-ink)' },
  suffix: { label: 'SUFFIX', bg: 'var(--morph-suffix-bg)', color: 'var(--morph-suffix-ink)' },
  connector: { label: 'LINK', bg: 'var(--bg-subtle)', color: 'var(--ink-muted)' },
};

interface ColoredWordProps {
  dossier: WordDossier;
  core?: LexiconCore;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Renders the main word large and united (no gaps/dashes), with each morpheme
 * subtly color-coded by prefix / root / suffix for effortless structural recognition.
 */
export const ColoredWord: React.FC<ColoredWordProps> = ({ dossier, core, className = 'display-word', style }) => {
  const baseDossier = useResolvedBaseDossier(dossier, core);
  const parts = useMemo(() => analyzeWordMorphemes(dossier, baseDossier), [dossier, baseDossier]);

  if (!parts || parts.length < 2) {
    return (
      <span className={className} style={style}>
        {dossier.word}
      </span>
    );
  }

  return (
    <span className={className} style={style}>
      {parts.map((part, idx) => (
        <span
          key={`${part.text}-${idx}`}
          style={{ color: KIND_STYLE[part.kind].color }}
          title={`${KIND_STYLE[part.kind].label}: ${part.meaning || ''}`}
        >
          {part.text}
        </span>
      ))}
    </span>
  );
};

interface WordAnatomyProps {
  dossier: WordDossier;
  core?: LexiconCore;
  compact?: boolean;
}

/**
 * Borderless, pale-tinted morpheme breakdown cards (PREFIX / ROOT / SUFFIX label on top,
 * Newsreader morpheme in the middle, concise gloss below) — clean & airy with zero box borders.
 */
export const WordAnatomy: React.FC<WordAnatomyProps> = ({ dossier, core, compact = false }) => {
  const baseDossier = useResolvedBaseDossier(dossier, core);
  const parts = useMemo(() => analyzeWordMorphemes(dossier, baseDossier), [dossier, baseDossier]);

  if (!parts || parts.length < 2) return null;

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: compact ? '0.55rem' : '0.65rem' }}>
      {parts.map((part, idx) => {
        const meta = KIND_STYLE[part.kind];
        return (
          <div
            key={`${part.text}-${idx}`}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-start',
              gap: '0.18rem',
              padding: compact ? '0.65rem 0.9rem' : '0.75rem 1.05rem',
              borderRadius: 'var(--radius-md)',
              background: meta.bg,
              minWidth: compact ? '88px' : '104px',
            }}
          >
            <span
              style={{
                fontSize: '0.72rem',
                fontWeight: 700,
                letterSpacing: '0.08em',
                color: meta.color,
                opacity: 0.9,
              }}
            >
              {meta.label}
            </span>
            <span
              className="word-specimen"
              style={{
                fontSize: compact ? '1.35rem' : '1.55rem',
                fontWeight: 600,
                color: meta.color,
                lineHeight: 1.15,
              }}
            >
              {part.text}
            </span>
            {part.meaning && (
              <span
                style={{
                  fontSize: '0.82rem',
                  color: 'var(--ink-secondary)',
                  lineHeight: 1.3,
                  maxWidth: '210px',
                }}
              >
                {part.meaning}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
};

interface HighlightedQuoteProps {
  text: string;
  author?: string;
  targetWord: string;
}

/**
 * Renders a literary or example quote in Newsreader italic, highlighting every occurrence
 * of the target word (and common inflections) cleanly inline.
 */
export const HighlightedQuote: React.FC<HighlightedQuoteProps> = ({ text, author, targetWord }) => {
  const escaped = targetWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Match exact word or simple English inflections (stem + s/es/ed/ing/ly/er/est)
  const stem = escaped.length >= 5 ? escaped.replace(/[ey]$/, '') : escaped;
  const regex = new RegExp(`(\\b(?:${escaped}|${stem}(?:e?s|e?d|ing|ly|er|est|y|ies|ied))\\b)`, 'gi');
  const segments = text.split(regex);

  return (
    <figure style={{ margin: 0 }}>
      <blockquote
        className="word-specimen"
        style={{
          margin: 0,
          paddingLeft: '0.95rem',
          borderLeft: '2.5px solid var(--border-strong)',
          fontStyle: 'italic',
          fontSize: '1.05rem',
          lineHeight: 1.6,
          color: 'var(--ink-secondary)',
        }}
      >
        “
        {segments.map((seg, i) =>
          i % 2 === 1 ? (
            <mark key={i} className="quote-highlight">
              {seg}
            </mark>
          ) : (
            <React.Fragment key={i}>{seg}</React.Fragment>
          )
        )}
        ”
      </blockquote>
      {author && (
        <figcaption style={{ marginTop: '0.32rem', paddingLeft: '1.05rem', fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
          — {author}
        </figcaption>
      )}
    </figure>
  );
};
