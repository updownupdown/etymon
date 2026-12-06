import React, { useId } from 'react';

interface EtymonLogoMarkProps {
  size?: number;
  className?: string;
}

/**
 * Plateless, borderless Triad-Axis PIE Starburst mark for the app header & boot screen
 * (cobalt blue, emerald green, IPA mulberry red-purple, with ink-primary core seed
 * separated from the stems via a true transparent circular cutout).
 */
export const EtymonLogoMark: React.FC<EtymonLogoMarkProps> = ({ size = 26, className }) => {
  const maskId = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <mask id={maskId}>
          <rect x="0" y="0" width="40" height="40" fill="#FFFFFF" />
          <circle cx="20" cy="20" r="6.4" fill="#000000" />
        </mask>
      </defs>
      <g mask={`url(#${maskId})`}>
        <line x1="20" y1="4.5" x2="20" y2="35.5" stroke="#3D4DB7" strokeWidth="3.3" strokeLinecap="round" />
        <line x1="6.6" y1="12.25" x2="33.4" y2="27.75" stroke="#23845A" strokeWidth="3.3" strokeLinecap="round" />
        <line x1="33.4" y1="12.25" x2="6.6" y2="27.75" stroke="#9B2C6D" strokeWidth="3.3" strokeLinecap="round" />
      </g>
      <circle cx="20" cy="20" r="3.4" fill="var(--ink-primary, #2A3449)" />
    </svg>
  );
};
