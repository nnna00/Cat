import React from 'react';

interface AnimatedCatProps {
  size?: number;
  className?: string;
}

/**
 * Refined monochrome minimalist cat emblem (Apple-style rounded glyph).
 * Adapts automatically between Light and Dark mode via currentColor / CSS tokens.
 */
export default function AnimatedCat({ size = 40, className = '' }: AnimatedCatProps) {
  return (
    <div
      style={{ width: size, height: size }}
      className={`relative flex items-center justify-center shrink-0 select-none ${className}`}
      aria-hidden="true"
    >
      <svg
        width="100%"
        height="100%"
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Ears */}
        <path
          d="M15 27L12 10C11.8 8.7 13.2 7.8 14.3 8.5L27 17"
          fill="var(--hig-label)"
        />
        <path
          d="M49 27L52 10C52.2 8.7 50.8 7.8 49.7 8.5L37 17"
          fill="var(--hig-label)"
        />
        {/* Head */}
        <ellipse cx="32" cy="36" rx="22" ry="19" fill="var(--hig-label)" />
        {/* Calm expressive eyes */}
        <circle cx="24.5" cy="34" r="3" fill="var(--hig-card)" />
        <circle cx="39.5" cy="34" r="3" fill="var(--hig-card)" />
        {/* Tiny nose */}
        <path
          d="M30 40.5C30 39.7 30.8 39 32 39C33.2 39 34 39.7 34 40.5C34 41.4 33 42.3 32 42.6C31 42.3 30 41.4 30 40.5Z"
          fill="var(--hig-card)"
          opacity="0.88"
        />
      </svg>
    </div>
  );
}
