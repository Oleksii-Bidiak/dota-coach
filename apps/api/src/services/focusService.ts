import {
  chooseGoal,
  focusCatalogGroups,
  type ChosenFocus,
  type FocusCatalogView,
  type Locale,
  type MatchFacts,
  type Role,
} from "@dotacoach/core";

import { MAX_ACTIVE_FOCUSES, type FocusStore } from "../focuses/focusStore";
import type { ReportDeps } from "./deps";
import { loadProgressHistory } from "./progressService";

/** Typed refusal the routes map to the API error envelope. */
export class FocusUnavailableError extends Error {
  constructor(readonly metricId: string) {
    super(`Focus "${metricId}" is not available for this player right now`);
    this.name = "FocusUnavailableError";
  }
}

/**
 * The role the catalog is built for: the one the player actually played most
 * in the loaded history.
 *
 * Derived rather than asked for, and absent when nothing resolves — a
 * role-blind catalog would offer a support farm goals, which is the catalog
 * contradicting a report that refuses to judge supports on last hits.
 */
export function modalRole(history: readonly MatchFacts[]): Role | undefined {
  const counts = new Map<Role, number>();
  for (const facts of history) {
    if (facts.role === undefined) continue;
    counts.set(facts.role, (counts.get(facts.role) ?? 0) + 1);
  }
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  return ranked[0]?.[0];
}

/**
 * The catalog for a player (SPEC-0017 §A/§B). Zero vendor calls beyond the
 * history top-up progress already performs — targets are read off stored games.
 */
export async function buildFocusCatalog(
  deps: ReportDeps,
  focuses: FocusStore,
  steamAccountId: number,
  locale: Locale = "en",
): Promise<FocusCatalogView> {
  // SPEC-0078: `.facts` may be the stored window when the vendor is down —
  // the catalog prints `historyGames` and every verdict its basis, so the
  // window speaks for itself here.
  const history = (await loadProgressHistory(deps, steamAccountId)).facts;
  const role = modalRole(history);
  const active = await focuses.listActive(steamAccountId);

  return {
    steamAccountId,
    role,
    // All six groups, always (SPEC-0071 §A): with no resolved role the
    // catalog is browse-only rather than an empty screen.
    groups: focusCatalogGroups(role, history, locale),
    active: active.map((row) => row.focus),
    historyGames: history.length,
  };
}

/**
 * Chooses a goal (SPEC-0017 §D/§E).
 *
 * The target is recomputed here from stored history and the request's is never
 * read — a goal whose number came from the client is an invented goal, and this
 * is the one place that rule can be enforced.
 *
 * At the limit the OLDEST active goal is retired in the same call. With
 * `MAX_ACTIVE_FOCUSES = 1` that reads as "replace"; at a future limit it reads
 * as "the oldest drops off", with no change here.
 */
export async function chooseFocus(
  deps: ReportDeps,
  focuses: FocusStore,
  steamAccountId: number,
  metricId: string,
  locale: Locale = "en",
  now: () => Date = () => new Date(),
): Promise<{ active: ChosenFocus[]; replaced: ChosenFocus[] }> {
  const catalog = await buildFocusCatalog(
    deps,
    focuses,
    steamAccountId,
    locale,
  );
  // Only selectable entries carry an offer (SPEC-0071 §A), and the same
  // metric also appears browse-only in OTHER position groups — so the search
  // must be for the entry that carries one, not the first name match. A
  // metric with no offer anywhere falls through to the same SPEC-0017 refusal.
  const offer = catalog.groups
    .flatMap((group) => group.entries)
    .find(
      (entry) => entry.metricId === metricId && entry.offer !== undefined,
    )?.offer;
  if (offer?.goal === undefined) throw new FocusUnavailableError(metricId);

  const result = await focuses.choose(
    steamAccountId,
    chooseGoal(offer.goal, now().toISOString()),
    MAX_ACTIVE_FOCUSES,
  );
  return {
    active: result.active.map((row) => row.focus),
    replaced: result.replaced.map((row) => row.focus),
  };
}
