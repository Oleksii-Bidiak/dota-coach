import { and, desc, eq, lt } from "drizzle-orm";

import type { createDb } from "../db";
import { ingestRuns } from "../db/schema";
import type { CorpusRunSummary } from "./ingest";

/**
 * Persistence for corpus ingest runs (SPEC-0011). A run outlives the request
 * that started it and can outlive the process, so its state lives in a row
 * rather than in memory.
 */

export type RunStatus = "running" | "done" | "failed" | "stopped";

/**
 * What the run was doing. The two kinds share this table AND its lock on
 * purpose (SPEC-0036 §c.1): they contend for the same free-tier quota, so a
 * second lock would defeat the one that exists.
 */
export type RunKind = "ingest" | "capture";

export interface IngestRun {
  id: string;
  cohort: string;
  kind: RunKind;
  requested: number | null;
  status: RunStatus;
  discovered: number;
  alreadyCached: number;
  fetched: number;
  skipped: number;
  callsSpent: number;
  stoppedEarly: string | null;
  /** Structured outcome a capture drain needs; null on ingest runs. */
  summary: unknown;
  error: string | null;
  startedAt: Date;
  heartbeatAt: Date;
  finishedAt: Date | null;
}

/** Raised when the single-flight index refuses a second active run. */
export class RunInProgressError extends Error {
  constructor(readonly activeRunId: string) {
    super(
      `An ingest run is already active (${activeRunId}) — one at a time, because concurrent runs contend for the same free-tier quota`,
    );
    this.name = "RunInProgressError";
  }
}

/**
 * A run whose heartbeat is older than this is assumed dead. The ingest ticks
 * every 25 fetches; at the 1.5s pace that is well under a minute, so five
 * minutes is generous rather than twitchy. Without a sweep, one crashed
 * process would hold the single-flight lock forever.
 */
export const STALE_AFTER_MS = 5 * 60 * 1000;

export interface IngestRunStore {
  /** Inserts a `running` row, or throws {@link RunInProgressError}. */
  start(
    cohort: string,
    requested: number | undefined,
    kind?: RunKind,
  ): Promise<IngestRun>;
  /** Advances counters and the heartbeat mid-run; a no-op for a finished run. */
  heartbeat(runId: string, progress: Partial<CorpusRunSummary>): Promise<void>;
  finish(
    runId: string,
    outcome: {
      status: Exclude<RunStatus, "running">;
      summary?: CorpusRunSummary;
      callsSpent?: number;
      /** Structured detail the four counters cannot hold (a capture drain). */
      detail?: unknown;
      error?: string;
    },
  ): Promise<void>;
  get(runId: string): Promise<IngestRun | undefined>;
  recent(limit: number): Promise<IngestRun[]>;
  /**
   * Marks abandoned `running` rows failed and returns how many. Called before
   * every start and every read, so a dead run cannot block the next one.
   */
  sweepStale(): Promise<number>;
}

/** Postgres unique-violation, however deeply the driver stack wrapped it. */
function isUniqueViolation(error: unknown): boolean {
  const code = (value: unknown): unknown =>
    typeof value === "object" && value !== null && "code" in value
      ? (value as { code: unknown }).code
      : undefined;
  const cause =
    typeof error === "object" && error !== null && "cause" in error
      ? (error as { cause: unknown }).cause
      : undefined;
  return code(error) === "23505" || code(cause) === "23505";
}

/** Postgres adapter. The row is the lock; the index does the enforcing. */
export function createPostgresIngestRunStore(
  db: ReturnType<typeof createDb>,
  now: () => number = () => Date.now(),
): IngestRunStore {
  const store: IngestRunStore = {
    async start(cohort, requested, kind = "ingest") {
      await store.sweepStale();
      try {
        const rows = await db
          .insert(ingestRuns)
          .values({
            cohort,
            kind,
            requested: requested ?? null,
            status: "running",
            // Written from the injected clock rather than left to the column
            // default: staleness compares a stored timestamp against `now()`,
            // and two different clocks writing and reading it is how a live
            // run gets buried as dead.
            startedAt: new Date(now()),
            heartbeatAt: new Date(now()),
          })
          .returning();
        return rows[0] as IngestRun;
      } catch (error) {
        // 23505 is the partial unique index refusing a second active run —
        // the only way this insert legitimately fails. Drizzle wraps the
        // driver error, so the code can be one level down in `cause`.
        if (isUniqueViolation(error)) {
          const active = await db
            .select()
            .from(ingestRuns)
            .where(eq(ingestRuns.status, "running"))
            .limit(1);
          throw new RunInProgressError(active[0]?.id ?? "unknown");
        }
        throw error;
      }
    },

    async heartbeat(runId, progress) {
      await db
        .update(ingestRuns)
        .set({
          ...(progress.discovered === undefined
            ? {}
            : { discovered: progress.discovered }),
          ...(progress.alreadyCached === undefined
            ? {}
            : { alreadyCached: progress.alreadyCached }),
          ...(progress.fetched === undefined
            ? {}
            : { fetched: progress.fetched }),
          ...(progress.skipped === undefined
            ? {}
            : { skipped: progress.skipped }),
          heartbeatAt: new Date(now()),
        })
        // Only while running: a late tick must not resurrect a finished run.
        .where(and(eq(ingestRuns.id, runId), eq(ingestRuns.status, "running")));
    },

    async finish(runId, outcome) {
      await db
        .update(ingestRuns)
        .set({
          status: outcome.status,
          ...(outcome.summary === undefined
            ? {}
            : {
                discovered: outcome.summary.discovered,
                alreadyCached: outcome.summary.alreadyCached,
                fetched: outcome.summary.fetched,
                skipped: outcome.summary.skipped,
                stoppedEarly: outcome.summary.stoppedEarly ?? null,
              }),
          ...(outcome.callsSpent === undefined
            ? {}
            : { callsSpent: outcome.callsSpent }),
          ...(outcome.detail === undefined ? {} : { summary: outcome.detail }),
          error: outcome.error ?? null,
          heartbeatAt: new Date(now()),
          finishedAt: new Date(now()),
        })
        .where(eq(ingestRuns.id, runId));
    },

    async get(runId) {
      await store.sweepStale();
      const rows = await db
        .select()
        .from(ingestRuns)
        .where(eq(ingestRuns.id, runId))
        .limit(1);
      return rows[0] as IngestRun | undefined;
    },

    async recent(limit) {
      await store.sweepStale();
      const rows = await db
        .select()
        .from(ingestRuns)
        .orderBy(desc(ingestRuns.startedAt))
        .limit(limit);
      return rows as IngestRun[];
    },

    async sweepStale() {
      const cutoff = new Date(now() - STALE_AFTER_MS);
      const rows = await db
        .update(ingestRuns)
        .set({
          status: "failed",
          error: "process died — no heartbeat",
          finishedAt: new Date(now()),
        })
        .where(
          and(
            eq(ingestRuns.status, "running"),
            lt(ingestRuns.heartbeatAt, cutoff),
          ),
        )
        .returning({ id: ingestRuns.id });
      return rows.length;
    },
  };
  return store;
}
