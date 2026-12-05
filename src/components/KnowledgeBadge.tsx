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
 * Realistic sideways (lateral-view) anatomical Brain SVG with frontal/parietal/occipital dome,
 * temporal lobe, cerebellum, short brainstem, and organic cortical ripples (gyri/sulci).
 */
export const BrainGlyph: React.FC<{ size?: number; color?: string }> = ({
  size = 19,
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
    {/* Main lateral cerebrum silhouette (facing right) */}
    <path
      d="M7.2 15.2C4.5 14.9 2.6 12.9 2.8 10.3C2.9 8.2 4.3 6.5 6.4 5.8C7.6 4.1 9.8 3.2 12.2 3.4C14.7 3.6 16.9 4.8 18.2 6.6C20.2 7.2 21.4 9.0 21.2 11.1C21.0 13.4 19.2 14.9 16.9 15.0C15.9 15.9 14.5 16.2 13.1 15.8C11.9 16.2 10.4 16.0 9.4 15.3C8.7 15.5 7.9 15.4 7.2 15.2Z"
      fill={color}
      fillOpacity="0.16"
      stroke={color}
      strokeWidth="1.55"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Cerebellum tucked under occipital lobe (back-left) */}
    <path
      d="M5.6 15.1C5.4 17.0 6.9 18.3 8.9 18.1C10.0 18.0 10.8 17.3 11.2 16.3"
      fill={color}
      fillOpacity="0.12"
      stroke={color}
      strokeWidth="1.45"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Short brainstem descending gently */}
    <path
      d="M10.8 16.7C11.0 18.2 10.6 19.5 10.0 20.4M12.6 16.1C12.7 17.8 12.3 19.3 11.7 20.4"
      stroke={color}
      strokeWidth="1.45"
      strokeLinecap="round"
    />
    {/* Organic lateral cortical ripples (Sylvian fissure, central sulcus & gyri folds) */}
    <path
      d="M11.6 4.2C11.1 6.0 11.9 7.6 10.9 9.2M15.4 5.5C14.7 7.1 15.5 8.5 14.4 9.7M7.4 6.6C8.4 7.5 8.2 9.1 7.0 9.9M5.2 11.2C6.8 10.7 8.4 11.8 10.2 11.2C12.1 10.6 13.8 11.6 15.8 10.9C17.2 10.4 18.4 11.0 19.1 10.2M12.6 13.6C13.9 12.9 15.4 13.6 16.8 12.9M6.7 13.4C7.9 12.9 9.0 13.4 9.9 12.9"
      stroke={color}
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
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
