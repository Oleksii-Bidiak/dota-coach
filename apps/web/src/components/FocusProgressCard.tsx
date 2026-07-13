import { describeFocusProgress, type FocusProgress } from "@dotacoach/core";

const VERDICT_STYLES: Record<FocusProgress["verdict"], string> = {
  holding: "bg-emerald-900 text-emerald-300",
  "not-holding": "bg-amber-950 text-amber-300",
  "insufficient-data": "bg-slate-800 text-slate-400",
};

const VERDICT_LABELS: Record<FocusProgress["verdict"], string> = {
  holding: "тримаєш",
  "not-holding": "поки ні",
  "insufficient-data": "замало ігор",
};

/**
 * Follow-through on the focus the previous report set (SPEC-0006). Status, not
 * new advice — the sentence comes from core, which states the numbers and their
 * sample size and never credits the focus for the movement.
 */
export function FocusProgressCard({ progress }: { progress: FocusProgress }) {
  return (
    <aside className="rounded-lg border border-slate-700 bg-slate-900/50 p-4">
      <div className="flex items-center gap-2">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
          Минулий фокус
        </h3>
        <span
          className={`rounded px-2 py-0.5 text-xs font-semibold ${VERDICT_STYLES[progress.verdict]}`}
        >
          {VERDICT_LABELS[progress.verdict]}
        </span>
      </div>
      <p className="mt-1 text-slate-200">{describeFocusProgress(progress)}</p>
      {progress.dataCoverage !== undefined && (
        <p className="mt-1 text-sm text-slate-500">{progress.dataCoverage}</p>
      )}
    </aside>
  );
}
