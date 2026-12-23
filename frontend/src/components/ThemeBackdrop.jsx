import React from 'react';
import { useTheme } from '../context/ThemeContext';
import themeBgLight from '../assets/theme_bg_light.jpg';
import themeBgDark from '../assets/theme_bg_dark.jpg';

/**
 * Full-viewport blurred wallpaper layer rendered behind all non-home pages.
 * Uses distinct light/dark sculptural wave images with blur and contrast scrim
 * so foreground cards and regulatory content remain crisp and readable.
 */
export default function ThemeBackdrop() {
  const { theme, isHome } = useTheme();
  if (isHome) return null;

  const isLight = theme === 'light';

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none"
    >
      {/* Softly Blurred Theme Wallpaper so flowing waves remain clearly visible */}
      <img
        src={isLight ? themeBgLight : themeBgDark}
        alt=""
        className="w-full h-full object-cover object-center scale-105 blur-[5px] sm:blur-[7px] transition-opacity duration-500"
      />

      {/* Light Edge Scrim for Readability Without Hiding the Artwork */}
      <div
        className={`absolute inset-0 transition-colors duration-500 ${
          isLight
            ? 'bg-gradient-to-br from-[#F7F4EE]/15 via-transparent to-[#EAE5DC]/15'
            : 'bg-gradient-to-br from-[#07080B]/20 via-transparent to-[#07080B]/25'
        }`}
      />
    </div>
  );
}
