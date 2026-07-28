import { describeStatDelta, type ProgressReport } from "@dotacoach/core";
import { Card, SectionHeading } from "@dotacoach/ui";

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
        <Card padding="md">
          <p className="text-slate-400">{t.noFocusYet}</p>
        </Card>
      ) : (
        progress.focusProgress !== undefined && (
          <FocusProgressCard progress={progress.focusProgress} />
        )
      )}

      <Card padding="md">
        <SectionHeading level="sub">{t.dynamics}</SectionHeading>
        {progress.statDeltas.length === 0 ? (
          <p className="mt-2 text-sm text-slate-400">{t.emptyDeltas}</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-1">
            {progress.statDeltas.map((delta) => (
              <li key={delta.metricId} className="text-sm text-slate-300">
                {describeStatDelta(delta, locale)}
              </li>
            ))}
          </ul>
        )}
      </Card>

      {progress.deathPatterns !== undefined && (
        <Card padding="md">
          <SectionHeading level="sub">{t.deathPatterns}</SectionHeading>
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
        </Card>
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
