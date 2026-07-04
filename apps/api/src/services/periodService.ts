import {
  analyzePeriod,
  matchFactsEnrichment,
  MIN_HISTORY_GAMES,
  type MatchFacts,
  type PeriodReport,
} from "@dotacoach/core";
import {
  DotaClientError,
  mapStratzMatch,
  mapStratzMatchFacts,
} from "@dotacoach/dota-client";

import type { ReportDeps } from "./reportService";

/** STRATZ caps `take` at 100 — one page = one vendor call. */
const PAGE_SIZE = 100;

export interface PeriodRequest {
  steamAccountId: number;
  /** Ranked matches to consider, newest first. */
  historySize: number;
  /** Force a re-ingest even when the cache already satisfies the request. */
  refresh?: boolean;
  /** Player wall-clock offset for the night-games split (minutes vs UTC). */
  timezoneOffsetMinutes?: number;
}

/**
 * SPEC-0002 pipeline: cached raw summaries → MatchFacts → analyzePeriod →
 * deep-enrich the two chosen windows → final report. Repeat analysis of an
 * ingested player costs zero vendor calls; `refresh` re-pages the history
 * (immutable rows make re-ingest idempotent).
 */
export async function generatePeriodReport(
  deps: ReportDeps,
  request: PeriodRequest,
): Promise<PeriodReport> {
  const { steamAccountId, historySize } = request;

  let rawRows = await deps.cache.getPlayerSummaries(
    steamAccountId,
    historySize,
  );
  // By design, a larger historySize alone does NOT top up an already-usable
  // cache — that keeps repeats at zero vendor calls; `refresh` re-pages.
  if (rawRows.length < MIN_HISTORY_GAMES || request.refresh === true) {
    await ingestHistory(deps, steamAccountId, historySize);
    rawRows = await deps.cache.getPlayerSummaries(steamAccountId, historySize);
  }

  const facts = rawRows.map((row) => mapStratzMatchFacts(row));
  const options = { timezoneOffsetMinutes: request.timezoneOffsetMinutes };

  // Pass 1 chooses the windows; window choice depends only on win/loss order,
  // so enriching the window matches cannot move the windows in pass 2.
  const draft = analyzePeriod(steamAccountId, facts, options);
  const enriched = await enrichWindows(deps, steamAccountId, facts, [
    [draft.best.startDateTime, draft.best.endDateTime],
    [draft.worst.startDateTime, draft.worst.endDateTime],
  ]);
  return analyzePeriod(steamAccountId, enriched, options);
}

async function ingestHistory(
  deps: ReportDeps,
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
 * Deep-fetches the matches inside the chosen windows (≤ 2 windows × window
 * size calls on a cold cache; cached forever after) and merges cs@10 / kill
 * participation into their facts. Any vendor failure degrades that match's
 * enrichment instead of failing the report.
 */
async function enrichWindows(
  deps: ReportDeps,
  steamAccountId: number,
  facts: MatchFacts[],
  ranges: [number, number][],
): Promise<MatchFacts[]> {
  const inWindows = (f: MatchFacts): boolean =>
    ranges.some(
      ([from, to]) => f.startDateTime >= from && f.startDateTime <= to,
    );

  // Sequential on purpose: up to ~40 cold fetches must not burst-parallel
  // into the vendor's per-second limit (quota is a shared resource).
  const enriched: MatchFacts[] = [];
  for (const fact of facts) {
    if (!inWindows(fact)) {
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
          `deep enrichment unavailable for match ${fact.matchId}: ${error.message} — factor falls back to summary data`,
        );
        enriched.push(fact);
        continue;
      }
      throw error;
    }
  }
  return enriched;
}
