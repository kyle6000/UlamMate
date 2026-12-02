import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  DarkColors,
  LightColors,
  ThemeColors,
  createShadows,
} from '../constants/theme';
import { getThemeMode, saveThemeMode, PersistedThemeMode } from '../db';

export type ThemeMode = PersistedThemeMode;
export type ResolvedTheme = 'light' | 'dark';

interface ThemeContextValue {
  themeMode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  colors: ThemeColors;
  shadows: ReturnType<typeof createShadows>;
  isDark: boolean;
  isThemeLoaded: boolean;
  setThemeMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const FAST_THEME_KEY = 'ulammate_theme_mode_v1';

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const systemScheme = useColorScheme();
  const [themeMode, setThemeModeState] = useState<ThemeMode>('light');
  const [isThemeLoaded, setIsThemeLoaded] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function hydrateTheme() {
      try {
        // Fast AsyncStorage read first to minimize any initial flash
        const fastVal = await AsyncStorage.getItem(FAST_THEME_KEY);
        if (
          mounted &&
          (fastVal === 'system' || fastVal === 'light' || fastVal === 'dark')
        ) {
          setThemeModeState(fastVal);
        }

        const persisted = await getThemeMode();
        if (mounted && persisted) {
          setThemeModeState(persisted);
        }
      } catch {
        // Fall back to system default
      } finally {
        if (mounted) {
          setIsThemeLoaded(true);
        }
      }
    }

    hydrateTheme();
    return () => {
      mounted = false;
    };
  }, []);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    saveThemeMode(mode).catch(() => {});
  }, []);

  const resolvedTheme: ResolvedTheme =
    themeMode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : themeMode;

  const isDark = resolvedTheme === 'dark';

  const value = useMemo<ThemeContextValue>(() => {
    const colors = isDark ? DarkColors : LightColors;
    const shadows = createShadows(colors, isDark);
    return {
      themeMode,
      resolvedTheme,
      colors,
      shadows,
      isDark,
      isThemeLoaded,
      setThemeMode,
    };
  }, [themeMode, resolvedTheme, isDark, isThemeLoaded, setThemeMode]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
