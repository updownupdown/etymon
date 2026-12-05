import React, { useEffect, useRef, useState } from 'react';
import { Brain, Check } from 'lucide-react';
import type { MasteryStatus, UserWordRecord } from '../types/user';

export type KnowledgeLevel = 0 | 1 | 2 | 3;

export function getKnowledgeLevel(record?: UserWordRecord): KnowledgeLevel {
  if (!record || record.status === 'undiscovered') return 0;
  if (record.status === 'mastered') return 3;
  // Distinguish Early Learning (1) vs Growing Familiarity (2) from FSRS review history
  if (record.reviewCount >= 2 || (record.fsrsCard && record.fsrsCard.stability >= 3)) {
    return 2;
  }
  return 1;
}

const LEVELS: { level: KnowledgeLevel; label: string; color: string; status: MasteryStatus; minReviews?: number }[] = [
  { level: 0, label: 'New', color: 'var(--ink-muted)', status: 'undiscovered' },
  { level: 1, label: 'Learning', color: 'var(--accent-amber)', status: 'learning' },
  { level: 2, label: 'Familiar', color: 'var(--accent)', status: 'learning' },
  { level: 3, label: 'Mastered', color: 'var(--accent-sage)', status: 'mastered' },
];

interface KnowledgeBadgeProps {
  record?: UserWordRecord;
  onChangeLevel: (level: KnowledgeLevel) => void;
  size?: number;
}

/**
 * Universal fixed-size Brain + 3-segment knowledge ring indicator.
 * Zero layout shift on click; tapping opens a compact popover to adjust level manually.
 */
export const KnowledgeBadge: React.FC<KnowledgeBadgeProps> = ({
  record,
  onChangeLevel,
  size = 40,
}) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const level = getKnowledgeLevel(record);
  const meta = LEVELS[level];

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  // 3 equal 100° arcs separated by 20° gaps around r=16 (circumference = 100.53)
  const r = 16;
  const cx = 20;
  const cy = 20;
  const arcLen = 28;
  const gapLen = 5.51;
  const totalC = 2 * Math.PI * r;
  const segColors = [
    level >= 1 ? meta.color : 'var(--border-strong)',
    level >= 2 ? meta.color : 'var(--border-strong)',
    level >= 3 ? meta.color : 'var(--border-strong)',
  ];

  return (
    <div ref={wrapRef} style={{ position: 'relative', display: 'inline-flex', flexShrink: 0 }}>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label={`Knowledge level: ${meta.label} (${level} of 3). Tap to change.`}
        title={`Knowledge: ${meta.label} (${level}/3)`}
        style={{
          position: 'relative',
          width: size,
          height: size,
          borderRadius: '50%',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'var(--bg-surface)',
          transition: 'transform 140ms var(--ease-spring)',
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
            return (
              <circle
                key={i}
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke={segColors[i]}
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeDasharray={`${arcLen} ${totalC - arcLen}`}
                strokeDashoffset={offset}
                opacity={level > i ? 1 : 0.45}
              />
            );
          })}
        </svg>
        <Brain size={Math.round(size * 0.44)} style={{ color: level > 0 ? meta.color : 'var(--ink-muted)', position: 'relative' }} />
      </button>

      {open && (
        <div
          className="card view-enter"
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            right: 0,
            minWidth: '158px',
            padding: '0.32rem',
            zIndex: 60,
            boxShadow: 'var(--shadow-md)',
          }}
        >
          {LEVELS.map((opt) => {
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
