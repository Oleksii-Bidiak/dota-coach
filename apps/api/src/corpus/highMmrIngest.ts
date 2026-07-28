import { bracketFromRankTier } from "@dotacoach/core";
import {
  DotaClientError,
  mapStratzMatch,
  mapStratzMatchFacts,
  type LeaderboardDivision,
  type LeaderboardSource,
} from "@dotacoach/dota-client";

import { BudgetExhaustedError } from "../budget/callBudget";
import type { CorpusIngestDeps, CorpusRunSummary } from "./ingest";
import { MaxCallsReachedError } from "./meteredFetch";

/**
 * Dev-corpus ingest (SPEC-0004), cohort "high-mmr": the etalon of how much
 * stronger players play the same heroes.
 *
 * Ids come from the STRATZ Immortal ladder, because nothing else can supply
 * them — OpenDota's public feed clamps at Divine 5 and STRATZ has no
 * bracket-filtered match feed (both live-verified 2026-07-27, recorded in
 * query-patterns.md). The ladder gives PLAYERS; their ranked history gives
 * match ids.
 *
 * Every candidate is verified per match rather than trusted: a top-ladder
 * player queued with lower-calibrated teammates produces a lobby that is not
 * Immortal, and filing that under "high-mmr" would quietly poison every
 * threshold tuned against the cohort.
 */
export const HIGH_MMR_COHORT = "high-mmr";

/** Cohort (c) needs the ladder port on top of the usual ingest dependencies. */
export interface HighMmrIngestDeps extends CorpusIngestDeps {
  dotaClient: CorpusIngestDeps["dotaClient"] & LeaderboardSource;
}

/** Ladder regions read in order until enough ids are found. */
const DIVISIONS: readonly LeaderboardDivision[] = [
  "EUROPE",
  "AMERICAS",
  "SE_ASIA",
  "CHINA",
];

/** STRATZ history page size (its own cap). */
const HISTORY_PAGE = 100;

/** History pages read per ladder player before moving to the next one. */
const MAX_PAGES_PER_PLAYER = 3;

export interface HighMmrIngestRequest {
  count: number;
  dryRun?: boolean;
}

export async function ingestHighMmrCohort(
  deps: HighMmrIngestDeps,
  request: HighMmrIngestRequest,
): Promise<CorpusRunSummary> {
  const summary: CorpusRunSummary = {
    cohort: HIGH_MMR_COHORT,
    discovered: 0,
    alreadyCached: 0,
    fetched: 0,
    skipped: 0,
  };

  if (request.dryRun === true) {
    deps.log(
      `dry run — would read the Immortal ladder (${DIVISIONS.length} regions available) and page ladder players' ranked history for ${request.count} matches.`,
    );
    deps.log(
      `estimate: ~1 leaderboard call + ~${Math.ceil(request.count / HISTORY_PAGE)} history pages + up to ${request.count} match calls. No calls were made.`,
    );
    return summary;
  }

  let ids: number[];
  try {
    ids = await discoverImmortalMatchIds(deps, request.count);
  } catch (error) {
    return stopOrThrow(error, summary, deps);
  }
  summary.discovered = ids.length;
  deps.log(`${ids.length} Immortal-verified match ids discovered`);

  const cached = await deps.cache.hasMatches(ids);
  summary.alreadyCached = cached.size;
  for (const matchId of ids) {
    if (cached.has(matchId)) await deps.corpus.label(matchId, HIGH_MMR_COHORT);
  }

  for (const matchId of ids) {
    if (cached.has(matchId)) continue;
    try {
      const raw = await deps.dotaClient.fetchMatchRaw(matchId);
      mapStratzMatch(raw);
      await deps.cache.putMatch(matchId, raw);
      await deps.corpus.label(matchId, HIGH_MMR_COHORT);
      summary.fetched += 1;
      if (summary.fetched % 25 === 0) {
        deps.log(`… ${summary.fetched} fetched`);
        deps.onProgress?.(summary);
      }
    } catch (error) {
      if (error instanceof DotaClientError) {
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
 * Walks ladder regions, then each ladder player's ranked history, keeping only
 * matches whose LOBBY average is Immortal. The lobby rank — not the ladder
 * membership — is what makes a match part of the etalon.
 */
async function discoverImmortalMatchIds(
  deps: HighMmrIngestDeps,
  wanted: number,
): Promise<number[]> {
  const ids = new Set<number>();
  let rejected = 0;

  for (const division of DIVISIONS) {
    if (ids.size >= wanted) break;
    const players = await deps.dotaClient.fetchLeaderboardPlayerIds(division);
    deps.log(`${division}: ${players.length} ladder players`);

    for (const steamAccountId of players) {
      if (ids.size >= wanted) break;
      for (let page = 0; page < MAX_PAGES_PER_PLAYER; page += 1) {
        if (ids.size >= wanted) break;
        const rows = await deps.dotaClient.fetchPlayerMatchHistoryRaw(
          steamAccountId,
          { take: HISTORY_PAGE, skip: page * HISTORY_PAGE },
        );
        if (rows.length === 0) break;
        for (const row of rows) {
          const facts = mapStratzMatchFacts(row);
          if (isImmortalLobby(row)) ids.add(facts.matchId);
          else rejected += 1;
        }
      }
    }
  }

  if (rejected > 0) {
    deps.log(
      `discarded ${rejected} ladder-player matches whose lobby average was below Immortal`,
    );
  }
  return [...ids].slice(0, wanted);
}

/**
 * The lobby's average rank tier, as carried by every history row. Null means
 * uncalibrated — treated as not-Immortal, never assumed.
 */
function isImmortalLobby(row: unknown): boolean {
  const rank = (row as { rank?: unknown } | null)?.rank;
  if (typeof rank !== "number") return false;
  return bracketFromRankTier(rank) === "immortal";
}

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
