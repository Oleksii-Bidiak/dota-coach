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

/** How deep the cached-summary scan reads. Same value the dry-run path uses. */
const CACHED_HISTORY_SCAN = 10_000;

/**
 * Pages the player's ranked history into the cache and returns every known
 * match id, newest first (SPEC-0004 cohort "account").
 *
 * **Paging stops at the first fully-cached page** (SPEC-0038 Stage B0). It used
 * to walk the whole history on every run, stopping only on a short page — 17
 * pages for a 1606-match account, EVERY drain run, re-fetching summaries
 * already in `player_match_summaries`. Measured: +23% on the weekly cadence,
 * +161% on a daily one, moving `MAX_ENTITLED` from 70 to 57 or 27. The
 * capacity formula never had a term for it.
 *
 * The stop is sound for the steady state because both orderings are
 * newest-first — the vendor's pages and `getPlayerSummaries` (id-descending) —
 * so a page whose every id is already cached means there is nothing newer left
 * to find.
 *
 * **The gap it leaves, pinned by a test rather than hidden:** a run that DIED
 * mid-history leaves exactly the newest pages cached, which is indistinguishable
 * from a complete history at page 0. The fast path stops there and will never
 * fill the hole underneath. The old brute-force walk healed that by accident,
 * at 17 calls per run forever. The repair is now explicit — `full: true`, wired
 * to `--full` on the ingest CLI — because an operator action is a better price
 * for a rare hole than a permanent background sweep nobody knew they were
 * paying for.
 *
 * The return value is deliberately UNCHANGED in shape: the cached ids are
 * unioned back in, so callers that use it to backfill missing match PAYLOADS
 * (`ingestAccountCohort` → `cache.hasMatches`) still see the whole history.
 * That backfill was the one real thing the re-paging bought, and it is kept
 * here at zero vendor cost — one DB read instead of 17 vendor calls.
 */
export async function ingestFullHistory(
  deps: HistoryDeps,
  steamAccountId: number,
  options: { full?: boolean } = {},
): Promise<number[]> {
  const cachedIds = (
    await deps.cache.getPlayerSummaries(steamAccountId, CACHED_HISTORY_SCAN)
  ).map((raw) => mapStratzMatchFacts(raw).matchId);
  const cached = new Set(cachedIds);

  const discovered: number[] = [];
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
    discovered.push(...summaries.map((summary) => summary.matchId));
    if (rows.length < PAGE_SIZE) break; // end of the player's ranked history
    if (
      options.full !== true &&
      summaries.every((summary) => cached.has(summary.matchId))
    ) {
      break;
    }
  }
  // Newest first survives the union: `discovered` leads and dedupe keeps the
  // first occurrence of each id.
  return [...new Set([...discovered, ...cachedIds])];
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
