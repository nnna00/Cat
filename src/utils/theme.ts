import { useEffect, useState } from 'react';

export type ThemePreference = 'system' | 'light' | 'dark';

const THEME_STORAGE_KEY = 'kuroneko_theme_pref';

export function getSavedThemePreference(): ThemePreference {
  try {
    const val = localStorage.getItem(THEME_STORAGE_KEY);
    if (val === 'light' || val === 'dark' || val === 'system') return val;
  } catch {
    // ignore storage errors
  }
  return 'system';
}

export function resolveIsDark(pref: ThemePreference): boolean {
  if (pref === 'dark') return true;
  if (pref === 'light') return false;
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  return false;
}

export function applyThemePreference(pref: ThemePreference): boolean {
  const isDark = resolveIsDark(pref);
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
  }
  try {
    localStorage.setItem(THEME_STORAGE_KEY, pref);
  } catch {
    // ignore storage errors
  }
  return isDark;
}

export function useTheme() {
  const [preference, setPreference] = useState<ThemePreference>(() => getSavedThemePreference());
  const [isDark, setIsDark] = useState<boolean>(() => resolveIsDark(getSavedThemePreference()));

  useEffect(() => {
    setIsDark(applyThemePreference(preference));

    const handleCustomSync = (e: Event) => {
      const nextPref = (e as CustomEvent<ThemePreference>).detail;
      if (nextPref && nextPref !== preference) {
        setPreference(nextPref);
        setIsDark(resolveIsDark(nextPref));
      }
    };

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleMediaChange = () => {
      if (preference === 'system') {
        setIsDark(applyThemePreference('system'));
      }
    };

    window.addEventListener('kuroneko-theme-change', handleCustomSync);
    mediaQuery.addEventListener?.('change', handleMediaChange);
    return () => {
      window.removeEventListener('kuroneko-theme-change', handleCustomSync);
      mediaQuery.removeEventListener?.('change', handleMediaChange);
    };
  }, [preference]);

  const setTheme = (next: ThemePreference) => {
    setPreference(next);
    const dark = applyThemePreference(next);
    setIsDark(dark);
    window.dispatchEvent(new CustomEvent('kuroneko-theme-change', { detail: next }));
  };

  const toggleLightDark = () => {
    setTheme(isDark ? 'light' : 'dark');
  };

  return { preference, isDark, setTheme, toggleLightDark };
}
