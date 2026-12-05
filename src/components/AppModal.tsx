import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface AppModalProps {
  open: boolean;
  title?: string;
  headerContent?: React.ReactNode;
  ariaLabel?: string;
  onClose: () => void;
  children: React.ReactNode;
  bodyPadding?: string;
}

/**
 * Shared full-width edge-spaced modal with sticky header, close X button, and clickable mask.
 * Used uniformly by Settings, Progress, and Search.
 */
export const AppModal: React.FC<AppModalProps> = ({
  open,
  title,
  headerContent,
  ariaLabel,
  onClose,
  children,
  bodyPadding = '1.25rem 1.35rem 1.65rem',
}) => {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="app-modal-mask"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="app-modal-panel"
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel || title || 'Dialog'}
      >
        <div className="app-modal-header">
          {headerContent ? (
            <div style={{ flex: 1, minWidth: 0 }}>{headerContent}</div>
          ) : (
            <h2 className="ui-heading" style={{ margin: 0, fontSize: '1.28rem' }}>
              {title}
            </h2>
          )}
          <button
            className="bare-icon-btn"
            onClick={onClose}
            aria-label="Close modal"
            title="Close"
            style={{ flexShrink: 0, padding: '0.38rem' }}
          >
            <X size={20} />
          </button>
        </div>

        <div className="app-modal-body" style={{ padding: bodyPadding }}>
          {children}
        </div>
      </div>
    </div>
  );
};
