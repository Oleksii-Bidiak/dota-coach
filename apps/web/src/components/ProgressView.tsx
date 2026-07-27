import { describeStatDelta, type ProgressReport } from "@dotacoach/core";

import { useLocale, useUiStrings } from "../i18n";
import { FocusProgressCard } from "./FocusProgressCard";

/**
 * The progress view (SPEC-0006): how the last focus is going, plus how the
 * tracked metrics moved. Deltas are correlates — the copy states direction and
 * sample sizes and stops there.
 */
export function ProgressView({ progress }: { progress: ProgressReport }) {
  const t = useUiStrings();
  const { locale } = useLocale();
  // The landmark + heading live in the App section that renders this.
  return (
    <div className="flex flex-col gap-3">
      {progress.focusState === "no-focus" ? (
        <p className="rounded-lg border border-slate-800 bg-slate-900/50 p-4 text-slate-400">
          {t.noFocusYet}
        </p>
      ) : (
        progress.focusProgress !== undefined && (
          <FocusProgressCard progress={progress.focusProgress} />
        )
      )}

      {progress.statDeltas.length > 0 && (
        <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-4">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
            {t.dynamics}
          </h3>
          <ul className="mt-2 flex flex-col gap-1">
            {progress.statDeltas.map((delta) => (
              <li key={delta.metricId} className="text-sm text-slate-300">
                {describeStatDelta(delta, locale)}
              </li>
            ))}
          </ul>
        </div>
      )}

      {progress.deathPatterns !== undefined && (
        <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-4">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
            {t.deathPatterns}
          </h3>
          <ul className="mt-2 flex flex-col gap-1">
            {[
              progress.deathPatterns.rotationShare,
              progress.deathPatterns.modalKillerRole,
              progress.deathPatterns.firstDeathRotationShare,
            ]
              .filter((share) => share !== undefined)
              .map((share) => (
                <li key={share.text} className="text-sm text-slate-300">
                  {share.text}
                </li>
              ))}
          </ul>
        </div>
      )}

      {progress.dataCoverage !== undefined && (
        <p className="text-sm text-slate-500">{progress.dataCoverage}</p>
      )}
      <p className="text-xs text-slate-600">
        {t.storedGamesNote(progress.historyGames)}
      </p>
    </div>
  );
}
