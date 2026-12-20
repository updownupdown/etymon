import React, { useEffect, useMemo, useState } from 'react';
import type { WordDossier } from '../types/lexicon';
import { loadWordDossier, type LexiconCore } from '../lib/lexiconStore';
import type { MorphemeKind, MorphemePart } from '../lib/morphemes';

type MorphemesMod = typeof import('../lib/morphemes');
let morphemesModCache: MorphemesMod | null = null;
let morphemesModPromise: Promise<MorphemesMod> | null = null;

function ensureMorphemesMod(): Promise<MorphemesMod> {
  if (morphemesModCache) return Promise.resolve(morphemesModCache);
  if (!morphemesModPromise) {
    morphemesModPromise = import('../lib/morphemes').then((m) => {
      morphemesModCache = m;
      return m;
    });
  }
  return morphemesModPromise;
}

export function preloadMorphemesEngine(): Promise<MorphemesMod> {
  return ensureMorphemesMod();
}

function useMorphemesEngine(): MorphemesMod | null {
  const [mod, setMod] = useState<MorphemesMod | null>(() => morphemesModCache);
  useEffect(() => {
    if (morphemesModCache) {
      setMod(morphemesModCache);
      return;
    }
    let cancelled = false;
    ensureMorphemesMod().then((m) => {
      if (!cancelled) setMod(m);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return mod;
}

const baseDossierCache = new Map<string, WordDossier | null>();

export async function preloadMorphemesForDossier(
  dossier: WordDossier | null,
  core?: LexiconCore
): Promise<WordDossier | null> {
  const mod = await ensureMorphemesMod();
  if (!dossier || !core) return null;
  const baseWord = mod.extractEnglishBaseWord(dossier);
  if (!baseWord || !core.indexMap.has(baseWord)) return null;
  if (baseDossierCache.has(baseWord)) {
    return baseDossierCache.get(baseWord) ?? null;
  }
  try {
    const bd = await loadWordDossier(core, baseWord);
    baseDossierCache.set(baseWord, bd);
    return bd;
  } catch {
    return null;
  }
}

function useResolvedBaseDossier(dossier: WordDossier, core: LexiconCore | undefined, mod: MorphemesMod | null): WordDossier | null {
  const baseWord = useMemo(() => (mod ? mod.extractEnglishBaseWord(dossier) : null), [mod, dossier]);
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
  const mod = useMorphemesEngine();
  const baseDossier = useResolvedBaseDossier(dossier, core, mod);
  const parts: MorphemePart[] | null = useMemo(
    () => (mod ? mod.analyzeWordMorphemes(dossier, baseDossier) : null),
    [mod, dossier, baseDossier]
  );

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
 * Option 1: Borderless, pale-tinted proportional columns on ONE single row — zero repeated
 * morpheme text (the color-coded headword already shows the segments), with the meaning on top
 * and the PREFIX / ROOT / SUFFIX micro-label neatly aligned at the bottom.
 */
export const WordAnatomy: React.FC<WordAnatomyProps> = ({ dossier, core, compact = false }) => {
  const mod = useMorphemesEngine();
  const baseDossier = useResolvedBaseDossier(dossier, core, mod);
  const parts: MorphemePart[] | null = useMemo(
    () => (mod ? mod.analyzeWordMorphemes(dossier, baseDossier) : null),
    [mod, dossier, baseDossier]
  );

  if (!parts || parts.length < 2) return null;
  if (!parts.every((p) => p.kind === 'connector' || Boolean(p.meaning))) return null;

  const weights = parts.map((p) => {
    const meaningLen = p.meaning ? p.meaning.length : 12;
    const glossWeight = Math.sqrt(Math.max(14, meaningLen));
    const fragBonus = Math.min(2.2, p.text.length * 0.22);
    return Number((glossWeight + fragBonus).toFixed(2));
  });

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'stretch',
        gap: compact ? '0.42rem' : '0.5rem',
        width: '100%',
        minWidth: 0,
      }}
    >
      {parts.map((part, idx) => {
        const meta = KIND_STYLE[part.kind];
        return (
          <div
            key={`${part.text}-${idx}`}
            style={{
              flex: `${weights[idx]} 1 0`,
              minWidth: 0,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'flex-start',
              alignItems: 'flex-start',
              gap: '0.28rem',
              padding: compact ? '0.52rem 0.65rem' : '0.62rem 0.78rem',
              borderRadius: 'var(--radius-md)',
              background: meta.bg,
            }}
          >
            <span
              style={{
                fontSize: '0.66rem',
                fontWeight: 700,
                letterSpacing: '0.08em',
                color: meta.color,
                opacity: 0.92,
                lineHeight: 1,
              }}
            >
              {meta.label}
            </span>
            <span
              style={{
                fontSize: compact ? '0.9rem' : '1rem',
                color: 'var(--ink-primary)',
                lineHeight: 1.32,
                overflowWrap: 'break-word',
                width: '100%',
              }}
            >
              {part.meaning || part.text}
            </span>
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
