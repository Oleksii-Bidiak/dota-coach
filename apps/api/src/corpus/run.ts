import {
  createOpenDotaClient,
  createStratzClient,
} from "@dotacoach/dota-client";

import {
  createBudgetedFetch,
  createPostgresCallBudget,
  type VendorCallBudget,
} from "../budget/callBudget";
import { createPostgresVendorCache } from "../cache/postgresVendorCache";
import { createDb } from "../db";
import { loadEnv, loadEnvFiles, vendorCaps } from "../env";
import type { HighMmrIngestDeps } from "./highMmrIngest";
import { createMeteredFetch, type MeteredFetch } from "./meteredFetch";
import { createPostgresCorpusStore } from "./postgresCorpusStore";
import type { PublicIngestDeps } from "./publicIngest";

/**
 * Wiring shared by the corpus operator scripts (SPEC-0004). Deliberately
 * separate from `server.ts`: the corpus is a dev tool, never an endpoint, and
 * it always runs against the real database (its whole job is to fill it).
 */

/**
 * Calls left untouched for interactive use, per the spec's budget etiquette —
 * the ingest must never leave the app unable to serve a report.
 */
export const BUDGET_SAFETY_FLOOR = 500;

/**
 * Ceiling on a single run (founder call 2026-07-14). STRATZ enforces
 * per-minute/hour limits on top of the daily quota, and we have not verified
 * them — a capped, paced run keeps a bulk ingest well clear of them and
 * finishes in under an hour. Re-run to continue; nothing is re-fetched.
 */
export const DEFAULT_RUN_CALL_CAP = 1500;

/** Pause between vendor calls in a bulk run (~40 calls/minute). */
export const THROTTLE_MS = 1500;

/**
 * OpenDota's free tier documents 60 calls/minute, but that budget is shared
 * with every other anonymous user and a bulk discovery run reads several
 * pages back-to-back — pacing at ~30/minute left headroom where 1100 ms did
 * not (a live run tripped the limit on 2026-07-27). Discovery is a handful of
 * calls per run, so the slower pace costs seconds, not minutes.
 */
export const OPENDOTA_THROTTLE_MS = 2000;

/** Discovery pages one run may read, across all bands. Generous by design. */
const OPENDOTA_RUN_CALL_CAP = 200;

export interface CorpusContext {
  /** Wide enough for every cohort: account, public (OpenDota) and high-mmr (ladder). */
  deps: PublicIngestDeps & HighMmrIngestDeps;
  /**
   * The same metered client instance `deps.dotaClient` holds, at its full
   * type — the playback capture (SPEC-0026) needs the `PlaybackSource` port
   * that the ingest deps interfaces deliberately do not carry.
   */
  stratz: ReturnType<typeof createStratzClient>;
  /** The context owns the connection; operator scripts that need to read the
   * corpus itself (which matches, which heroes) borrow it rather than opening
   * a second pool. */
  db: ReturnType<typeof createDb>;
  budget: VendorCallBudget;
  metered: MeteredFetch;
  maxCalls: number;
  close: () => Promise<void>;
}

/**
 * Builds the ingest context. Fails fast — before a single vendor call — when
 * the database or the token is missing, and when the remaining daily budget
 * cannot cover a useful run.
 */
export async function createCorpusContext(options: {
  maxCalls?: number;
  dryRun?: boolean;
  log: (message: string) => void;
}): Promise<CorpusContext> {
  loadEnvFiles();
  const env = loadEnv();
  if (env.DATABASE_URL === undefined) {
    throw new Error(
      "DATABASE_URL is not set — the corpus ingest fills the database, so it refuses to run without one",
    );
  }
  if (env.STRATZ_API_TOKEN === undefined) {
    throw new Error("STRATZ_API_TOKEN is not set — nothing to ingest with");
  }

  const db = createDb(env.DATABASE_URL);
  const budget = createPostgresCallBudget(db, vendorCaps(env));

  // STRATZ-only on purpose (SPEC-0036 §b): STRATZ is the vendor interactive
  // traffic needs, so it is the one the floor protects. The OpenDota cap is
  // purely protective — discovery spends a handful of calls per run and never
  // competes with a report.
  const spentToday = await budget.used("stratz");
  const headroom =
    env.STRATZ_DAILY_CALL_BUDGET - spentToday - BUDGET_SAFETY_FLOOR;
  // An explicit --max-calls raises the per-run ceiling, but not past the
  // interactive floor: a bulk job must never leave the app unable to serve a
  // report. Trimming is announced — a silently shortened run looks like a bug.
  const requested = options.maxCalls ?? DEFAULT_RUN_CALL_CAP;
  const maxCalls = Math.min(requested, headroom);
  if (options.dryRun !== true && maxCalls <= 0) {
    throw new Error(
      `Daily STRATZ budget is spent down to the ${BUDGET_SAFETY_FLOOR}-call interactive floor (${spentToday}/${env.STRATZ_DAILY_CALL_BUDGET} used) — no calls made. Resume after midnight UTC.`,
    );
  }
  if (maxCalls < requested) {
    options.log(
      `--max-calls ${requested} trimmed to ${maxCalls}: ${spentToday}/${env.STRATZ_DAILY_CALL_BUDGET} calls are spent today and ${BUDGET_SAFETY_FLOOR} stay reserved for interactive use.`,
    );
  }

  const metered = createMeteredFetch(
    createBudgetedFetch(fetch, budget, "stratz"),
    { maxCalls, throttleMs: THROTTLE_MS },
  );
  // Discovery is metered separately: OpenDota is a different free tier with
  // its own limits, and spending a STRATZ payload call on an id lookup would
  // make the run's ceiling mean two different things.
  const openDotaMetered = createMeteredFetch(
    createBudgetedFetch(fetch, budget, "opendota"),
    { maxCalls: OPENDOTA_RUN_CALL_CAP, throttleMs: OPENDOTA_THROTTLE_MS },
  );

  const stratz = createStratzClient(
    { stratzApiToken: env.STRATZ_API_TOKEN },
    { fetchImpl: metered.fetch },
  );

  return {
    deps: {
      dotaClient: stratz,
      openDota: createOpenDotaClient({ fetchImpl: openDotaMetered.fetch }),
      cache: createPostgresVendorCache(db),
      corpus: createPostgresCorpusStore(db),
      log: options.log,
      warn: options.log,
    },
    stratz,
    db,
    budget,
    metered,
    maxCalls,
    close: () => db.$client.end(),
  };
}
