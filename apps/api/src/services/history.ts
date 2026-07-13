import { matchFactsEnrichment, type MatchFacts } from "@dotacoach/core";
import {
  DotaClientError,
  mapStratzMatch,
  mapStratzMatchFacts,
} from "@dotacoach/dota-client";

import type { ReportDeps } from "./deps";

/**
 * Shared ranked-history plumbing for the cross-match features (SPEC-0002
 * period analysis, SPEC-0006 progress, SPEC-0004 corpus ingest). Every vendor
 * call here is sequential and goes through the daily budget — bulk history
 * must never burst-parallel against a free API.
 */

/**
 * What history paging needs. Narrower than {@link ReportDeps} so the operator
 * CLI (SPEC-0004) can page a history without constructing a report store.
 */
export type HistoryDeps = Pick<ReportDeps, "dotaClient" | "cache" | "warn">;

/** STRATZ caps `take` at 100 — one page = one vendor call. */
const PAGE_SIZE = 100;

/**
 * Pages the player's ranked history into the cache. Summary rows are immutable
 * and written first-write-wins, so a re-ingest is idempotent and only adds the
 * games played since last time.
 */
export async function ingestHistory(
  deps: HistoryDeps,
  steamAccountId: number,
  historySize: number,
): Promise<void> {
  for (let skip = 0; skip < historySize; skip += PAGE_SIZE) {
    const take = Math.min(PAGE_SIZE, historySize - skip);
    const rows = await deps.dotaClient.fetchPlayerMatchHistoryRaw(
      steamAccountId,
      { take, skip },
    );
    // Validate each row before it becomes a cached fact source; a drifted row
    // must fail here, not corrupt future reads.
    await deps.cache.putPlayerSummaries(
      steamAccountId,
      rows.map((raw) => ({ matchId: mapStratzMatchFacts(raw).matchId, raw })),
    );
    if (rows.length < take) break; // end of the player's ranked history
  }
}

/**
 * Pages the player's WHOLE ranked history into the cache and returns every
 * match id, newest first (SPEC-0004 cohort "account"). Unlike
 * {@link ingestHistory} the size isn't known upfront — paging stops on the
 * first short page. One page = one vendor call, sequential and budgeted.
 */
export async function ingestFullHistory(
  deps: HistoryDeps,
  steamAccountId: number,
): Promise<number[]> {
  const matchIds: number[] = [];
  for (let skip = 0; ; skip += PAGE_SIZE) {
    const rows = await deps.dotaClient.fetchPlayerMatchHistoryRaw(
      steamAccountId,
      { take: PAGE_SIZE, skip },
    );
    const summaries = rows.map((raw) => ({
      matchId: mapStratzMatchFacts(raw).matchId,
      raw,
    }));
    await deps.cache.putPlayerSummaries(steamAccountId, summaries);
    matchIds.push(...summaries.map((summary) => summary.matchId));
    if (rows.length < PAGE_SIZE) return matchIds;
  }
}

/** Cached summary rows → MatchFacts, newest first. */
export async function readHistoryFacts(
  deps: HistoryDeps,
  steamAccountId: number,
  historySize: number,
): Promise<MatchFacts[]> {
  const rows = await deps.cache.getPlayerSummaries(steamAccountId, historySize);
  return rows.map((row) => mapStratzMatchFacts(row));
}

/**
 * Merges deep-payload metrics (cs@10, kill participation, laning deaths) into
 * the facts `select` picks out. Cache-first and sequential; any vendor failure
 * degrades that match's enrichment instead of failing the caller.
 */
export async function enrichFacts(
  deps: HistoryDeps,
  steamAccountId: number,
  facts: MatchFacts[],
  select: (facts: MatchFacts) => boolean,
): Promise<MatchFacts[]> {
  const enriched: MatchFacts[] = [];
  for (const fact of facts) {
    if (!select(fact)) {
      enriched.push(fact);
      continue;
    }
    try {
      let raw = await deps.cache.getMatch(fact.matchId);
      if (raw === undefined) {
        raw = await deps.dotaClient.fetchMatchRaw(fact.matchId);
        await deps.cache.putMatch(fact.matchId, raw);
      }
      enriched.push({
        ...fact,
        ...matchFactsEnrichment(mapStratzMatch(raw), steamAccountId),
      });
    } catch (error) {
      if (error instanceof DotaClientError) {
        deps.warn?.(
          `deep enrichment unavailable for match ${fact.matchId}: ${error.message} — metric falls back to summary data`,
        );
        enriched.push(fact);
        continue;
      }
      throw error;
    }
  }
  return enriched;
}
