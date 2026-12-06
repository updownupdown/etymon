import React from 'react';

interface CountryFlagProps {
  code: string;
  title?: string;
  size?: number;
}

/**
 * Crisp inline SVG country flags so Windows, macOS, Linux, iOS, and Android all render
 * razor-sharp flags (Windows intentionally omits regional-indicator flag emojis).
 */
export const CountryFlag: React.FC<CountryFlagProps> = ({ code, title, size = 18 }) => {
  const c = code.toUpperCase();
  const h = Math.round((size * 13) / 18);

  const renderInner = () => {
    switch (c) {
      case 'FR':
        return (
          <>
            <rect width="6" height="13" x="0" fill="#002395" />
            <rect width="6" height="13" x="6" fill="#FFFFFF" />
            <rect width="6" height="13" x="12" fill="#ED2939" />
          </>
        );
      case 'IT':
        return (
          <>
            <rect width="6" height="13" x="0" fill="#009246" />
            <rect width="6" height="13" x="6" fill="#FFFFFF" />
            <rect width="6" height="13" x="12" fill="#CE2B37" />
          </>
        );
      case 'ES':
        return (
          <>
            <rect width="18" height="3.25" y="0" fill="#AA151B" />
            <rect width="18" height="6.5" y="3.25" fill="#F1BF00" />
            <rect width="18" height="3.25" y="9.75" fill="#AA151B" />
            <rect width="2.2" height="2.8" x="4.2" y="5.1" rx="0.5" fill="#AA151B" opacity="0.85" />
          </>
        );
      case 'PT':
        return (
          <>
            <rect width="7.2" height="13" x="0" fill="#006600" />
            <rect width="10.8" height="13" x="7.2" fill="#FF0000" />
            <circle cx="7.2" cy="6.5" r="2.6" fill="#FFCC00" />
            <circle cx="7.2" cy="6.5" r="1.4" fill="#003399" />
          </>
        );
      case 'DE':
        return (
          <>
            <rect width="18" height="4.34" y="0" fill="#18181B" />
            <rect width="18" height="4.34" y="4.33" fill="#DD0000" />
            <rect width="18" height="4.34" y="8.66" fill="#FFCE00" />
          </>
        );
      case 'NL':
        return (
          <>
            <rect width="18" height="4.34" y="0" fill="#AE1C28" />
            <rect width="18" height="4.34" y="4.33" fill="#FFFFFF" />
            <rect width="18" height="4.34" y="8.66" fill="#21468B" />
          </>
        );
      case 'EL':
      case 'GR':
        return (
          <>
            <rect width="18" height="13" fill="#0D5EAF" />
            <rect width="18" height="1.45" y="1.45" fill="#FFFFFF" />
            <rect width="18" height="1.45" y="4.35" fill="#FFFFFF" />
            <rect width="18" height="1.45" y="7.25" fill="#FFFFFF" />
            <rect width="18" height="1.45" y="10.15" fill="#FFFFFF" />
            <rect width="7.2" height="7.2" x="0" y="0" fill="#0D5EAF" />
            <rect width="1.6" height="7.2" x="2.8" y="0" fill="#FFFFFF" />
            <rect width="7.2" height="1.6" x="0" y="2.8" fill="#FFFFFF" />
          </>
        );
      case 'SV':
      case 'SE':
        return (
          <>
            <rect width="18" height="13" fill="#006AA7" />
            <rect width="2.6" height="13" x="5.2" fill="#FECC00" />
            <rect width="18" height="2.6" y="5.2" fill="#FECC00" />
          </>
        );
      case 'NO':
        return (
          <>
            <rect width="18" height="13" fill="#BA0C2F" />
            <rect width="3.8" height="13" x="4.8" fill="#FFFFFF" />
            <rect width="18" height="3.8" y="4.6" fill="#FFFFFF" />
            <rect width="2" height="13" x="5.7" fill="#00205B" />
            <rect width="18" height="2" y="5.5" fill="#00205B" />
          </>
        );
      case 'DA':
      case 'DK':
        return (
          <>
            <rect width="18" height="13" fill="#C60C30" />
            <rect width="2.3" height="13" x="5.2" fill="#FFFFFF" />
            <rect width="18" height="2.3" y="5.35" fill="#FFFFFF" />
          </>
        );
      case 'IS':
        return (
          <>
            <rect width="18" height="13" fill="#02529C" />
            <rect width="3.6" height="13" x="4.9" fill="#FFFFFF" />
            <rect width="18" height="3.6" y="4.7" fill="#FFFFFF" />
            <rect width="1.8" height="13" x="5.8" fill="#DC1E35" />
            <rect width="18" height="1.8" y="5.6" fill="#DC1E35" />
          </>
        );
      case 'GA':
      case 'IE':
        return (
          <>
            <rect width="6" height="13" x="0" fill="#169B62" />
            <rect width="6" height="13" x="6" fill="#FFFFFF" />
            <rect width="6" height="13" x="12" fill="#FF883E" />
          </>
        );
      case 'CY':
        return (
          <>
            <rect width="18" height="6.5" y="0" fill="#FFFFFF" />
            <rect width="18" height="6.5" y="6.5" fill="#00AB39" />
            <path d="M5.2 8.8c1.1-2.6 2.8-4.2 5.4-4.2 1.1 0 2.1.6 2.7 1.4l-1.5 1.1c.6.6 1 1.4 1.1 2.2H5.2z" fill="#D30731" />
          </>
        );
      case 'RU':
        return (
          <>
            <rect width="18" height="4.34" y="0" fill="#FFFFFF" />
            <rect width="18" height="4.34" y="4.33" fill="#0039A6" />
            <rect width="18" height="4.34" y="8.66" fill="#D52B1E" />
          </>
        );
      case 'PL':
        return (
          <>
            <rect width="18" height="6.5" y="0" fill="#FFFFFF" />
            <rect width="18" height="6.5" y="6.5" fill="#DC143C" />
          </>
        );
      case 'HI':
      case 'IN':
        return (
          <>
            <rect width="18" height="4.34" y="0" fill="#FF9933" />
            <rect width="18" height="4.34" y="4.33" fill="#FFFFFF" />
            <rect width="18" height="4.34" y="8.66" fill="#138808" />
            <circle cx="9" cy="6.5" r="1.45" fill="none" stroke="#000080" strokeWidth="0.7" />
          </>
        );
      default:
        return (
          <>
            <rect width="18" height="13" fill="#475569" />
            <text x="9" y="9.2" textAnchor="middle" fill="#FFFFFF" fontSize="6.5" fontWeight="700" fontFamily="sans-serif">
              {c.slice(0, 2)}
            </text>
          </>
        );
    }
  };

  return (
    <svg
      width={size}
      height={h}
      viewBox="0 0 18 13"
      role="img"
      aria-label={title || c}
      style={{
        display: 'inline-block',
        flexShrink: 0,
        borderRadius: '2.5px',
        boxShadow: 'inset 0 0 0 0.75px rgba(15, 23, 42, 0.16)',
        overflow: 'hidden',
      }}
    >
      {title && <title>{title}</title>}
      {renderInner()}
    </svg>
  );
};
