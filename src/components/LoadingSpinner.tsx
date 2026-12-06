import React from 'react';

interface LoadingSpinnerProps {
  size?: number;
  minHeight?: string;
  label?: string;
}

/**
 * Centered rotating rounded-arc indeterminate spinner with smoothly varying arc length.
 */
export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({
  size = 34,
  minHeight = '180px',
  label = 'Loading',
}) => (
  <div
    className="loading-center"
    role="status"
    aria-label={label}
    style={{ minHeight }}
  >
    <svg
      className="loading-arc-svg"
      width={size}
      height={size}
      viewBox="0 0 44 44"
      fill="none"
      aria-hidden="true"
    >
      <circle
        className="loading-arc-track"
        cx="22"
        cy="22"
        r="17"
        strokeWidth="3.6"
      />
      <circle
        className="loading-arc-stroke"
        cx="22"
        cy="22"
        r="17"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
    </svg>
  </div>
);
