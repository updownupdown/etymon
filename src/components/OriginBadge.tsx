import React from 'react';

export type OriginVisualKind = 'pie' | 'latin' | 'greek' | 'french' | 'germanic' | 'global' | 'english';

export function classifyOriginVisual(lang: string, langName: string): OriginVisualKind {
  const l = lang.toLowerCase();
  const n = langName.toLowerCase();
  if (l === 'en') return 'english';
  if (l === 'ine-pro' || l.endsWith('-pro') || n.startsWith('proto-')) {
    if (l === 'gem-pro' || n.includes('germanic')) return 'germanic';
    return 'pie';
  }
  if (l === 'grc' || l === 'el' || n.includes('greek') || n.includes('hellenic')) return 'greek';
  if (l === 'fro' || l === 'frm' || l === 'fr' || l === 'xno' || n.includes('french') || n.includes('norman')) return 'french';
  if (
    l === 'la' ||
    l.startsWith('la-') ||
    l.startsWith('roa-') ||
    l === 'it' ||
    l === 'pro' ||
    l === 'es' ||
    l === 'pt' ||
    n.includes('latin') ||
    n.includes('italian') ||
    n.includes('occitan') ||
    n.includes('spanish')
  ) {
    return 'latin';
  }
  if (
    l === 'ang' ||
    l === 'enm' ||
    l === 'non' ||
    l === 'de' ||
    l === 'nl' ||
    l === 'gmh' ||
    l === 'goh' ||
    l === 'dum' ||
    n.includes('english') ||
    n.includes('german') ||
    n.includes('norse') ||
    n.includes('dutch')
  ) {
    return 'germanic';
  }
  return 'global';
}

export const ORIGIN_VISUAL_STYLE: Record<
  OriginVisualKind,
  { bg: string; fill: string; circleInk: string; color: string }
> = {
  pie: { bg: 'var(--origin-pie-soft)', fill: 'var(--origin-pie-fill, var(--origin-pie))', circleInk: '#FFFFFF', color: 'var(--origin-pie)' },
  latin: { bg: 'var(--origin-latin-soft)', fill: 'var(--origin-latin-fill, var(--origin-latin))', circleInk: '#FFFFFF', color: 'var(--origin-latin)' },
  greek: { bg: 'var(--origin-greek-soft)', fill: 'var(--origin-greek-fill, var(--origin-greek))', circleInk: '#FFFFFF', color: 'var(--origin-greek)' },
  french: { bg: 'var(--origin-french-soft)', fill: 'var(--origin-french-fill, var(--origin-french))', circleInk: '#FFFFFF', color: 'var(--origin-french)' },
  germanic: { bg: 'var(--origin-germanic-soft)', fill: 'var(--origin-germanic-fill, var(--origin-germanic))', circleInk: '#FFFFFF', color: 'var(--origin-germanic)' },
  global: { bg: 'var(--origin-global-soft)', fill: 'var(--origin-global-fill, var(--origin-global))', circleInk: '#FFFFFF', color: 'var(--origin-global)' },
  english: { bg: 'var(--accent-soft)', fill: 'var(--origin-latin-fill, var(--accent))', circleInk: '#FFFFFF', color: 'var(--accent)' },
};

export function getOriginVisualStyle(lang: string, langName: string) {
  return ORIGIN_VISUAL_STYLE[classifyOriginVisual(lang, langName)];
}

export const OriginGlyph: React.FC<{ kind: OriginVisualKind; size?: number }> = ({ kind, size = 18 }) => {
  switch (kind) {
    case 'pie':
      // Crisp 8-ray ancient proto-root sunburst
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4" />
          <circle cx="12" cy="12" r="2.1" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'latin':
      // Classical Roman Ionic column with capital, fluting, and stepped plinth
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 6.5h14M6.5 9h11M6.5 18.5h11M5 20.5h14" />
          <path d="M8.5 9v9.5M12 9v9.5M15.5 9v9.5" />
          <path d="M5.5 6.5a1.5 1.5 0 0 1 0-3h13a1.5 1.5 0 0 1 0 3" />
        </svg>
      );
    case 'greek':
      // Sculpted Greek Omega with crisp serif feet
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4.5 19h5.1c-2.2-1.5-3.6-4-3.6-6.9a6 6 0 1 1 12 0c0 2.9-1.4 5.4-3.6 6.9h5.1" />
        </svg>
      );
    case 'french':
      // Polished heraldic Fleur-de-lis
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 2.4c-1.55 2.4-2.35 4.85-2.35 7.4 0 2.25.85 3.9 2.35 5.1 1.5-1.2 2.35-2.85 2.35-5.1 0-2.55-.8-5-2.35-7.4z" />
          <path d="M9.6 13.7C6.8 13.4 4.5 11.7 4.4 9.1c-.05-1.45.9-2.45 2.15-2.45 1.1 0 1.9.75 1.9 1.75 0 .6-.35 1.05-.85 1.2.55.6 1.25 1.1 2.2 1.45z" />
          <path d="M14.4 13.7c2.8-.3 5.1-2 5.2-4.6.05-1.45-.9-2.45-2.15-2.45-1.1 0-1.9.75-1.9 1.75 0 .6.35 1.05.85 1.2-.55.6-1.25 1.1-2.2 1.45z" />
          <rect x="6.6" y="14.5" width="10.8" height="2" rx="1" />
          <path d="M12 16.3l-1.9 4.9c.7.4 1.3.6 1.9.6s1.2-.2 1.9-.6L12 16.3z" />
          <path d="M9.7 16.5c-.4 1.5-1.35 2.65-2.8 3.25l1.15 1.2c1.45-.75 2.4-2.15 2.75-4.45z" />
          <path d="M14.3 16.5c.4 1.5 1.35 2.65 2.8 3.25l-1.15 1.2c-1.45-.75-2.4-2.15-2.75-4.45z" />
        </svg>
      );
    case 'germanic':
      // Crisp Elder Futhark Algiz rune
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3.5v17M12 12L6 6M12 12l6-6" />
        </svg>
      );
    case 'global':
      // Four-point compass star
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 2.5l2.35 7.15L21.5 12l-7.15 2.35L12 21.5l-2.35-7.15L2.5 12l7.15-2.35L12 2.5z" />
        </svg>
      );
    case 'english':
      // Faceted diamond mark for Modern English
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 3.2L20.8 12 12 20.8 3.2 12 12 3.2z" />
        </svg>
      );
  }
};

interface OriginIconCircleProps {
  lang: string;
  langName: string;
  size?: number;
  iconSize?: number;
  className?: string;
}

export const OriginIconCircle: React.FC<OriginIconCircleProps> = ({
  lang,
  langName,
  size = 32,
  iconSize = 18,
  className,
}) => {
  const kind = classifyOriginVisual(lang, langName);
  const styleMeta = ORIGIN_VISUAL_STYLE[kind];
  return (
    <span
      className={className}
      title={langName}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: '50%',
        border: 'none',
        background: styleMeta.fill,
        color: styleMeta.circleInk,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      <OriginGlyph kind={kind} size={iconSize} />
    </span>
  );
};
