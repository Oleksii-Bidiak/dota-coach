import {
  describeFocusProgress,
  type FocusProgress,
  type Locale,
} from "@dotacoach/core";

import { useLocale, useUiStrings } from "../i18n";

const VERDICT_STYLES: Record<FocusProgress["verdict"], string> = {
  holding: "bg-emerald-900 text-emerald-300",
  "not-holding": "bg-amber-950 text-amber-300",
  "insufficient-data": "bg-slate-800 text-slate-400",
};

/**
 * Follow-through on the focus the previous report set (SPEC-0006). Status, not
 * new advice — the sentence comes from core, which states the numbers and their
 * sample size and never credits the focus for the movement.
 *
 * `locale` overrides the sentence language when the card belongs to a stored
 * report (the report keeps ITS language); without it the UI locale applies.
 */
export function FocusProgressCard({
  progress,
  locale,
}: {
  progress: FocusProgress;
  locale?: Locale;
}) {
  const t = useUiStrings();
  const uiLocale = useLocale().locale;
  return (
    <aside className="rounded-lg border border-slate-700 bg-slate-900/50 p-4">
      <div className="flex items-center gap-2">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
          {t.lastFocus}
        </h3>
        <span
          className={`rounded px-2 py-0.5 text-xs font-semibold ${VERDICT_STYLES[progress.verdict]}`}
        >
          {t.verdictLabels[progress.verdict]}
        </span>
      </div>
      <p className="mt-1 text-slate-200">
        {describeFocusProgress(progress, locale ?? uiLocale)}
      </p>
      {progress.dataCoverage !== undefined && (
        <p className="mt-1 text-sm text-slate-500">{progress.dataCoverage}</p>
      )}
    </aside>
  );
}
