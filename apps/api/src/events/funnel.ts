/**
 * Closed-beta funnel over the event log (SPEC-0008). Pure aggregation —
 * `beta:stats` feeds it DB rows; tests feed it fixtures. No I/O here.
 */

export interface FunnelEventRow {
  steamAccountId: number;
  type: string;
  payload: Record<string, unknown>;
  createdAt: Date;
}

export interface AccountFunnel {
  steamAccountId: number;
  firstSeen: Date;
  lastSeen: Date;
  sessions: number;
  /** report_generated with stored=false — the pipeline actually ran. */
  reportsNew: number;
  /** report_generated with stored=true — a re-view of a stored report. */
  reportsStored: number;
  focusesSet: number;
  periodReports: number;
  progressViews: number;
  /** Reconstruction sets served (SPEC-0072; continues the freeze-frame slot). */
  reconstructionViews: number;
  feedback: number;
  /** ≥1 report_generated (SPEC-0008). */
  activated: boolean;
  /** Any event 6h < Δ ≤ 48h after the account's first event (SPEC-0008). */
  returnedWithin48h: boolean;
}

export interface FunnelTotals {
  accounts: number;
  activated: number;
  returnedWithin48h: number;
  feedback: number;
}

/** "Came back" means a gap past the same sitting but within two days. */
const RETURN_MIN_GAP_MS = 6 * 60 * 60 * 1000;
const RETURN_MAX_GAP_MS = 48 * 60 * 60 * 1000;

export function computeFunnel(rows: FunnelEventRow[]): {
  accounts: AccountFunnel[];
  totals: FunnelTotals;
} {
  const byAccount = new Map<number, FunnelEventRow[]>();
  for (const row of rows) {
    const list = byAccount.get(row.steamAccountId) ?? [];
    list.push(row);
    byAccount.set(row.steamAccountId, list);
  }

  const accounts = [...byAccount.entries()]
    .map(([steamAccountId, events]) => aggregate(steamAccountId, events))
    .sort((a, b) => a.firstSeen.getTime() - b.firstSeen.getTime());

  return {
    accounts,
    totals: {
      accounts: accounts.length,
      activated: accounts.filter((a) => a.activated).length,
      returnedWithin48h: accounts.filter((a) => a.returnedWithin48h).length,
      feedback: accounts.reduce((sum, a) => sum + a.feedback, 0),
    },
  };
}

function aggregate(
  steamAccountId: number,
  events: FunnelEventRow[],
): AccountFunnel {
  const times = events.map((e) => e.createdAt.getTime());
  const firstMs = Math.min(...times);
  const count = (type: string): number =>
    events.filter((e) => e.type === type).length;
  const reports = events.filter((e) => e.type === "report_generated");

  return {
    steamAccountId,
    firstSeen: new Date(firstMs),
    lastSeen: new Date(Math.max(...times)),
    sessions: count("session_created"),
    reportsNew: reports.filter((e) => e.payload["stored"] !== true).length,
    reportsStored: reports.filter((e) => e.payload["stored"] === true).length,
    focusesSet: reports.filter((e) => e.payload["hasFocus"] === true).length,
    periodReports: count("period_report_generated"),
    progressViews: count("progress_viewed"),
    reconstructionViews: count("reconstruction_viewed"),
    feedback: count("feedback_submitted"),
    activated: reports.length > 0,
    returnedWithin48h: times.some((t) => {
      const gap = t - firstMs;
      return gap > RETURN_MIN_GAP_MS && gap <= RETURN_MAX_GAP_MS;
    }),
  };
}
