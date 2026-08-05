/**
 * The disk ceiling for all DotaCoach data (SPEC-0037 ⚠ Q4).
 *
 * Built BEFORE the acquisition loop on purpose: the brake goes in before the
 * engine, so there is never a window in which downloads exist and the refusal
 * does not. The spec's wording is "refuses BEFORE downloading anything", and
 * the cheapest way to guarantee that is for the download code to be written
 * second.
 *
 * Pure assessment here, measurement in the adapter. The interesting logic —
 * which consumer to name, when to refuse — is then testable without a disk.
 */

export interface DataConsumer {
  /** Operator-facing name, e.g. "backups/". */
  name: string;
  bytes: number;
  /**
   * What to do about it, printed with the refusal. A ceiling that says "full"
   * without saying "prune this" makes the operator go looking, and the thing
   * they are most likely to delete in a hurry is the corpus.
   */
  remedy: string;
}

export interface DataBudgetReport {
  capBytes: number;
  usedBytes: number;
  /** Every consumer, largest first. */
  consumers: DataConsumer[];
  exceeded: boolean;
  /** The largest consumer — the one the refusal names. */
  worst?: DataConsumer;
}

export const GIGABYTE = 1024 ** 3;

export function assessDataBudget(
  capBytes: number,
  consumers: DataConsumer[],
): DataBudgetReport {
  const sorted = [...consumers].sort((a, b) => b.bytes - a.bytes);
  const usedBytes = sorted.reduce((sum, consumer) => sum + consumer.bytes, 0);
  return {
    capBytes,
    usedBytes,
    consumers: sorted,
    exceeded: usedBytes > capBytes,
    worst: sorted[0],
  };
}

/** Thrown instead of downloading. Typed so the CLI can exit non-zero cleanly. */
export class DataBudgetExceededError extends Error {
  constructor(readonly report: DataBudgetReport) {
    super(formatRefusal(report));
    this.name = "DataBudgetExceededError";
  }
}

/**
 * The gate an acquisition run passes through before its first download. Does
 * nothing when there is room — a guard that logged on every run would train
 * the operator to skim past the one line that matters.
 */
export function guardDataBudget(report: DataBudgetReport): void {
  if (report.exceeded) throw new DataBudgetExceededError(report);
}

export const formatBytes = (bytes: number): string =>
  bytes >= GIGABYTE
    ? `${(bytes / GIGABYTE).toFixed(2)} GB`
    : // A KB tier because MB granularity reports a real 1.1 kB file as "0 MB",
      // which reads as "nothing happened" in the one place it matters — the
      // backup prune listing what it deleted.
      bytes >= 1024 ** 2
      ? `${(bytes / 1024 ** 2).toFixed(0)} MB`
      : `${(bytes / 1024).toFixed(1)} KB`;

function formatRefusal(report: DataBudgetReport): string {
  const worst = report.worst;
  return (
    `DotaCoach data budget exceeded: ${formatBytes(report.usedBytes)} used of ` +
    `${formatBytes(report.capBytes)}. Nothing was downloaded.` +
    (worst === undefined
      ? ""
      : ` Largest consumer: ${worst.name} at ${formatBytes(worst.bytes)} — ${worst.remedy}`) +
    ` Raise DOTACOACH_DATA_BUDGET_GB only if the disk really has the room;` +
    ` there is no per-run override by design.`
  );
}
