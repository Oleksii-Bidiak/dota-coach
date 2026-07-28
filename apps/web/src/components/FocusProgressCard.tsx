import { describeFocusProgress, type FocusProgress } from "@dotacoach/core";
import { Card, Chip, SectionHeading, type ChipTone } from "@dotacoach/ui";

import { useUiStrings } from "../i18n";

const VERDICT_TONES: Record<FocusProgress["verdict"], ChipTone> = {
  holding: "positive",
  "not-holding": "attention",
  "insufficient-data": "neutral",
};

/**
 * Follow-through on the focus the previous report set (SPEC-0006). Status, not
 * new advice — the sentence comes from core, which states the numbers and their
 * sample size and never credits the focus for the movement.
 *
 * The sentence renders in `progress.locale` — the language of the report that
 * SET the quoted focus (SPEC-0007) — so prose and quote never mix languages.
 * Only the chrome (heading, verdict chip) follows the UI locale.
 */
export function FocusProgressCard({ progress }: { progress: FocusProgress }) {
  const t = useUiStrings();
  return (
    <Card padding="md">
      <div className="flex items-center gap-2">
        <SectionHeading level="sub">{t.lastFocus}</SectionHeading>
        <Chip tone={VERDICT_TONES[progress.verdict]}>
          {t.verdictLabels[progress.verdict]}
        </Chip>
      </div>
      <p className="mt-1 text-slate-200">{describeFocusProgress(progress)}</p>
      {progress.dataCoverage !== undefined && (
        <p className="mt-1 text-sm text-slate-500">{progress.dataCoverage}</p>
      )}
    </Card>
  );
}
