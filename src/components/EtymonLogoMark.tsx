import React from 'react';

interface EtymonLogoMarkProps {
  size?: number;
  className?: string;
}

/**
 * Plateless, borderless Triad-Axis PIE Starburst mark for the app header & boot screen
 * (cobalt blue, emerald green, IPA mulberry red-purple, with ink-primary core seed).
 */
export const EtymonLogoMark: React.FC<EtymonLogoMarkProps> = ({ size = 26, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 40 40"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <line x1="20" y1="4.5" x2="20" y2="35.5" stroke="#3D4DB7" strokeWidth="3.3" strokeLinecap="round" />
    <line x1="6.6" y1="12.25" x2="33.4" y2="27.75" stroke="#23845A" strokeWidth="3.3" strokeLinecap="round" />
    <line x1="33.4" y1="12.25" x2="6.6" y2="27.75" stroke="#9B2C6D" strokeWidth="3.3" strokeLinecap="round" />
    <circle cx="20" cy="20" r="3.4" fill="var(--ink-primary, #2A3449)" />
  </svg>
);
