import type { ChosenFocus } from "@dotacoach/core";
import {
  analyzeDeathPatterns,
  attributeDeaths,
  computeFocusProgress,
  computeStatDeltas,
  DEATH_PATTERN_MIN_GAMES,
  DELTA_WINDOW,
  focusMetricNeedsDeepPayload,
  type DeathPatterns,
  type FocusProgress,
  type Locale,
  type MatchDeaths,
  type MatchFacts,
  type ProgressReport,
} from "@dotacoach/core";
import { DotaClientError, mapStratzMatch } from "@dotacoach/dota-client";

import { storedFocusView } from "../reports/reportStore";
import type { ReportDeps } from "./deps";
import { enrichFacts, ingestHistory, readHistoryFacts } from "./history";

/** Api-owned coverage strings, both locales (SPEC-0007). */
const COVERAGE_MESSAGES: Record<
  Locale,
  {
    shortHistory: (games: number, needed: number, window: number) => string;
    heroPoolShift: string;
    historySyncDown: string;
  }
> = {
  en: {
    shortHistory: (games, needed, window) =>
      `${games} stored ranked games — the trend needs ${needed} (last ${window} vs the ${window} before)`,
    heroPoolShift:
      "a mostly different hero pool in the recent window — the comparison is noisier",
    historySyncDown:
      "history sync unavailable — the window has no games played after the last successful sync",
  },
  uk: {
    shortHistory: (games, needed, window) =>
      `${games} збережених ранкед-ігор — тренд потребує ${needed} (останні ${window} проти ${window} попередніх)`,
    heroPoolShift:
      "останнє вікно зіграно здебільшого іншим пулом героїв — порівняння шумніше",
    historySyncDown:
      "синхронізація історії недоступна — вікно без ігор, зіграних після останньої вдалої синхронізації",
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
 * Games the §4 death-pattern window reads (SPEC-0005 §4). Bounded because
 * every game costs one cached-payload read; 20 is the same window the focus
 * is judged over, so the two cross-match views describe the same stretch.
 */
export const DEATH_PATTERN_WINDOW = 20;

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
  const { facts, synced } = await loadProgressHistory(deps, steamAccountId);
  // A goal the player chose for themselves outranks the one their last report
  // derived (SPEC-0017 §F) — they told us what they are working on. The REPORT
  // still proposes its own; only what we track against changes.
  const chosen = (await deps.focuses?.listActive(steamAccountId)) ?? [];
  const focusProgress =
    chosen[0] === undefined
      ? await trackLatestFocus(deps, steamAccountId, {
          history: facts,
          locale,
        })
      : await trackChosenFocus(deps, steamAccountId, chosen[0].focus, {
          history: facts,
          locale,
        });

  const statDeltas = computeStatDeltas(facts);
  const coverage: string[] = [];
  // SPEC-0078: the stored window served without its vendor top-up — named,
  // never silent; the verdicts below are still honest «over the stored games».
  if (!synced) {
    coverage.push(messages.historySyncDown);
  }
  if (facts.length < DELTA_WINDOW * 2) {
    coverage.push(
      messages.shortHistory(facts.length, DELTA_WINDOW * 2, DELTA_WINDOW),
    );
  }
  if (differentHeroPool(facts)) {
    coverage.push(messages.heroPoolShift);
  }

  const deathPatterns = await loadDeathPatterns(
    deps,
    steamAccountId,
    facts,
    locale,
  );

  return {
    steamAccountId,
    historyGames: facts.length,
    focusState: focusProgress === undefined ? "no-focus" : "tracking",
    focusProgress,
    statDeltas,
    deathPatterns,
    dataCoverage: coverage.length > 0 ? coverage.join("; ") : undefined,
  };
}

/**
 * Cross-match death patterns (SPEC-0005 §4) over the recent window.
 *
 * ZERO vendor calls by construction: payloads are read from the cache only
 * and a miss is skipped, never fetched — the patterns are a bonus view over
 * data the report flow already stored, not a reason to spend quota. Matches
 * cached before 2026-07-13 carry no killer identity (ADR-0006: never
 * re-fetched), so they contribute nothing and the honest denominator
 * (`gamesWithKillerData`) shrinks accordingly.
 */
async function loadDeathPatterns(
  deps: ReportDeps,
  steamAccountId: number,
  facts: MatchFacts[],
  locale: Locale,
): Promise<DeathPatterns | undefined> {
  const recent = [...facts]
    .sort((a, b) => b.matchId - a.matchId)
    .slice(0, DEATH_PATTERN_WINDOW);
  if (recent.length < DEATH_PATTERN_MIN_GAMES) return undefined;

  const matches: MatchDeaths[] = [];
  for (const fact of recent) {
    const raw = await deps.cache.getMatch(fact.matchId);
    if (raw === undefined) continue;
    const deaths = attributeDeaths(mapStratzMatch(raw), steamAccountId);
    if (deaths === undefined) continue;
    matches.push({ matchId: fact.matchId, deaths });
  }
  return analyzeDeathPatterns(matches, locale);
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
/**
 * Follow-through on a goal the player chose from the catalog (SPEC-0017 §F).
 *
 * Judged from the moment it was chosen, not from a match — no match set it, and
 * grading it on games played before the player picked it would be a verdict on
 * a promise they had not made.
 *
 * The locale is the REQUEST's, unlike the report path: a chosen goal's text was
 * rendered when it was chosen and carries its own language, so there is no
 * report whose language the prose has to match.
 */
export async function trackChosenFocus(
  deps: ReportDeps,
  steamAccountId: number,
  focus: ChosenFocus,
  options: { history?: MatchFacts[]; locale?: Locale } = {},
): Promise<FocusProgress> {
  const history =
    options.history ?? (await loadProgressHistory(deps, steamAccountId)).facts;
  const chosenAtSeconds = Math.floor(Date.parse(focus.chosenAt) / 1000);

  const tracked = new Set(
    history
      .filter((fact) => fact.startDateTime > chosenAtSeconds)
      .sort((a, b) => b.startDateTime - a.startDateTime)
      .slice(0, MAX_TRACKED_GAMES)
      .map((fact) => fact.matchId),
  );
  const facts = focusMetricNeedsDeepPayload(focus.metricId)
    ? await enrichFacts(deps, steamAccountId, history, (fact) =>
        tracked.has(fact.matchId),
      )
    : history;

  return computeFocusProgress(
    focus,
    { afterStartTime: chosenAtSeconds },
    facts,
    options.locale ?? "en",
  );
}

export async function trackLatestFocus(
  deps: ReportDeps,
  steamAccountId: number,
  options: TrackFocusOptions = {},
): Promise<FocusProgress | undefined> {
  const previous = await deps.reports.getLatestWithFocus(
    steamAccountId,
    options.beforeMatchId,
  );
  // SPEC-0031: a structured row's focus renders its text here, in the
  // locale that SET it (see storedFocusView).
  const view =
    previous === undefined ? undefined : storedFocusView(previous.report);
  const focus = view?.focus;
  if (previous === undefined || focus === undefined || view === undefined)
    return undefined;

  const history =
    options.history ?? (await loadProgressHistory(deps, steamAccountId)).facts;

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
    { afterMatchId: previous.matchId },
    facts,
    view.locale,
  );
}

export interface ProgressHistory {
  facts: MatchFacts[];
  /** False when the vendor top-up failed and the stored window serves. */
  synced: boolean;
}

/**
 * The stored history both progress reads run over, with SPEC-0078 (ADR-0023
 * stage A2) vendor-down semantics: the top-up (one page, immutable rows,
 * idempotent) runs on every call, but its failure serves the STORED window
 * instead of dying with the vendor — every verdict is already «over the
 * stored games», the sync only tops the window up. `synced: false` is the
 * caller's cue to name the gap in `dataCoverage`.
 */
export async function loadProgressHistory(
  deps: ReportDeps,
  steamAccountId: number,
): Promise<ProgressHistory> {
  try {
    await ingestHistory(deps, steamAccountId, PROGRESS_HISTORY_GAMES);
  } catch (error) {
    // NOT_FOUND is an answer about the account (profile not public), not an
    // outage — stored data must not mask it (SPEC-0076's rule, kept here).
    if (error instanceof DotaClientError && error.code === "NOT_FOUND") {
      throw error;
    }
    const stored = await readHistoryFacts(
      deps,
      steamAccountId,
      PROGRESS_HISTORY_GAMES,
    );
    if (stored.length === 0) throw error;
    deps.warn?.(
      `history sync failed (${
        error instanceof Error ? error.message : String(error)
      }) — serving the stored window (SPEC-0078)`,
    );
    return { facts: stored, synced: false };
  }
  return {
    facts: await readHistoryFacts(deps, steamAccountId, PROGRESS_HISTORY_GAMES),
    synced: true,
  };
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
