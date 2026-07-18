import {
  computeFocusProgress,
  computeStatDeltas,
  DELTA_WINDOW,
  focusMetricNeedsDeepPayload,
  type FocusProgress,
  type Locale,
  type MatchFacts,
  type ProgressReport,
} from "@dotacoach/core";

import type { ReportDeps } from "./deps";
import { enrichFacts, ingestHistory, readHistoryFacts } from "./history";

/** Api-owned coverage strings, both locales (SPEC-0007). */
const COVERAGE_MESSAGES: Record<
  Locale,
  {
    shortHistory: (games: number, needed: number, window: number) => string;
    heroPoolShift: string;
  }
> = {
  en: {
    shortHistory: (games, needed, window) =>
      `${games} stored ranked games — the trend needs ${needed} (last ${window} vs the ${window} before)`,
    heroPoolShift:
      "a mostly different hero pool in the recent window — the comparison is noisier",
  },
  uk: {
    shortHistory: (games, needed, window) =>
      `${games} збережених ранкед-ігор — тренд потребує ${needed} (останні ${window} проти ${window} попередніх)`,
    heroPoolShift:
      "останнє вікно зіграно здебільшого іншим пулом героїв — порівняння шумніше",
  },
};

/**
 * Ranked games the progress view reads. Covers both delta windows (2 × 10)
 * with room for the games since a focus was set.
 */
export const PROGRESS_HISTORY_GAMES = 40;

/**
 * Cap on the games one focus is judged over. Bounds the cold cost of a focus
 * that needs the deep payload (≤ 20 sequential, budgeted fetches, cached
 * forever after) — a verdict needs 5 games, not the player's whole season.
 */
export const MAX_TRACKED_GAMES = 20;

/**
 * SPEC-0006 progress: how the last focus is being followed through, plus the
 * stat deltas. Both are computed by pure core functions over stored data —
 * this service only decides which games to load and how deeply.
 *
 * History is topped up on every call (one page, immutable rows, idempotent) so
 * games played since the last visit actually count.
 */
export async function generateProgressReport(
  deps: ReportDeps,
  steamAccountId: number,
  locale: Locale = "en",
): Promise<ProgressReport> {
  const messages = COVERAGE_MESSAGES[locale];
  const facts = await loadProgressHistory(deps, steamAccountId);
  const focusProgress = await trackLatestFocus(deps, steamAccountId, {
    history: facts,
    locale,
  });

  const statDeltas = computeStatDeltas(facts);
  const coverage: string[] = [];
  if (facts.length < DELTA_WINDOW * 2) {
    coverage.push(
      messages.shortHistory(facts.length, DELTA_WINDOW * 2, DELTA_WINDOW),
    );
  }
  if (differentHeroPool(facts)) {
    coverage.push(messages.heroPoolShift);
  }

  return {
    steamAccountId,
    historyGames: facts.length,
    focusState: focusProgress === undefined ? "no-focus" : "tracking",
    focusProgress,
    statDeltas,
    dataCoverage: coverage.length > 0 ? coverage.join("; ") : undefined,
  };
}

export interface TrackFocusOptions {
  /**
   * Only reports about EARLIER matches count — set to the match being reported
   * on, so a report is judged against the focus that preceded it.
   */
  beforeMatchId?: number;
  /** Reuse an already-loaded history instead of paging it again. */
  history?: MatchFacts[];
  /**
   * Request language (SPEC-0007). NOTE: the follow-through texts themselves
   * follow the locale of the report that set the focus, not this — see the
   * comment in trackLatestFocus.
   */
  locale?: Locale;
}

/**
 * Follow-through on the focus set by the newest stored report about an earlier
 * match (the report path) or by the newest one of all (the progress view).
 *
 * Returns undefined — at zero vendor cost — when no stored report carries a
 * structured focus yet: "generate your first report", never a fabricated
 * verdict.
 */
export async function trackLatestFocus(
  deps: ReportDeps,
  steamAccountId: number,
  options: TrackFocusOptions = {},
): Promise<FocusProgress | undefined> {
  const previous = await deps.reports.getLatestWithFocus(
    steamAccountId,
    options.beforeMatchId,
  );
  const focus = previous?.report.focus;
  if (previous === undefined || focus === undefined) return undefined;

  const history =
    options.history ?? (await loadProgressHistory(deps, steamAccountId));

  // Only the games the focus is judged on are worth a deep fetch — and only
  // when the metric isn't already on the summary row.
  const tracked = new Set(
    history
      .filter((fact) => fact.matchId > previous.matchId)
      .sort((a, b) => b.matchId - a.matchId)
      .slice(0, MAX_TRACKED_GAMES)
      .map((fact) => fact.matchId),
  );
  const facts = focusMetricNeedsDeepPayload(focus.metricId)
    ? await enrichFacts(deps, steamAccountId, history, (fact) =>
        tracked.has(fact.matchId),
      )
    : history;

  // The follow-through texts render in the language of the report that SET
  // the focus (SPEC-0007) — its quoted focus.text is verbatim user data, and
  // wrapping a Ukrainian quote in English prose (or vice versa) reads broken.
  // The request locale (options.locale) deliberately does not apply here.
  return computeFocusProgress(
    focus,
    previous.matchId,
    facts,
    previous.report.locale ?? "en",
  );
}

/**
 * The stored history both progress reads run over. Tops up on every call (one
 * page, immutable rows, idempotent) — without it the games played since the
 * last visit would never count.
 */
export async function loadProgressHistory(
  deps: ReportDeps,
  steamAccountId: number,
): Promise<MatchFacts[]> {
  await ingestHistory(deps, steamAccountId, PROGRESS_HISTORY_GAMES);
  return readHistoryFacts(deps, steamAccountId, PROGRESS_HISTORY_GAMES);
}

/**
 * Data-coverage note from the spec's edge cases: a wholesale hero/role switch
 * doesn't stop the deltas (they are per-player), but it does make them noisier
 * and the user deserves to know.
 */
function differentHeroPool(facts: MatchFacts[]): boolean {
  if (facts.length < DELTA_WINDOW * 2) return false;
  const newestFirst = [...facts].sort((a, b) => b.matchId - a.matchId);
  const heroes = (window: MatchFacts[]): Set<number> =>
    new Set(window.map((fact) => fact.heroId));
  const recent = heroes(newestFirst.slice(0, DELTA_WINDOW));
  const prior = heroes(newestFirst.slice(DELTA_WINDOW, DELTA_WINDOW * 2));
  const shared = [...recent].filter((heroId) => prior.has(heroId)).length;
  return shared * 4 < recent.size; // fewer than a quarter of the heroes carried over
}
