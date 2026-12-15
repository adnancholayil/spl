import React from 'react';

/**
 * TotalSportsLogo — Pro sports-tech geometric shield & kinetic emblem
 * Matches the site's dark-slate (#0F172A), volt-lime (#D9F94D), and broadcast-blue (#1A56DB) palette.
 */
export const TotalSportsLogo = ({
  size = 36,
  variant = 'combo', // 'combo' | 'icon'
  theme = 'light',   // 'light' | 'dark'
  showSubtitle = true,
  className = '',
  style = {}
}) => {
  const isDarkBg = theme === 'dark';
  const primaryText = isDarkBg ? '#FFFFFF' : '#0F172A';
  const accentText = isDarkBg ? '#D9F94D' : '#1A56DB';
  const subtitleBg = '#D9F94D';
  const subtitleText = '#0F172A';

  const iconMark = (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="ts-pro-bg" x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1A2233" />
          <stop offset="55%" stopColor="#0F172A" />
          <stop offset="100%" stopColor="#070A0F" />
        </linearGradient>
        <linearGradient id="ts-pro-lime" x1="10" y1="8" x2="54" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E7FF7A" />
          <stop offset="100%" stopColor="#D9F94D" />
        </linearGradient>
        <linearGradient id="ts-pro-blue" x1="12" y1="12" x2="52" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#1A56DB" />
        </linearGradient>
      </defs>

      {/* Modern Athletic Shield Silhouette */}
      <path
        d="M32 4L55 11.5V30.5C55 44.5 45.2 55 32 60C18.8 55 9 44.5 9 30.5V11.5L32 4Z"
        fill="url(#ts-pro-bg)"
        stroke="url(#ts-pro-lime)"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />

      {/* Inner Broadcast Blue Geometric Trim */}
      <path
        d="M32 9.5L49.5 15.2V30C49.5 41.2 41.8 49.5 32 53.8C22.2 49.5 14.5 41.2 14.5 30V15.2L32 9.5Z"
        stroke="url(#ts-pro-blue)"
        strokeWidth="1.5"
        strokeOpacity="0.65"
        strokeLinejoin="round"
      />

      {/* Dynamic Pitch / Stadium Speed Ribbon */}
      <path
        d="M15 39C24.5 32.5 39.5 32.5 49 39"
        stroke="url(#ts-pro-lime)"
        strokeWidth="2.6"
        strokeLinecap="round"
      />

      {/* Crisp Geometric Football Crest Centerpiece */}
      <circle cx="32" cy="26.5" r="10.5" fill="#FFFFFF" />
      <polygon
        points="32,20.2 37.8,24.4 35.6,31.2 28.4,31.2 26.2,24.4"
        fill="#0F172A"
      />
      <path d="M32 16V20.5M42 23.2L37.6 24.6M38.2 35L35.4 31M25.8 35L28.6 31M22 23.2L26.4 24.6" stroke="#0F172A" strokeWidth="1.7" strokeLinecap="round" />

      {/* Volt-Lime Base Pedestal Bar */}
      <path
        d="M23 43.5H41L38.8 47.5H25.2L23 43.5Z"
        fill="url(#ts-pro-lime)"
      />
    </svg>
  );

  if (variant === 'icon') {
    return (
      <div
        className={`inline-flex items-center justify-center shrink-0 ${className}`}
        style={{ width: size, height: size, ...style }}
      >
        {iconMark}
      </div>
    );
  }

  return (
    <div
      className={`inline-flex items-center gap-2.5 select-none shrink-0 ${className}`}
      style={{ fontFamily: "'Poppins', system-ui, sans-serif", ...style }}
    >
      {iconMark}
      <div className="flex flex-col leading-none">
        <div
          className="flex items-baseline gap-1 font-extrabold tracking-tight uppercase"
          style={{ fontSize: Math.max(13, Math.round(size * 0.42)), color: primaryText }}
        >
          <span>TOTAL</span>
          <span style={{ color: accentText }}>SPORTS</span>
        </div>
        {showSubtitle && (
          <span
            className="mt-0.5 inline-block rounded-full font-bold uppercase tracking-[0.15em]"
            style={{
              fontSize: Math.max(7.5, Math.round(size * 0.2)),
              padding: '2px 7px',
              background: subtitleBg,
              color: subtitleText,
              width: 'fit-content'
            }}
          >
            AUCTION PLATFORM
          </span>
        )}
      </div>
    </div>
  );
};
