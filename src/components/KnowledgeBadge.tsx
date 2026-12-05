import React, { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import type { MasteryStatus, UserWordRecord } from '../types/user';

export type KnowledgeLevel = 0 | 1 | 2 | 3;

export function getKnowledgeLevel(record?: UserWordRecord): KnowledgeLevel {
  if (!record || record.status === 'undiscovered') return 0;
  if (record.status === 'mastered') return 3;
  if (record.reviewCount >= 2 || (record.fsrsCard && record.fsrsCard.stability >= 3)) {
    return 2;
  }
  return 1;
}

export const KNOWLEDGE_LEVELS: {
  level: KnowledgeLevel;
  label: string;
  color: string;
  softBg: string;
  status: MasteryStatus;
}[] = [
  { level: 0, label: 'New', color: 'var(--ink-muted)', softBg: 'var(--bg-subtle)', status: 'undiscovered' },
  { level: 1, label: 'Learning', color: 'var(--accent-amber)', softBg: 'var(--accent-amber-soft)', status: 'learning' },
  { level: 2, label: 'Familiar', color: 'var(--accent)', softBg: 'var(--accent-soft)', status: 'learning' },
  { level: 3, label: 'Mastered', color: 'var(--accent-sage)', softBg: 'var(--accent-sage-soft)', status: 'mastered' },
];

/**
 * Unmistakable, cleanly legible anatomical side-profile Brain silhouette SVG
 * with crisp cortex folds — clearly readable even at 16-20px.
 */
export const BrainGlyph: React.FC<{ size?: number; color?: string }> = ({
  size = 18,
  color = 'currentColor',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    style={{ display: 'block', flexShrink: 0 }}
  >
    {/* Solid recognizable brain silhouette (cerebrum + cerebellum + short stem) */}
    <path
      d="M9.4 4.2C7.4 4.2 5.7 5.5 5.3 7.3C3.8 7.8 2.8 9.2 2.8 10.9C2.8 12.6 3.9 14 5.4 14.5C5.6 16.4 7.2 17.8 9.2 17.8H11.6V19.6C11.6 20.1 12 20.5 12.5 20.5C13 20.5 13.4 20.1 13.4 19.6V17.4C14.3 17.7 15.3 17.8 16.2 17.6C18.3 17.2 19.8 15.6 20 13.6C21 12.9 21.5 11.7 21.3 10.3C21.1 8.8 19.9 7.6 18.5 7.2C18.1 5.4 16.4 4.2 14.4 4.2C13.4 4.2 12.5 4.5 11.9 5.1C11.2 4.5 10.3 4.2 9.4 4.2Z"
      fill={color}
      opacity="0.18"
      stroke={color}
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Crisp cortical folds (gyri/sulci) for instant visual recognition */}
    <path
      d="M12 5.3V16.8M8.8 8.2C8.8 9.4 7.8 10.2 6.8 10.2M9.2 13.4C8.2 13.4 7.5 12.8 7.3 12M15.2 8.2C15.2 9.4 16.2 10.2 17.2 10.2M14.8 13.4C15.8 13.4 16.5 12.8 16.7 12"
      stroke={color}
      strokeWidth="1.55"
      strokeLinecap="round"
    />
  </svg>
);

interface KnowledgeRingButtonProps {
  level: KnowledgeLevel;
  size?: number;
  selected?: boolean;
  muted?: boolean;
  onClick?: () => void;
  ariaLabel: string;
  title?: string;
}

/**
 * Reusable Brain + 3-segment color-coded ring button used in both
 * KnowledgeBadge (Word Dossier / Home) and Practice recall selection.
 */
export const KnowledgeRingButton: React.FC<KnowledgeRingButtonProps> = ({
  level,
  size = 42,
  selected = false,
  muted = false,
  onClick,
  ariaLabel,
  title,
}) => {
  const meta = KNOWLEDGE_LEVELS[level];
  const r = 16;
  const cx = 20;
  const cy = 20;
  const arcLen = 28;
  const gapLen = 5.51;
  const totalC = 2 * Math.PI * r;

  const activeColor = muted ? 'var(--ink-muted)' : meta.color;
  const segColors = [
    level >= 1 ? activeColor : 'var(--border-strong)',
    level >= 2 ? activeColor : 'var(--border-strong)',
    level >= 3 ? activeColor : 'var(--border-strong)',
  ];

  return (
    <button
      onClick={onClick}
      aria-label={ariaLabel}
      aria-pressed={selected || undefined}
      title={title || ariaLabel}
      style={{
        position: 'relative',
        width: size,
        height: size,
        borderRadius: '50%',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: selected ? meta.softBg : 'var(--bg-surface)',
        transform: selected ? 'scale(1.06)' : 'scale(1)',
        transition: 'transform 140ms var(--ease-spring), background 140ms ease, opacity 140ms ease',
        opacity: muted ? 0.68 : 1,
        flexShrink: 0,
      }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        style={{ position: 'absolute', inset: 0, transform: 'rotate(-90deg)' }}
        aria-hidden="true"
      >
        {[0, 1, 2].map((i) => {
          const offset = -(i * (arcLen + gapLen));
          const filled = level > i;
          return (
            <circle
              key={i}
              cx={cx}
              cy={cy}
              r={r}
              fill="none"
              stroke={segColors[i]}
              strokeWidth={selected && filled ? '3.6' : '3.1'}
              strokeLinecap="round"
              strokeDasharray={`${arcLen} ${totalC - arcLen}`}
              strokeDashoffset={offset}
              opacity={filled ? 1 : 0.38}
            />
          );
        })}
      </svg>
      <BrainGlyph
        size={Math.round(size * 0.48)}
        color={level > 0 && !muted ? meta.color : 'var(--ink-muted)'}
      />
    </button>
  );
};

interface KnowledgeBadgeProps {
  record?: UserWordRecord;
  onChangeLevel: (level: KnowledgeLevel) => void;
  size?: number;
}

/**
 * Universal fixed-size Brain + 3-segment knowledge ring indicator with manual override popover.
 */
export const KnowledgeBadge: React.FC<KnowledgeBadgeProps> = ({
  record,
  onChangeLevel,
  size = 42,
}) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const level = getKnowledgeLevel(record);
  const meta = KNOWLEDGE_LEVELS[level];

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  return (
    <div ref={wrapRef} style={{ position: 'relative', display: 'inline-flex', flexShrink: 0 }}>
      <KnowledgeRingButton
        level={level}
        size={size}
        selected={open}
        onClick={() => setOpen((v) => !v)}
        ariaLabel={`Knowledge level: ${meta.label} (${level} of 3). Tap to change.`}
        title={`Knowledge: ${meta.label} (${level}/3)`}
      />

      {open && (
        <div
          className="card view-enter"
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            right: 0,
            minWidth: '164px',
            padding: '0.32rem',
            zIndex: 60,
            boxShadow: 'var(--shadow-md)',
          }}
        >
          {KNOWLEDGE_LEVELS.map((opt) => {
            const active = opt.level === level;
            return (
              <button
                key={opt.level}
                onClick={() => {
                  onChangeLevel(opt.level);
                  setOpen(false);
                }}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.6rem',
                  padding: '0.45rem 0.65rem',
                  borderRadius: 'var(--radius-sm)',
                  background: active ? 'var(--bg-subtle)' : 'transparent',
                  fontSize: '0.88rem',
                  fontWeight: active ? 600 : 500,
                  color: 'var(--ink-primary)',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ display: 'inline-flex', gap: '2.5px' }}>
                    {[1, 2, 3].map((dot) => (
                      <span
                        key={dot}
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: '50%',
                          background: opt.level >= dot ? opt.color : 'var(--border-strong)',
                          opacity: opt.level >= dot ? 1 : 0.45,
                        }}
                      />
                    ))}
                  </span>
                  <span>{opt.label}</span>
                </span>
                {active && <Check size={14} style={{ color: opt.color }} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
