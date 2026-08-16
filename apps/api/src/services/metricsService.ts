import {
  focusMetricValuesOf,
  matchFactsEnrichment,
  type MatchFacts,
  type MeasurableGoal,
  type MetricsTableRow,
  type MetricsTableView,
} from "@dotacoach/core";
import { mapStratzMatch } from "@dotacoach/dota-client";

import type { FocusStore, StoredFocus } from "../focuses/focusStore";
import type { ReportDeps } from "./deps";
import { readHistoryFacts } from "./history";

/**
 * Cached-summary scan bound — «the whole stored history», not a window claim.
 * The same depth the corpus dry-run scan reads (`CACHED_HISTORY_SCAN`).
 */
export const METRICS_HISTORY_SCAN = 10_000;

/**
 * The metrics table (SPEC-0071 §B/§C): every stored ranked match with its
 * metric values and the state as of that match.
 *
 * ZERO vendor calls by construction, twice over: the history is read from the
 * cache without the top-up the progress endpoint already performs on the same
 * surface, and the deep metrics (cs@10, kill participation, laning deaths)
 * come only from payloads ALREADY cached — a miss is an absent cell, never a
 * fetch. `hasMatches` keeps that cheap: existence is checked in bulk, and only
 * the rows that have a payload read one.
 */
export async function buildMetricsTable(
  deps: ReportDeps,
  focuses: FocusStore,
  steamAccountId: number,
): Promise<MetricsTableView> {
  const facts = await readHistoryFacts(
    deps,
    steamAccountId,
    METRICS_HISTORY_SCAN,
  );
  const selections = await focuses.listAll(steamAccountId);
  const withDeepPayload = await deps.cache.hasMatches(
    facts.map((fact) => fact.matchId),
  );

  const rows: MetricsTableRow[] = [];
  for (const fact of facts) {
    const enriched = withDeepPayload.has(fact.matchId)
      ? await enrichFromCache(deps, steamAccountId, fact)
      : fact;
    const focusActive = focusActiveAt(selections, fact.startDateTime);
    rows.push({
      matchId: fact.matchId,
      startDateTime: fact.startDateTime,
      heroId: fact.heroId,
      won: fact.won,
      ...(fact.role === undefined ? {} : { role: fact.role }),
      metrics: focusMetricValuesOf(enriched),
      ...(focusActive === undefined ? {} : { focusActive }),
    });
  }
  return { steamAccountId, rows };
}

/** Deep metrics off the cached payload — the row was checked to have one. */
async function enrichFromCache(
  deps: ReportDeps,
  steamAccountId: number,
  fact: MatchFacts,
): Promise<MatchFacts> {
  const raw = await deps.cache.getMatch(fact.matchId);
  if (raw === undefined) return fact;
  return {
    ...fact,
    ...matchFactsEnrichment(mapStratzMatch(raw), steamAccountId),
  };
}

/**
 * The chosen focus whose interval covered the match START (SPEC-0071 §B):
 * `chosen_at ≤ start < cleared_at`, open-ended while active. A match already
 * under way when the focus was chosen is NOT marked — the same boundary
 * SPEC-0017 §F judges by. Served as the bare goal: `chosenAt` and `basis`
 * belong to the catalog, not to a table row.
 */
function focusActiveAt(
  selections: readonly StoredFocus[],
  startDateTime: number,
): MeasurableGoal | undefined {
  const startMs = startDateTime * 1000;
  const covering = selections.find(
    (selection) =>
      selection.chosenAt.getTime() <= startMs &&
      (selection.clearedAt === null || startMs < selection.clearedAt.getTime()),
  );
  if (covering === undefined) return undefined;
  const { text, metricId, comparator, target } = covering.focus;
  return { text, metricId, comparator, target };
}
