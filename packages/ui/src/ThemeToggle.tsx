export type ThemeName = "dark" | "light";

export interface ThemeToggleLabels {
  /** The group's accessible name — "Тема" / "Theme". */
  group: string;
  dark: string;
  light: string;
}

export interface ThemeToggleProps {
  value: ThemeName;
  onChange: (theme: ThemeName) => void;
  /** All copy comes from the caller — this package holds no dictionary. */
  labels: ThemeToggleLabels;
}

const OPTIONS: readonly ThemeName[] = ["dark", "light"];

/**
 * The dark/light switch, as a pair of pressable options.
 *
 * **It touches no platform.** The design system's own version read
 * `localStorage` and wrote `data-theme` onto `document.documentElement` — both
 * of which this package may not do (`packages/ui/CLAUDE.md`), and neither of
 * which exists in React Native. So the control takes state and hands back a
 * choice; persisting it and setting the attribute are `apps/web` concerns, the
 * same split `LocaleProvider` already uses for locale.
 *
 * `aria-pressed` rather than a radio group: these are two buttons that DO
 * something on press, not a choice submitted later, and it gives a test a real
 * pressed state to assert instead of a class.
 */
export function ThemeToggle({ value, onChange, labels }: ThemeToggleProps) {
  return (
    <div
      role="group"
      aria-label={labels.group}
      className="flex gap-1 border border-hairline-hi p-0.5"
    >
      {OPTIONS.map((option) => {
        const pressed = value === option;
        return (
          <button
            key={option}
            type="button"
            aria-pressed={pressed}
            onClick={() => onChange(option)}
            className={`px-2 py-1 font-mono text-label-sm tracking-label-sm uppercase transition-colors ${
              pressed ? "bg-accent-fill text-accent" : "text-dim hover:text-hi"
            }`}
          >
            {option === "dark" ? labels.dark : labels.light}
          </button>
        );
      })}
    </div>
  );
}
