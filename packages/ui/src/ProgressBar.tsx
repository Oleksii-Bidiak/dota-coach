export type ProgressBarTone =
  "positive" | "negative" | "attention" | "neutral" | "accent";

export interface ProgressBarProps {
  value: number;
  /** Defaults to 100, so a plain percentage needs no second number. */
  max?: number;
  tone?: ProgressBarTone;
  /**
   * The bar's accessible name AND its printed label. Required: a bar with no
   * name is a rectangle to a screen reader, and every bar this product draws
   * is measuring something nameable.
   */
  label: string;
  /** The figure printed on the right — "3 з 5", "60%". */
  valueLabel?: string;
  className?: string;
}

const FILLS: Record<ProgressBarTone, string> = {
  positive: "bg-positive",
  negative: "bg-negative",
  attention: "bg-attention",
  neutral: "bg-neutral",
  // The accent means "interactive or in progress", never "good" — that is the
  // positive tone, and the distinction is the one thing a sweep cannot fix.
  accent: "bg-accent",
};

/**
 * A measured quantity as a filled track.
 *
 * **No screen uses this yet** (SPEC-0062 §b).
 *
 * The role and the three `aria-value*` attributes are the component's job, not
 * the caller's (`packages/ui/CLAUDE.md`: accessible by construction). The
 * numbers are clamped here as well, because a progress bar whose fill runs past
 * its own track is a rendering bug that only appears on the data that matters.
 */
export function ProgressBar({
  value,
  max = 100,
  tone = "neutral",
  label,
  valueLabel,
  className = "",
}: ProgressBarProps) {
  // `max` is REPORTED as the caller passed it and only DIVIDED BY as a guarded
  // value. A "0 of 0" bar is a real state — no frames captured, nothing to
  // read — and announcing `aria-valuemax="1"` there would tell a screen reader
  // a maximum the caller never had.
  const reportedMax = Math.max(0, max);
  const divisor = reportedMax > 0 ? reportedMax : 1;
  const clamped = Math.max(0, Math.min(reportedMax, value));
  const percent = (clamped / divisor) * 100;
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <div className="flex justify-between gap-3">
        <span className="font-mono text-label-sm tracking-label-sm text-dim uppercase">
          {label}
        </span>
        {valueLabel !== undefined && (
          <span className="font-mono text-copy-3xs font-bold tabular-nums text-hi">
            {valueLabel}
          </span>
        )}
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={reportedMax}
        className="flex h-1.5 border border-hairline bg-raised"
      >
        <div
          className={FILLS[tone]}
          style={{ width: `${percent}%` }}
          aria-hidden="true"
        />
      </div>
    </div>
  );
}
