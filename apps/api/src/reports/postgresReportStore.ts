import type { StoredReportPayload } from "./reportStore";
import { and, desc, eq, lt, sql } from "drizzle-orm";

import type { createDb } from "../db";
import { reports } from "../db/schema";
import type { ReportStore, StoredReport } from "./reportStore";

/** Postgres adapter for the report store (SPEC-0006) — append-only, never updated. */
export function createPostgresReportStore(
  db: ReturnType<typeof createDb>,
): ReportStore {
  const toStored = (row: typeof reports.$inferSelect): StoredReport => ({
    id: row.id,
    steamAccountId: row.steamAccountId,
    matchId: row.matchId,
    // jsonb round-trips as `unknown`; the row was written from a report payload
    // (legacy rendered or SPEC-0031 structured) and is served back verbatim —
    // persistence must not reshape it; RENDERING happens in the service.
    report: row.report as StoredReportPayload,
    createdAt: row.createdAt,
  });

  return {
    async getLatestForMatch(steamAccountId, matchId) {
      const rows = await db
        .select()
        .from(reports)
        .where(
          and(
            eq(reports.steamAccountId, steamAccountId),
            eq(reports.matchId, matchId),
          ),
        )
        .orderBy(desc(reports.createdAt))
        .limit(1);
      return rows[0] === undefined ? undefined : toStored(rows[0]);
    },

    async insert(steamAccountId, matchId, report) {
      const rows = await db
        .insert(reports)
        .values({ steamAccountId, matchId, report })
        .returning();
      return toStored(rows[0]!);
    },

    async getLatestWithFocus(steamAccountId, beforeMatchId) {
      const rows = await db
        .select()
        .from(reports)
        .where(
          and(
            eq(reports.steamAccountId, steamAccountId),
            // A report without a focus tracks nothing (SPEC-0003 allows none).
            // Tested against the type, not `is not null`: an absent key gives
            // SQL NULL, but a literal JSON `null` would NOT — and would sneak a
            // focus-less report in as the one being tracked.
            sql`jsonb_typeof(${reports.report} -> 'focus') = 'object'`,
            beforeMatchId === undefined
              ? undefined
              : lt(reports.matchId, beforeMatchId),
          ),
        )
        .orderBy(desc(reports.matchId), desc(reports.createdAt))
        .limit(1);
      return rows[0] === undefined ? undefined : toStored(rows[0]);
    },
  };
}
