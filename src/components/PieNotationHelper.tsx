import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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
  const [pos, setPos] = useState<{ top: number; left: number; width: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const items = useMemo(() => explainProtoNotation(form, lang), [form, lang]);

  useEffect(() => {
    if (!open) return;

    const updatePosition = () => {
      const btn = triggerRef.current;
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const width = Math.min(330, vw - 24);
      const clampedLeft = Math.max(12, Math.min(rect.left, vw - width - 12));
      const estHeight = Math.min(340, 120 + items.length * 58);
      const fitsBelow = rect.bottom + 8 + estHeight < vh - 12;
      const top = fitsBelow
        ? rect.bottom + 8
        : Math.max(12, rect.top - estHeight - 8);
      setPos({ top, left: clampedLeft, width });
    };

    updatePosition();

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };

    const handleScrollOrResize = () => updatePosition();

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [open, items.length]);

  if (items.length === 0) return null;

  return (
    <span style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
      <button
        ref={triggerRef}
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
          minWidth: '28px',
          minHeight: '28px',
          padding: '0.2rem',
          color: open ? 'var(--root-accent)' : 'var(--ink-muted)',
        }}
      >
        <HelpCircle size={16} />
      </button>

      {open &&
        pos &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label={`Reading notation for ${form}`}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: `${pos.top}px`,
              left: `${pos.left}px`,
              width: `${pos.width}px`,
              maxHeight: 'calc(100dvh - 24px)',
              overflowY: 'auto',
              zIndex: 90,
              padding: '0.9rem 1rem',
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-strong)',
              boxShadow: 'var(--shadow-lg)',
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
                className="bare-icon-btn touch-icon-btn"
                onClick={() => setOpen(false)}
                aria-label="Close notation guide"
                style={{ margin: '-0.35rem -0.45rem -0.35rem 0', color: 'var(--ink-secondary)' }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {items.map((it) => (
                <div key={it.symbol} style={{ display: 'grid', gridTemplateColumns: '44px 1fr', gap: '0.45rem', alignItems: 'baseline' }}>
                  <span className="mono-ipa" style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--root-accent)' }}>
                    {it.symbol}
                  </span>
                  <div style={{ fontSize: '0.82rem', lineHeight: 1.44, color: 'var(--ink-secondary)' }}>
                    <strong style={{ color: 'var(--ink-primary)' }}>{it.label}:</strong> {it.detail}
                  </div>
                </div>
              ))}
            </div>

            <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', borderTop: '1px solid var(--border-subtle)', paddingTop: '0.42rem' }}>
              Proto-Indo-European predates writing, so exact pronunciation is scholarly reconstruction rather than settled IPA.
            </div>
          </div>,
          document.body
        )}
    </span>
  );
};

