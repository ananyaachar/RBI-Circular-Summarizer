import React, { useId } from 'react';
import { useTheme } from '../context/ThemeContext';

/**
 * Standalone classical RBI-inspired pillar & orbiting swoosh emblem.
 * Features sharp geometric edges with no enclosing box or circle, themed to match
 * Dark/Home (#C8BDF5 lavender) and Light (#5B45C4 violet) modes.
 */
export default function BrandLogo({ className = 'w-10 h-10' }) {
  const { isLight } = useTheme();
  const maskId = `bank-swoosh-cut-${useId().replace(/:/g, '')}`;
  const color = isLight ? '#5B45C4' : '#C8BDF5';

  const swooshPath =
    'M17 48 C4 58, 6 71, 25 71 C51 71, 86 52, 97 34 C101 27, 96 22, 86 22 C93 26, 90 35, 78 43 C56 57, 29 63, 16 59 C11 57, 11 52, 17 48 Z';

  return (
    <svg
      viewBox="0 0 106 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={{ color }}
      aria-hidden="true"
    >
      <defs>
        <mask id={maskId}>
          <rect x="0" y="0" width="106" height="100" fill="white" />
          <path
            d={swooshPath}
            fill="black"
            stroke="black"
            strokeWidth="6"
            strokeLinejoin="miter"
          />
        </mask>
      </defs>

      {/* Sharp Pediment Triangle */}
      <polygon
        points="50,8 83,27 17,27"
        fill="none"
        stroke="currentColor"
        strokeWidth="4.6"
        strokeLinejoin="miter"
      />

      {/* Sharp Architrave Roof Beam */}
      <rect
        x="17"
        y="27"
        width="66"
        height="8.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="4.2"
        strokeLinejoin="miter"
      />

      {/* Four Sharp Classical Pillars with masked swoosh clearance */}
      <g
        mask={`url(#${maskId})`}
        stroke="currentColor"
        strokeWidth="3.2"
        fill="none"
        strokeLinejoin="miter"
      >
        <rect x="23" y="35.5" width="8.5" height="41" />
        <rect x="38" y="35.5" width="8.5" height="41" />
        <rect x="53.5" y="35.5" width="8.5" height="41" />
        <rect x="68.5" y="35.5" width="8.5" height="41" />
      </g>

      {/* Two-Tier Sharp Stepped Pedestal Base */}
      <rect
        x="16"
        y="76.5"
        width="68"
        height="7.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.8"
        strokeLinejoin="miter"
      />
      <rect
        x="11"
        y="84"
        width="78"
        height="8"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.8"
        strokeLinejoin="miter"
      />

      {/* Orbiting Crescent Swoosh */}
      <path d={swooshPath} fill="currentColor" />
    </svg>
  );
}
