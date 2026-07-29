import {
  analyzePeriod,
  MIN_HISTORY_GAMES,
  type Locale,
  type MatchFacts,
  type PeriodReport,
} from "@dotacoach/core";

import {
  enrichFacts,
  ingestHistory,
  readHistoryFacts,
  type HistoryDeps,
} from "./history";

export interface PeriodRequest {
  steamAccountId: number;
  /** Ranked matches to consider, newest first. */
  historySize: number;
  /** Force a re-ingest even when the cache already satisfies the request. */
  refresh?: boolean;
  /** Player wall-clock offset for the night-games split (minutes vs UTC). */
  timezoneOffsetMinutes?: number;
  /** Language of every rendered string (SPEC-0007); absent = "en". */
  locale?: Locale;
}

/**
 * SPEC-0002 pipeline: cached raw summaries → MatchFacts → analyzePeriod →
 * deep-enrich the two chosen windows → final report. Repeat analysis of an
 * ingested player costs zero vendor calls; `refresh` re-pages the history
 * (immutable rows make re-ingest idempotent).
 *
 * Takes {@link HistoryDeps}, not the full `ReportDeps`: nothing here persists a
 * report, and the narrower type is what lets an offline script measure this
 * exact function without standing up a report store.
 */
export async function generatePeriodReport(
  deps: HistoryDeps,
  request: PeriodRequest,
): Promise<PeriodReport> {
  const { steamAccountId, historySize } = request;

  let facts = await readHistoryFacts(deps, steamAccountId, historySize);
  // By design, a larger historySize alone does NOT top up an already-usable
  // cache — that keeps repeats at zero vendor calls; `refresh` re-pages.
  if (facts.length < MIN_HISTORY_GAMES || request.refresh === true) {
    await ingestHistory(deps, steamAccountId, historySize);
    facts = await readHistoryFacts(deps, steamAccountId, historySize);
  }

  const options = {
    timezoneOffsetMinutes: request.timezoneOffsetMinutes,
    locale: request.locale,
  };

  // Pass 1 chooses the windows; window choice depends only on win/loss order,
  // so enriching the window matches cannot move the windows in pass 2.
  const draft = analyzePeriod(steamAccountId, facts, options);
  const ranges: [number, number][] = [
    [draft.best.startDateTime, draft.best.endDateTime],
    [draft.worst.startDateTime, draft.worst.endDateTime],
  ];
  const inWindows = (fact: MatchFacts): boolean =>
    ranges.some(
      ([from, to]) => fact.startDateTime >= from && fact.startDateTime <= to,
    );

  // ≤ 2 windows × window size cold fetches; cached forever after.
  const enriched = await enrichFacts(deps, steamAccountId, facts, inWindows);
  return analyzePeriod(steamAccountId, enriched, options);
}
