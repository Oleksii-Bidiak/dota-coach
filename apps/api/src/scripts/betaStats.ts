import { createDb } from "../db";
import { events } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";
import { computeFunnel, type FunnelEventRow } from "../events/funnel";

/**
 * `pnpm beta:stats` — the closed-beta funnel (SPEC-0008): one row per tester
 * account plus totals. Reads the events table only; 0 vendor calls.
 */
const log = (message: string): void => {
  console.log(message);
};

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  throw new Error("DATABASE_URL is not set — the event log lives in Postgres");
}
const db = createDb(env.DATABASE_URL);

try {
  const rows: FunnelEventRow[] = (await db.select().from(events)).map(
    (row) => ({
      steamAccountId: row.steamAccountId,
      type: row.type,
      payload: row.payload as Record<string, unknown>,
      createdAt: row.createdAt,
    }),
  );
  const { accounts, totals } = computeFunnel(rows);

  log("Closed-beta funnel (per account)");
  if (accounts.length === 0) {
    log("  no events yet — the log fills as testers use the app");
  }
  const day = (date: Date): string => date.toISOString().slice(0, 16);
  for (const a of accounts) {
    log(
      `  ${String(a.steamAccountId).padEnd(12)} first ${day(a.firstSeen)}  last ${day(a.lastSeen)}  ` +
        `sessions ${a.sessions}  reports ${a.reportsNew}+${a.reportsStored} stored  ` +
        `focuses ${a.focusesSet}  period ${a.periodReports}  progress ${a.progressViews}  ` +
        `reconstructions ${a.reconstructionViews}  ` +
        `feedback ${a.feedback}  activated ${a.activated ? "yes" : "no"}  ` +
        `returned<48h ${a.returnedWithin48h ? "yes" : "no"}`,
    );
  }
  log(
    `\nTotals: ${totals.accounts} accounts · ${totals.activated} activated · ` +
      `${totals.returnedWithin48h} returned within 48h · ${totals.feedback} feedback messages`,
  );

  const feedbackRows = rows
    .filter((row) => row.type === "feedback_submitted")
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  if (feedbackRows.length > 0) {
    log("\nFeedback (oldest first)");
    for (const row of feedbackRows) {
      log(
        `  [${day(row.createdAt)}] ${row.steamAccountId}: ${String(row.payload["text"] ?? "")}`,
      );
    }
  }
} finally {
  await db.$client.end();
}
