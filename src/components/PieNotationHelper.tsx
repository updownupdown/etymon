import React, { useMemo, useState } from 'react';
import { HelpCircle, X } from 'lucide-react';

interface NotationItem {
  symbol: string;
  label: string;
  detail: string;
}

/**
 * Inspects a reconstructed Proto-Indo-European / Proto-* root string and returns
 * scholarly explanations ONLY for the notation symbols actually present in that form.
 * Never fabricates or guesses phonetic transcriptions.
 */
export function explainProtoNotation(form: string, lang?: string): NotationItem[] {
  const isProto = Boolean(lang?.endsWith('-pro')) || form.trim().startsWith('*');
  if (!isProto) return [];

  const items: NotationItem[] = [];
  if (form.includes('*')) {
    items.push({
      symbol: '*',
      label: 'Reconstructed form',
      detail: 'Never written down directly; deduced by linguists comparing descendant languages (~4500–2500 BCE).',
    });
  }
  if (/h[₁1]/i.test(form)) {
    items.push({
      symbol: 'h₁',
      label: 'Laryngeal 1 (neutral)',
      detail: 'A lost throat consonant (often hypothesized near [h] or glottal stop [ʔ]); lengthened preceding vowels when lost.',
    });
  }
  if (/h[₂2]/i.test(form)) {
    items.push({
      symbol: 'h₂',
      label: 'Laryngeal 2 (a-coloring)',
      detail: 'A lost back-throat consonant (hypothesized near [χ] or [ħ], like ch in loch) that shifted neighboring “e” toward “a”.',
    });
  }
  if (/h[₃3]/i.test(form)) {
    items.push({
      symbol: 'h₃',
      label: 'Laryngeal 3 (o-coloring)',
      detail: 'A lost rounded throat consonant (hypothesized near [ɣʷ] or [ʕʷ]) that shifted neighboring “e” toward “o”.',
    });
  }
  if (form.includes('ʰ')) {
    items.push({
      symbol: 'ʰ',
      label: 'Breathy aspiration',
      detail: 'Pronounced with an audible puff of breath (e.g. dʰ, bʰ, gʰ — similar to Hindi dh / bh).',
    });
  }
  if (form.includes('ʷ')) {
    items.push({
      symbol: 'ʷ',
      label: 'Labialized (rounded)',
      detail: 'Pronounced with rounded lips simultaneously (e.g. kʷ ≈ “kw”, gʷ ≈ “gw”).',
    });
  }
  if (/[ǵḱ]/i.test(form)) {
    items.push({
      symbol: 'ǵ / ḱ',
      label: 'Palatalized stop',
      detail: 'Pronounced further forward on the palate (roughly “gy” / “ky”); often evolved into “s” in Sanskrit/Slavic and “k/c” in Latin/Greek.',
    });
  }
  if (/[n̥m̥r̥l̥]/i.test(form)) {
    items.push({
      symbol: 'n̥ / r̥',
      label: 'Syllabic consonant',
      detail: 'A consonant acting as its own vowel nucleus (like the “-en” in button or “-er” in butter).',
    });
  }
  if (form.trim().endsWith('-')) {
    items.push({
      symbol: '-',
      label: 'Bound root stem',
      detail: 'A bare core that always took grammatical endings rather than standing alone as a word.',
    });
  }
  return items;
}

interface PieNotationHelperProps {
  form: string;
  lang?: string;
}

export const PieNotationHelper: React.FC<PieNotationHelperProps> = ({ form, lang }) => {
  const [open, setOpen] = useState(false);
  const items = useMemo(() => explainProtoNotation(form, lang), [form, lang]);

  if (items.length === 0) return null;

  return (
    <span style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
      <button
        type="button"
        className="bare-icon-btn"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-expanded={open}
        aria-label={`How to read ${form}`}
        title={`How to read ${form}`}
        style={{
          padding: '0.15rem',
          color: open ? 'var(--root-accent)' : 'var(--ink-muted)',
        }}
      >
        <HelpCircle size={14} />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={`Reading notation for ${form}`}
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: 0,
            zIndex: 40,
            width: 'min(320px, 82vw)',
            padding: '0.85rem 0.95rem',
            borderRadius: 'var(--radius-md)',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-strong)',
            boxShadow: 'var(--shadow-md)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.55rem',
            textAlign: 'left',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
            <span className="eyebrow" style={{ color: 'var(--root-accent)' }}>
              Reading {form}
            </span>
            <button
              type="button"
              className="bare-icon-btn"
              onClick={() => setOpen(false)}
              aria-label="Close notation guide"
              style={{ padding: '0.15rem' }}
            >
              <X size={14} />
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            {items.map((it) => (
              <div key={it.symbol} style={{ display: 'grid', gridTemplateColumns: '42px 1fr', gap: '0.45rem', alignItems: 'baseline' }}>
                <span className="mono-ipa" style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--root-accent)' }}>
                  {it.symbol}
                </span>
                <div style={{ fontSize: '0.8rem', lineHeight: 1.42, color: 'var(--ink-secondary)' }}>
                  <strong style={{ color: 'var(--ink-primary)' }}>{it.label}:</strong> {it.detail}
                </div>
              </div>
            ))}
          </div>

          <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', borderTop: '1px solid var(--border-subtle)', paddingTop: '0.4rem' }}>
            Proto-Indo-European predates writing, so exact pronunciation is scholarly reconstruction rather than settled IPA.
          </div>
        </div>
      )}
    </span>
  );
};
