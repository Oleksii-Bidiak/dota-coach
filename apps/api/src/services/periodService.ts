import {
  analyzePeriod,
  MIN_HISTORY_GAMES,
  type Locale,
  type MatchFacts,
  type PeriodReport,
} from "@dotacoach/core";
import { DotaClientError } from "@dotacoach/dota-client";

import {
  enrichFacts,
  ingestHistory,
  readHistoryFacts,
  type HistoryDeps,
} from "./history";

/** Api-owned stale-window line (SPEC-0078), appended to `dataCoverage`. */
const HISTORY_SYNC_DOWN: Record<Locale, string> = {
  en: "history sync unavailable — the window has no games played after the last successful sync",
  uk: "синхронізація історії недоступна — вікно без ігор, зіграних після останньої вдалої синхронізації",
};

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
  let synced = true;
  if (facts.length < MIN_HISTORY_GAMES || request.refresh === true) {
    try {
      await ingestHistory(deps, steamAccountId, historySize);
    } catch (error) {
      // SPEC-0078 (ADR-0023 stage A2): a vendor-down top-up serves the stored
      // window when it clears the sample floor — a report below the floor is
      // not served, vendor up or down. NOT_FOUND is an answer about the
      // account, never masked by stored data (SPEC-0076's rule).
      if (error instanceof DotaClientError && error.code === "NOT_FOUND") {
        throw error;
      }
      if (facts.length < MIN_HISTORY_GAMES) throw error;
      deps.warn?.(
        `history sync failed (${
          error instanceof Error ? error.message : String(error)
        }) — serving the stored window (SPEC-0078)`,
      );
      synced = false;
    }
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
  const report = analyzePeriod(steamAccountId, enriched, options);
  if (!synced) {
    const stale = HISTORY_SYNC_DOWN[request.locale ?? "en"];
    report.dataCoverage =
      report.dataCoverage === undefined
        ? stale
        : `${report.dataCoverage}; ${stale}`;
  }
  return report;
}
