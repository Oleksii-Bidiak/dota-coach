import type { ThemeName } from "@dotacoach/ui";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

const STORAGE_KEY = "dotacoach.theme";

/**
 * Dark is the default UNCONDITIONALLY (SPEC-0063 decision 1), and it is the
 * ABSENCE of an attribute — the design system's own formulation, kept literally
 * true.
 *
 * `prefers-color-scheme` was considered and rejected for now, with the reason
 * on record: nobody has looked at the light theme on a single real screen yet,
 * so following the OS would hand a share of first-time visitors a product no
 * one has reviewed. Switching to OS-following later is one line plus the manual
 * walk in the spec — a deliberate change, not a default that shipped before
 * anybody checked it.
 */
const DEFAULT_THEME: ThemeName = "dark";

function readStoredTheme(): ThemeName {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw === "light" || raw === "dark" ? raw : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

interface ThemeContextValue {
  theme: ThemeName;
  setTheme: (theme: ThemeName) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: DEFAULT_THEME,
  setTheme: () => undefined,
});

/**
 * The platform half of the theme switch, split from the control exactly the way
 * `LocaleProvider` is split from `LocaleToggle`: `packages/ui` may not touch
 * `localStorage` or `document`, and React Native has neither.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeName>(readStoredTheme);
  const setTheme = useCallback((next: ThemeName) => {
    setThemeState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Private-mode storage failures just cost persistence, not the switch.
    }
  }, []);
  useEffect(() => {
    // Light is an attribute; dark is its absence. Writing `data-theme="dark"`
    // would work today and quietly break the moment a subtree wants the other
    // theme — the mechanism the design system's parity screen depends on.
    if (theme === "light") {
      document.documentElement.setAttribute("data-theme", "light");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
  }, [theme]);
  const value = useMemo(() => ({ theme, setTheme }), [theme, setTheme]);
  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
