import type { MatchFacts } from "../domain/period";
import type { Role } from "../domain/player";
import { FOCUS_HOLD_RATE } from "../domain/progress";
import type { ChosenFocus } from "../domain/report";
import { focusMessages } from "../i18n/focuses";
import type { Locale } from "../i18n/locale";

/**
 * The focus catalog (SPEC-0017): goals a player may choose for themselves,
 * instead of only the one their report derived.
 *
 * The list is short on purpose. `FOCUS_METRIC_VALUES` in `analysis/progress.ts`
 * can read five metrics off a stored match, and a goal we cannot judge is a
 * goal we cannot follow through on — the invented target «мовчання краще за
 * вигадану ціль» exists to prevent. When progress learns to derive a metric,
 * that is the day it may be offered here.
 */
export type FocusMetricId =
  "deaths" | "laningDeaths" | "csAtTen" | "killParticipation" | "gpm";

/** Goals offered to every role. */
const FOR_EVERY_ROLE: readonly FocusMetricId[] = ["deaths", "laningDeaths"];
const FOR_CORES: readonly FocusMetricId[] = ["csAtTen", "gpm"];
const FOR_SUPPORTS: readonly FocusMetricId[] = ["killParticipation"];

/** Lower is better for these; the rest read "at least". */
const LOWER_IS_BETTER: readonly FocusMetricId[] = ["deaths", "laningDeaths"];

/**
 * Games the target is read off — the floor `.claude/rules/analysis-quality.md`
 * sets for any window claim.
 */
export const FOCUS_TARGET_WINDOW = 15;

/**
 * The catalog for a role.
 *
 * The core/support split is not a new judgement: it is the same `isCore` line
 * `laningLastHits` draws when it refuses to judge a support on last hits.
 * Offering a support a farm goal would be the catalog contradicting the report.
 */
export function focusCatalogFor(role: Role): FocusMetricId[] {
  const isCore = role === "pos1" || role === "pos2" || role === "pos3";
  return [...FOR_EVERY_ROLE, ...(isCore ? FOR_CORES : FOR_SUPPORTS)];
}

/**
 * A goal ready to be chosen: everything a {@link ChosenFocus} carries except
 * the moment of choosing. Offering is not committing, and a `chosenAt` here
 * would claim the player had already decided.
 */
export type OfferedGoal = Omit<ChosenFocus, "chosenAt">;

/** One catalog entry as the player sees it. */
export interface FocusOffer {
  metricId: FocusMetricId;
  /** Absent when the window is too thin — never a guessed number. */
  goal?: OfferedGoal;
  /**
   * Why the goal cannot be chosen yet, when it cannot. `text` is rendered here
   * rather than in the screen for the same reason `goal.text` is: the counts
   * and the sentence around them are one unit.
   */
  unavailable?: {
    reason: "not-enough-games";
    games: number;
    needed: number;
    text: string;
  };
}

/** Stamps an offer as chosen. The only way a {@link ChosenFocus} is made. */
export function chooseGoal(goal: OfferedGoal, chosenAt: string): ChosenFocus {
  return { ...goal, chosenAt };
}

/**
 * The catalog screen's payload. Lives here rather than in the api because it
 * crosses the wire: `apps/web` may not import from `apps/api`, and a response
 * shape defined twice is a contract nobody owns.
 */
export interface FocusCatalogView {
  steamAccountId: number;
  /** Absent when recent games never resolved one — no goals are offered then. */
  role?: Role;
  offers: FocusOffer[];
  active: ChosenFocus[];
  /** Games loaded before the window was applied. */
  historyGames: number;
}

/**
 * How each offered metric is read off a stored match. Deliberately a second,
 * smaller table than `FOCUS_METRIC_VALUES`: that one answers "can progress
 * judge this", this one answers "do we offer it", and the catalog must never
 * grow past what the first can check. The overlap is asserted by a test.
 */
const OFFERED_METRIC_VALUES: Record<
  FocusMetricId,
  (facts: MatchFacts) => number | undefined
> = {
  deaths: (f) => f.deaths,
  laningDeaths: (f) => f.laningDeaths,
  csAtTen: (f) => f.lastHitsAtTen,
  killParticipation: (f) => f.killParticipation,
  gpm: (f) => f.goldPerMinute,
};

/** Whole numbers everywhere except kill participation, which is a 0..1 share. */
const roundTarget = (metricId: FocusMetricId, value: number): number =>
  metricId === "killParticipation"
    ? Math.round(value * 100) / 100
    : Math.round(value);

/**
 * The target: a value the player ALREADY records in `1 - FOCUS_HOLD_RATE` of
 * the window's games.
 *
 * Since `FOCUS_HOLD_RATE` is what "holding a focus" already means (SPEC-0006),
 * the goal reads exactly as: do what you already do in 4 games out of 10, in 6
 * games out of 10. Nothing is invented — the number is one of the player's own
 * results, and the size of the ask is a constant that existed before this
 * feature to judge it.
 *
 * A fixed threshold ("at most 5 deaths for a core") was rejected precisely
 * because nobody could say where the 5 came from.
 */
function targetFrom(
  values: number[],
  lowerIsBetter: boolean,
  round: (value: number) => number,
): { target: number; achievedShare: number } | undefined {
  const ordered = [...values].sort((a, b) => (lowerIsBetter ? a - b : b - a));
  const reached = Math.max(
    1,
    Math.floor(ordered.length * (1 - FOCUS_HOLD_RATE)),
  );
  const picked = ordered[reached - 1];
  // Only reachable on an empty window, which the caller already excludes. The
  // guard stays so that lowering the sample bar can never produce a target
  // read off nothing — it would come back "not enough games" instead.
  if (picked === undefined) return undefined;

  // COUNTED, never assumed to be `reached / n`. Two things break that
  // shortcut, and both are ordinary: ties at the boundary (deaths of
  // 5,5,5,5,5,5,5,6,… puts SEVEN games at or under a target of 5, not six),
  // and the rounding below, which can move the target past more games.
  // `achievedShare` is persisted, returned by both routes and included in the
  // GDPR export — a number the player cannot reproduce from their own match
  // list is exactly what this codebase treats as fabricated.
  const target = round(picked);
  const met = ordered.filter((value) =>
    lowerIsBetter ? value <= target : value >= target,
  ).length;
  return { target, achievedShare: met / ordered.length };
}

/**
 * Builds the offers for a role from the player's own history (SPEC-0017 §B).
 *
 * `history` may be any order and any length; only the newest
 * {@link FOCUS_TARGET_WINDOW} games are considered, and a metric must be
 * present in at least half of them — the same bar `computeStatDeltas` applies
 * before it will compare anything.
 *
 * A metric below that bar comes back `unavailable` rather than missing: the
 * player learns the goal exists and what it costs to unlock, instead of
 * wondering why the list is short.
 */
export function focusOffersFor(
  role: Role,
  history: readonly MatchFacts[],
  locale: Locale = "en",
): FocusOffer[] {
  const m = focusMessages[locale];
  const window = [...history]
    .sort((a, b) => b.startDateTime - a.startDateTime)
    .slice(0, FOCUS_TARGET_WINDOW);
  const needed = Math.ceil(FOCUS_TARGET_WINDOW / 2);

  return focusCatalogFor(role).map((metricId) => {
    const values = window
      .map((facts) => OFFERED_METRIC_VALUES[metricId](facts))
      .filter((value): value is number => value !== undefined);

    const lowerIsBetter = LOWER_IS_BETTER.includes(metricId);
    const computed =
      values.length < needed
        ? undefined
        : targetFrom(values, lowerIsBetter, (value) =>
            roundTarget(metricId, value),
          );
    if (computed === undefined) {
      return {
        metricId,
        unavailable: {
          reason: "not-enough-games",
          games: values.length,
          needed,
          text: m.notEnoughGames(metricId, values.length, needed),
        },
      };
    }

    const { target, achievedShare } = computed;
    return {
      metricId,
      goal: {
        text: m.goalText(metricId, target, values.length),
        metricId,
        comparator: lowerIsBetter ? "<=" : ">=",
        target,
        basis: { games: values.length, achievedShare },
      },
    };
  });
}
