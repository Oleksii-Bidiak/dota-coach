import {
  DotaClientError,
  mapStratzMatch,
  mapStratzMatchFacts,
} from "@dotacoach/dota-client";

import { BudgetExhaustedError } from "../budget/callBudget";
import { ingestFullHistory, type HistoryDeps } from "../services/history";
import type { CorpusStore } from "./corpusStore";
import { MaxCallsReachedError } from "./meteredFetch";

/**
 * Dev-corpus ingest (SPEC-0004), cohort "account": page a player's ranked
 * history, then fetch and cache the full match payload of every game that
 * isn't cached yet. Matches are immutable, so a cached one is never re-fetched
 * and a re-run costs zero vendor calls — which is also what makes an
 * interrupted run resumable.
 *
 * Cohorts "public" / "high-mmr" are P1 (ADR-0008) and land here later; their
 * id discovery needs live-verified OpenDota endpoints first.
 */
export interface CorpusIngestDeps extends HistoryDeps {
  corpus: CorpusStore;
  log: (message: string) => void;
  /**
   * Called on the same tick the run already logs progress on (every 25
   * fetches). The CLI leaves it unset; the operator console uses it to
   * advance the run row, so progress is observable without a second
   * mechanism running alongside the first (SPEC-0011).
   */
  onProgress?: (summary: CorpusRunSummary) => void;
}

export interface AccountIngestRequest {
  steamAccountId: number;
  /** Print the plan, spend nothing. */
  dryRun?: boolean;
}

export interface CorpusRunSummary {
  cohort: string;
  /** Match ids the cohort resolved to (0 in a dry run with an empty cache). */
  discovered: number;
  alreadyCached: number;
  fetched: number;
  /** Payloads the vendor refused or that failed validation — never stored. */
  skipped: number;
  stoppedEarly?: "max-calls" | "budget" | "rate-limit";
}

/** The cohort label a player's history is stored under. */
export function accountCohort(steamAccountId: number): string {
  return `account:${steamAccountId}`;
}

export async function ingestAccountCohort(
  deps: CorpusIngestDeps,
  request: AccountIngestRequest,
): Promise<CorpusRunSummary> {
  const { steamAccountId } = request;
  const cohort = accountCohort(steamAccountId);
  const summary: CorpusRunSummary = {
    cohort,
    discovered: 0,
    alreadyCached: 0,
    fetched: 0,
    skipped: 0,
  };

  let matchIds: number[];
  try {
    matchIds =
      request.dryRun === true
        ? await knownMatchIds(deps, steamAccountId)
        : await ingestFullHistory(deps, steamAccountId);
  } catch (error) {
    return stopOrThrow(error, summary, deps);
  }
  summary.discovered = matchIds.length;

  const cached = await deps.cache.hasMatches(matchIds);
  summary.alreadyCached = cached.size;

  if (request.dryRun === true) {
    deps.log(
      `dry run — ${matchIds.length} ranked games known from the cache, ${matchIds.length - cached.size} of them without a stored payload.`,
    );
    deps.log(
      `estimate: ~${matchIds.length - cached.size} match calls + history paging (1 call per 100 games). No calls were made.`,
    );
    return summary;
  }

  // Provenance for what is already collected (by a report, by an earlier run)
  // costs no vendor calls, so it is written FIRST: a run that stops at its call
  // ceiling must still leave every cached match labelled, not just the ones it
  // happened to reach.
  for (const matchId of matchIds) {
    if (cached.has(matchId)) await deps.corpus.label(matchId, cohort);
  }

  for (const matchId of matchIds) {
    if (cached.has(matchId)) continue;
    try {
      const raw = await deps.dotaClient.fetchMatchRaw(matchId);
      // Validate before it lands in the cache: a drifted payload is skipped and
      // counted, never half-stored and never patched up (SPEC-0004 rule 3).
      mapStratzMatch(raw);
      await deps.cache.putMatch(matchId, raw);
      await deps.corpus.label(matchId, cohort);
      summary.fetched += 1;
      if (summary.fetched % 25 === 0) {
        deps.log(
          `… ${summary.fetched} fetched, ${matchIds.length - cached.size - summary.fetched} to go`,
        );
        deps.onProgress?.(summary);
      }
    } catch (error) {
      if (error instanceof DotaClientError) {
        // One bad match must not end the run — skip it, count it, keep going.
        deps.log(`skipped match ${matchId}: ${error.message}`);
        summary.skipped += 1;
        continue;
      }
      return stopOrThrow(error, summary, deps);
    }
  }
  return summary;
}

/**
 * A run that hits its call ceiling or the daily budget stops cleanly: whatever
 * was stored stays stored, and the next run resumes from there. Anything else
 * is a real error and must surface.
 */
function stopOrThrow(
  error: unknown,
  summary: CorpusRunSummary,
  deps: CorpusIngestDeps,
): CorpusRunSummary {
  if (error instanceof MaxCallsReachedError) {
    deps.log(error.message);
    return { ...summary, stoppedEarly: "max-calls" };
  }
  if (error instanceof BudgetExhaustedError) {
    deps.log(error.message);
    return { ...summary, stoppedEarly: "budget" };
  }
  throw error;
}

/**
 * Match ids already known from cached history summaries — costs no calls, so a
 * dry run can print a real plan without paging the vendor. Far above any
 * plausible ranked history, which is the point: read all of it.
 */
const CACHED_HISTORY_SCAN = 10_000;

async function knownMatchIds(
  deps: CorpusIngestDeps,
  steamAccountId: number,
): Promise<number[]> {
  const rows = await deps.cache.getPlayerSummaries(
    steamAccountId,
    CACHED_HISTORY_SCAN,
  );
  return rows.map((raw) => mapStratzMatchFacts(raw).matchId);
}
