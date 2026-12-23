import React, { createContext, useContext, useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const ThemeContext = createContext(null);
const STORAGE_KEY = 'rbi_theme';

/**
 * Manages Light/Dark theme state for all non-landing pages.
 * The homepage ('/') always remains locked to its original dark 'home' aesthetic.
 */
export function ThemeProvider({ children }) {
  const location = useLocation();
  const isHome = location.pathname === '/';

  const [theme, setThemeState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === 'light' || saved === 'dark' ? saved : 'dark';
    } catch {
      return 'dark';
    }
  });

  function setTheme(nextTheme) {
    const resolved = nextTheme === 'light' ? 'light' : 'dark';
    setThemeState(resolved);
    try {
      localStorage.setItem(STORAGE_KEY, resolved);
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }

  function toggleTheme() {
    setTheme(theme === 'light' ? 'dark' : 'light');
  }

  useEffect(() => {
    const root = document.documentElement;
    const activeMode = isHome ? 'home' : theme;
    root.setAttribute('data-app-theme', activeMode);
    root.classList.toggle('dark', isHome || theme === 'dark');
  }, [theme, isHome]);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isLight: !isHome && theme === 'light',
        isDark: isHome || theme === 'dark',
        isHome,
        setTheme,
        toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
