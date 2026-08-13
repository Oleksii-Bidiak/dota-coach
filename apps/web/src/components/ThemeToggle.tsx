import { ThemeToggle as ThemeToggleControl } from "@dotacoach/ui";

import { useUiStrings } from "../i18n";
import { useTheme } from "../theme";

/**
 * The app's wiring for the dark/light switch: the dictionary and the stored
 * choice, around a control that knows neither. It lands in the shell's generic
 * `actions` slot, which SPEC-0060 left deliberately unshaped for exactly this.
 */
export function ThemeToggle() {
  const t = useUiStrings();
  const { theme, setTheme } = useTheme();
  return (
    <ThemeToggleControl
      value={theme}
      onChange={setTheme}
      labels={{ group: t.themeSwitch, dark: t.themeDark, light: t.themeLight }}
    />
  );
}
