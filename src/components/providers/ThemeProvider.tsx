"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { STORAGE_KEYS, THEME_COLORS } from "@/lib/constants";

export type Theme = "light" | "dark";

interface ThemeContextValue {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);
const themeListeners = new Set<() => void>();

function isTheme(value: string | null): value is Theme {
  return value === "light" || value === "dark";
}

function readThemeFromDom(): Theme {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

function getServerTheme(): Theme {
  return "light";
}

function applyTheme(theme: Theme, persist: boolean): void {
  const root = document.documentElement;

  root.classList.toggle("dark", theme === "dark");
  root.dataset.theme = theme;
  root.style.colorScheme = theme;

  document
    .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
    .forEach((meta) => {
      meta.content = THEME_COLORS[theme];
    });

  if (!persist) {
    return;
  }

  try {
    window.localStorage.setItem(STORAGE_KEYS.theme, theme);
  } catch (error) {
    console.warn("Placard could not persist the theme preference.", error);
  }
}

function emitThemeChange(): void {
  for (const listener of themeListeners) {
    listener();
  }
}

function setStoredTheme(theme: Theme): void {
  applyTheme(theme, true);
  emitThemeChange();
}

function subscribeToTheme(listener: () => void): () => void {
  themeListeners.add(listener);

  const handleStorage = (event: StorageEvent): void => {
    if (event.key !== STORAGE_KEYS.theme || !isTheme(event.newValue)) {
      return;
    }

    applyTheme(event.newValue, false);
    emitThemeChange();
  };

  window.addEventListener("storage", handleStorage);

  return () => {
    themeListeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const theme = useSyncExternalStore(
    subscribeToTheme,
    readThemeFromDom,
    getServerTheme,
  );

  const toggleTheme = useCallback((): void => {
    setStoredTheme(readThemeFromDom() === "dark" ? "light" : "dark");
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, setTheme: setStoredTheme, toggleTheme }),
    [theme, toggleTheme],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider.");
  }

  return context;
}
