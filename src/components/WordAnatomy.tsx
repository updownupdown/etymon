import React, { useMemo } from 'react';
import type { WordDossier, WordOrigin, WordPart } from '../types/lexicon';
import type { LexiconCore } from '../lib/lexiconStore';
import { partKind, splitWord, type PartKind } from '../lib/origin';
import { sanitizeHistoricalForm } from './LinguisticPrimitives';

const KIND_STYLE: Record<PartKind, { bg: string; color: string }> = {
  prefix: { bg: 'var(--morph-prefix-bg)', color: 'var(--morph-prefix-ink)' },
  root: { bg: 'var(--morph-root-bg)', color: 'var(--morph-root-ink)' },
  suffix: { bg: 'var(--morph-suffix-bg)', color: 'var(--morph-suffix-ink)' },
};

interface ColoredWordProps {
  dossier: WordDossier;
  className?: string;
  style?: React.CSSProperties;
}

/** The headword, tinted by its parts when the word's own note names them and they spell the word out. */
export const ColoredWord: React.FC<ColoredWordProps> = ({ dossier, className = 'display-word', style }) => {
  const parts = useMemo(() => splitWord(dossier), [dossier]);
  return (
    <span className={className} style={style}>
      {parts
        ? parts.map((part, i) => (
            <span key={i} style={{ color: KIND_STYLE[part.kind].color }}>
              {part.text}
            </span>
          ))
        : dossier.word}
    </span>
  );
};

interface WordAnatomyProps {
  origin: WordOrigin;
  core?: LexiconCore;
  /** Only today's parts, without the caption. */
  compact?: boolean;
  onSelectWord?: (wordId: string) => void;
}

/** The parts a word was built from, exactly as its origin note gives them. Shows nothing when the note has none. */
export const WordAnatomy: React.FC<WordAnatomyProps> = ({ origin, core, compact = false, onSelectWord }) => {
  const { parts, today } = origin;
  if (!parts) return null;
  const items: WordPart[] = compact ? today ?? (parts.of ? [] : parts.items) : parts.items;
  if (items.length < 2) return null;

  const caption = parts.of ? (
    <>
      <em className="word-specimen">{sanitizeHistoricalForm(parts.of)}</em> {parts.uncertain ? 'may have been' : 'was'} built from
    </>
  ) : parts.kind === 'blend' ? (
    parts.uncertain ? 'Possibly a blend of' : 'A blend of'
  ) : parts.kind === 'surface' ? (
    'Its parts today'
  ) : parts.uncertain ? (
    'Possibly built from'
  ) : (
    'Built from'
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', minWidth: 0 }}>
      {!compact && <div className="origin-sub">{caption}</div>}
      <div className="part-row">
        {items.map((part, i) => {
          const look = KIND_STYLE[partKind(part.form)];
          const form = sanitizeHistoricalForm(part.form) || part.translit || part.form;
          const page = part.lang ? '' : part.form.toLowerCase();
          const canOpen = Boolean(onSelectWord && page && core?.indexMap.has(page));
          return (
            <React.Fragment key={`${part.form}-${i}`}>
              {i > 0 && (
                <span className="part-plus" aria-hidden="true">
                  +
                </span>
              )}
              <div className="part" style={{ background: look.bg }}>
                {canOpen ? (
                  <button
                    type="button"
                    className="word-specimen part-form origin-form-link"
                    style={{ color: look.color, padding: 0 }}
                    onClick={() => onSelectWord!(page)}
                  >
                    {form}
                  </button>
                ) : (
                  <span className="word-specimen part-form" style={{ color: look.color, fontStyle: part.lang ? 'italic' : 'normal' }}>
                    {form}
                    {part.translit && part.translit !== form && <span className="origin-translit"> {part.translit}</span>}
                  </span>
                )}
                {part.meaning && <span className="part-gloss">{part.meaning}</span>}
                {part.lang && !compact && <span className="origin-sub" style={{ fontSize: '0.74rem' }}>{part.lang}</span>}
              </div>
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};

interface HighlightedQuoteProps {
  text: string;
  author?: string;
  targetWord: string;
}

function normalizeArchaicQuoteText(raw: string): string {
  return raw
    .replace(/ſ/g, 's')
    .replace(/\bvv(?=[aeiouhy])|(?<=[aeiou])vv\b|(?<=[a-z])vv(?=[a-z])/gi, (m) =>
      m[0] === m[0].toUpperCase() ? 'W' : 'w'
    );
}

/**
 * Renders a literary or example quote in Newsreader italic, highlighting every occurrence
 * of the target word (and common inflections) cleanly inline.
 */
export const HighlightedQuote: React.FC<HighlightedQuoteProps> = ({ text, author, targetWord }) => {
  const cleanText = normalizeArchaicQuoteText(text);
  const escaped = targetWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Match exact word or simple English inflections (stem + s/es/ed/ing/ly/er/est)
  const stem = escaped.length >= 5 ? escaped.replace(/[ey]$/, '') : escaped;
  const regex = new RegExp(`(\\b(?:${escaped}|${stem}(?:e?s|e?d|ing|ly|er|est|y|ies|ied))\\b)`, 'gi');
  const segments = cleanText.split(regex);

  return (
    <figure style={{ margin: 0, display: 'block' }}>
      <blockquote
        className="word-specimen"
        style={{
          display: 'block',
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
