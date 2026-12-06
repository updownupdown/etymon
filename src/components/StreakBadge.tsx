import React from 'react';
import { Flame } from 'lucide-react';

/**
 * High-contrast game streak badge: solid amber plate (dark against the pale canvas in
 * light mode, light against the dark canvas in dark mode) so it never blends into the page.
 */
export const StreakBadge: React.FC<{ count: number; size?: 'md' | 'sm' }> = ({ count, size = 'md' }) => (
  <span
    className={`streak-badge ${size === 'sm' ? 'streak-badge-sm' : ''}`}
    aria-label={`${count} in a row`}
    title={`${count} in a row`}
  >
    <Flame size={size === 'sm' ? 14 : 16} strokeWidth={2.4} aria-hidden="true" />
    <span>{count}</span>
  </span>
);
