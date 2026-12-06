import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AudioLines,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Clock,
  Gamepad2,
  GitBranch,
  GraduationCap,
  Home,
  Layers,
} from 'lucide-react';

export interface BreadcrumbCrumb {
  label: string;
  onClick?: () => void;
}

export interface PageHistoryItem {
  id: string;
  label: string;
  section: 'home' | 'word' | 'roots' | 'sets' | 'collection' | 'practice' | 'games' | 'ipa';
  onNavigate: () => void;
}

interface HeaderBreadcrumbProps {
  isHome: boolean;
  baseUrl: string;
  sectionTitle: string;
  crumbs: BreadcrumbCrumb[];
  history: PageHistoryItem[];
  onGoHome: () => void;
}

function SectionMiniIcon({ section }: { section: PageHistoryItem['section'] }) {
  switch (section) {
    case 'home':
      return <Home size={14} />;
    case 'word':
      return <BookOpen size={14} />;
    case 'roots':
      return <GitBranch size={14} />;
    case 'sets':
    case 'collection':
      return <Layers size={14} />;
    case 'practice':
      return <GraduationCap size={14} />;
    case 'games':
      return <Gamepad2 size={14} />;
    case 'ipa':
      return <AudioLines size={14} />;
  }
}

export const HeaderBreadcrumb: React.FC<HeaderBreadcrumbProps> = ({
  isHome,
  baseUrl,
  sectionTitle,
  crumbs,
  history,
  onGoHome,
}) => {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number } | null>(null);

  useEffect(() => {
    setOpen(false);
  }, [sectionTitle, isHome]);

  useEffect(() => {
    if (!open) return;
    const update = () => {
      const btn = triggerRef.current;
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const vw = window.innerWidth;
      const width = Math.min(316, vw - 24);
      const left = Math.max(12, Math.min(rect.left, vw - width - 12));
      const top = Math.min(rect.bottom + 8, window.innerHeight - 180);
      setCoords({ top: Math.max(12, top), left, width });
    };
    update();

    const onDown = (e: MouseEvent | TouchEvent) => {
      const t = e.target as Node | null;
      if (!t) return;
      if (triggerRef.current?.contains(t) || menuRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('resize', update);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', update);
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem', minWidth: '116px' }}>
      {isHome ? (
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
          <div className="brand-btn" aria-label="Etyma">
            <img src={`${baseUrl}favicon.svg`} alt="" className="brand-mark" />
            <span className="brand-name">Etyma</span>
          </div>
          {history.length > 1 && (
            <button
              ref={triggerRef}
              type="button"
              className="bare-icon-btn"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-label="Recent pages"
              title="Recent pages"
              style={{ padding: '0.28rem', color: open ? 'var(--accent)' : 'var(--ink-muted)' }}
            >
              <ChevronDown size={17} className={`chevron-rot ${open ? 'open' : ''}`} />
            </button>
          )}
        </div>
      ) : (
        <>
          <button
            type="button"
            className="bare-icon-btn"
            onClick={onGoHome}
            aria-label="Go to Home"
            title="Home"
            style={{
              padding: '0.38rem',
              marginLeft: '-0.35rem',
              color: 'var(--ink-secondary)',
            }}
          >
            <Home size={19} />
          </button>

          <button
            ref={triggerRef}
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label="Navigation path and history"
            title="Show path and recent pages"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.28rem',
              padding: '0.25rem 0.42rem',
              borderRadius: 'var(--radius-sm)',
              background: open ? 'var(--bg-subtle)' : 'transparent',
              transition: 'background 140ms ease',
            }}
          >
            <span className="header-section-title">{sectionTitle}</span>
            <ChevronDown
              size={17}
              className={`chevron-rot ${open ? 'open' : ''}`}
              style={{ color: open ? 'var(--accent)' : 'var(--ink-muted)' }}
            />
          </button>
        </>
      )}

      {open && coords &&
        createPortal(
          <div
            ref={menuRef}
            role="dialog"
            aria-label="Page hierarchy and recent history"
            style={{
              position: 'fixed',
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              width: `${coords.width}px`,
              zIndex: 95,
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-strong)',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-lg)',
              padding: '0.85rem 0.95rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.8rem',
            }}
          >
            {/* Hierarchy Trail */}
            {crumbs.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.38rem' }}>
                <span className="eyebrow" style={{ fontSize: '0.68rem' }}>Path</span>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '0.22rem',
                    fontSize: '0.88rem',
                    lineHeight: 1.4,
                  }}
                >
                  {crumbs.map((c, idx) => {
                    const isLast = idx === crumbs.length - 1;
                    return (
                      <React.Fragment key={`${c.label}-${idx}`}>
                        {idx > 0 && (
                          <ChevronRight size={13} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} />
                        )}
                        {c.onClick && !isLast ? (
                          <button
                            type="button"
                            onClick={() => {
                              setOpen(false);
                              c.onClick!();
                            }}
                            style={{
                              color: 'var(--accent)',
                              fontWeight: 600,
                              padding: '0.1rem 0.25rem',
                              borderRadius: '6px',
                            }}
                          >
                            {c.label}
                          </button>
                        ) : (
                          <span
                            style={{
                              color: 'var(--ink-primary)',
                              fontWeight: isLast ? 700 : 500,
                              padding: '0.1rem 0.2rem',
                            }}
                          >
                            {c.label}
                          </span>
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Recent Pages History (up to 10) */}
            {history.length > 0 && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.35rem',
                  paddingTop: crumbs.length > 0 ? '0.65rem' : 0,
                  borderTop: crumbs.length > 0 ? '1px solid var(--border-subtle)' : 'none',
                }}
              >
                <span
                  className="eyebrow"
                  style={{ fontSize: '0.68rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                >
                  <Clock size={11} /> Recent Pages
                </span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.18rem', maxHeight: '260px', overflowY: 'auto' }}>
                  {history.slice(0, 10).map((item, idx) => (
                    <button
                      key={`${item.id}-${idx}`}
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        item.onNavigate();
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        padding: '0.42rem 0.55rem',
                        borderRadius: 'var(--radius-sm)',
                        background: idx === 0 ? 'var(--bg-subtle)' : 'transparent',
                        color: idx === 0 ? 'var(--ink-primary)' : 'var(--ink-secondary)',
                        fontSize: '0.88rem',
                        fontWeight: idx === 0 ? 600 : 500,
                        textAlign: 'left',
                      }}
                    >
                      <span style={{ color: 'var(--ink-muted)', display: 'inline-flex', flexShrink: 0 }}>
                        <SectionMiniIcon section={item.section} />
                      </span>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
                        {item.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>,
          document.body
        )}
    </div>
  );
};
