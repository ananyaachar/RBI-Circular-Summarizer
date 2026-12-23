import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

/**
 * Pill switch button for toggling between Dark and Light themes on non-home pages.
 */
export default function ThemeToggle({ compact = false, className = '' }) {
  const { theme, toggleTheme, isHome } = useTheme();
  if (isHome) return null;

  const isLight = theme === 'light';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isLight}
      aria-label={isLight ? 'Switch to dark theme' : 'Switch to light theme'}
      title={isLight ? 'Switch to Dark Theme' : 'Switch to Light Theme'}
      onClick={toggleTheme}
      className={`theme-toggle-btn relative inline-flex items-center gap-2 px-1.5 py-1 rounded-full border transition-all duration-300 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C8BDF5] ${
        isLight
          ? 'bg-white/85 border-zinc-900/15 text-zinc-800 shadow-xs hover:bg-white'
          : 'bg-[#161722]/90 border-[#2B2E3E] text-[#F3F4F6] shadow-xs hover:border-[#C8BDF5]/50'
      } ${className}`}
    >
      {/* Switch track with sliding knob */}
      <span
        className={`relative flex items-center w-11 h-6 rounded-full p-0.5 transition-colors duration-300 ${
          isLight ? 'bg-[#E5E0D8]' : 'bg-[#0B0C0E]'
        }`}
      >
        {/* Background inactive icons */}
        <Moon
          className={`w-3 h-3 ml-1.5 transition-opacity duration-200 ${
            isLight ? 'opacity-45 text-zinc-600' : 'opacity-0'
          }`}
        />
        <Sun
          className={`w-3 h-3 ml-auto mr-1.5 transition-opacity duration-200 ${
            isLight ? 'opacity-0' : 'opacity-45 text-[#94A3B8]'
          }`}
        />

        {/* Sliding thumb */}
        <span
          className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full flex items-center justify-center shadow-sm transition-transform duration-300 ${
            isLight
              ? 'translate-x-5 bg-[#5B45C4] text-white'
              : 'translate-x-0 bg-[#C8BDF5] text-[#0B0C0E]'
          }`}
        >
          {isLight ? (
            <Sun className="w-3 h-3 stroke-[2.2]" />
          ) : (
            <Moon className="w-3 h-3 stroke-[2.2]" />
          )}
        </span>
      </span>

      {!compact && (
        <span className="text-[11px] font-semibold pr-1.5 tracking-tight">
          {isLight ? 'Light' : 'Dark'}
        </span>
      )}
    </button>
  );
}
