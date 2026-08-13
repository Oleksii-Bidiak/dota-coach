import { useLocale, useUiStrings } from "../i18n";

/** УКР/ENG switch — chrome flips instantly, report text keeps its language. */
export function LocaleToggle() {
  const t = useUiStrings();
  const { locale, setLocale } = useLocale();
  return (
    <div
      role="group"
      aria-label={t.localeSwitch}
      className="flex gap-1 border border-hairline-hi p-0.5 text-xs font-semibold"
    >
      {(["uk", "en"] as const).map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={locale === option}
          onClick={() => setLocale(option)}
          className={`px-2 py-1 uppercase transition ${
            locale === option ? "bg-raised text-hi" : "text-muted hover:text-hi"
          }`}
        >
          {option === "uk" ? "укр" : "eng"}
        </button>
      ))}
    </div>
  );
}
