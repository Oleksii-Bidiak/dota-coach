import type { MatchFacts } from "../domain/period";
import {
  DELTA_WINDOW,
  FOCUS_HOLD_RATE,
  FOCUS_MIN_GAMES,
  TRACKED_DELTA_METRICS,
  type FocusProgress,
  type StatDelta,
  type TrackedDeltaMetricId,
} from "../domain/progress";
import type { MeasurableGoal } from "../domain/report";
import type { Locale } from "../i18n/locale";
import { progressMessages } from "../i18n/progress";
import { median } from "./stats";

/**
 * Progress tracking (SPEC-0006): focus follow-through and stat deltas over a
 * player's stored ranked history. Pure and deterministic — the caller supplies
 * the facts, this module never fetches, and a metric it cannot derive from the
 * facts is omitted with a coverage note rather than guessed.
 */

/**
 * How each `GameFocus.metricId` is read off a stored match. The vocabulary
 * lives in the report schema; ids absent here (xpm, wardsPer10) are not
 * derivable from stored history yet — the focus verdict then stays silent.
 */
const FOCUS_METRIC_VALUES: Record<
  string,
  (facts: MatchFacts) => number | undefined
> = {
  deaths: (f) => f.deaths,
  laningDeaths: (f) => f.laningDeaths,
  csAtTen: (f) => f.lastHitsAtTen,
  killParticipation: (f) => f.killParticipation,
  gpm: (f) => f.goldPerMinute,
};

/** Focus metrics a match summary row already carries — no deep fetch needed. */
const SUMMARY_FOCUS_METRICS: readonly string[] = ["deaths", "gpm"];

/**
 * Whether tracking this focus needs the full match payload (cs@10, kill
 * participation, laning deaths live there, not in the summary row). Lets the
 * caller spend vendor calls only on the games a focus is actually judged on.
 */
export function focusMetricNeedsDeepPayload(metricId: string): boolean {
  return (
    FOCUS_METRIC_VALUES[metricId] !== undefined &&
    !SUMMARY_FOCUS_METRICS.includes(metricId)
  );
}

const DELTA_METRIC_VALUES: Record<
  TrackedDeltaMetricId,
  (facts: MatchFacts) => number | undefined
> = {
  deaths: (f) => f.deaths,
  csAtTen: (f) => f.lastHitsAtTen,
  killParticipation: (f) => f.killParticipation,
};

// Reader-facing metric names live in the i18n catalog (progressMessages).

/**
 * Causal connectives banned from progress texts (statistical hygiene): a
 * cross-match difference is a correlate — selection bias, regression to the
 * mean and matchmaking pull all fake causal stories. Also the connective
 * vocabulary of the narrative causality gate (`verifyNarrativeGrounded`:
 * «IMP is a headline, never evidence»). uk + en, matched on whole words so
 * "бо" never fires inside "боротьба"; verb forms are listed per inflection
 * because the whole-word matcher cannot see stems.
 */
export const CAUSAL_CONNECTIVES: readonly string[] = [
  "завдяки",
  "бо",
  "тому що",
  "через те",
  "оскільки",
  "внаслідок",
  "призвело",
  "призвела",
  "призвів",
  "призвели",
  "спричинило",
  "спричинила",
  "спричинив",
  "спричинили",
  "because",
  "thanks to",
  "due to",
  "caused",
  "led to",
  "leads to",
  "lead to",
  "resulted in",
  "results in",
  "resulting in",
];

/** The whole-word match the phrasing rule is tested against. */
export function findCausalConnective(text: string): string | undefined {
  const lower = text.toLowerCase();
  return CAUSAL_CONNECTIVES.find((phrase) =>
    new RegExp(`(?<!\\p{L})${phrase}(?!\\p{L})`, "u").test(lower),
  );
}

/** Medians of whole numbers stay whole; halves keep one decimal. */
const formatValue = (value: number, metricId: string): string => {
  if (metricId === "killParticipation") return `${Math.round(value * 100)}%`;
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
};

const metricLabel = (metricId: string, locale: Locale): string =>
  progressMessages[locale].metricLabels[metricId] ?? metricId;

/** Focus texts are full sentences; embedding them in prose drops the full stop. */
const quoteFocus = (focus: MeasurableGoal): string =>
  `"${focus.text.trim().replace(/\.$/, "")}"`;

const satisfies = (value: number, focus: MeasurableGoal): boolean =>
  focus.comparator === "<=" ? value <= focus.target : value >= focus.target;

/**
 * The one public door to the goal judgement (SPEC-0075 Phase 2): the metrics
 * table renders a per-row «виконано/ні» verdict, and a second hand-written
 * comparator would eventually disagree with the progress engine's.
 */
export const goalSatisfied = satisfies;

/**
 * Where a goal's clock starts. A report's focus is judged from the match it was
 * about; a goal the player chose (SPEC-0017) is judged from the moment they
 * chose it, since no match set it. Both mean "only games after this".
 */
export type FocusStart = { afterMatchId: number } | { afterStartTime: number };

/**
 * Focus follow-through: of the games the player played AFTER the goal was set,
 * how many met it.
 *
 * `gamesConsidered` counts only the games that actually carry the focus metric
 * — a game with no data can neither hit nor miss, and counting it as a miss
 * would invent a failure. The gap is reported in `dataCoverage` instead.
 *
 * Takes a {@link MeasurableGoal}, not a `GameFocus`: following a goal through
 * needs the metric and the target, never the finding behind it — which is what
 * lets a chosen goal be tracked without pretending it has one.
 *
 * @param focus the goal being followed through
 * @param start the boundary games must come after
 * @param history the player's stored ranked matches, any order
 */
export function computeFocusProgress(
  focus: MeasurableGoal,
  start: FocusStart,
  history: MatchFacts[],
  locale: Locale = "en",
): FocusProgress {
  const m = progressMessages[locale];
  // Match ids grow over time — the same ordering the caches rely on.
  const since = history.filter((facts) =>
    "afterMatchId" in start
      ? facts.matchId > start.afterMatchId
      : facts.startDateTime > start.afterStartTime,
  );
  const readMetric = FOCUS_METRIC_VALUES[focus.metricId];

  if (readMetric === undefined) {
    return {
      focus,
      locale,
      gamesConsidered: 0,
      gamesHit: 0,
      verdict: "insufficient-data",
      dataCoverage: m.notDerivable(metricLabel(focus.metricId, locale)),
    };
  }

  const values = since
    .map((facts) => readMetric(facts))
    .filter((value): value is number => value !== undefined);
  const missing = since.length - values.length;
  const gamesHit = values.filter((value) => satisfies(value, focus)).length;
  const coverage =
    missing > 0
      ? m.missingGamesCoverage(
          missing,
          since.length,
          metricLabel(focus.metricId, locale),
        )
      : undefined;

  if (values.length < FOCUS_MIN_GAMES) {
    return {
      focus,
      locale,
      gamesConsidered: values.length,
      gamesHit,
      medianValue: median(values),
      verdict: "insufficient-data",
      dataCoverage: coverage,
    };
  }
  return {
    focus,
    locale,
    gamesConsidered: values.length,
    gamesHit,
    medianValue: median(values),
    verdict:
      gamesHit / values.length >= FOCUS_HOLD_RATE ? "holding" : "not-holding",
    dataCoverage: coverage,
  };
}

/**
 * Stat deltas: the last {@link DELTA_WINDOW} ranked games against the
 * {@link DELTA_WINDOW} before them. Both windows must be full — a short prior
 * window is omitted, never padded — and a metric must be present on at least
 * half of each window to be compared at all (the bar SPEC-0002 uses).
 *
 * @returns one entry per metric with enough data, in {@link TRACKED_DELTA_METRICS} order
 */
export function computeStatDeltas(
  history: MatchFacts[],
  metricIds: readonly TrackedDeltaMetricId[] = TRACKED_DELTA_METRICS,
): StatDelta[] {
  const newestFirst = [...history].sort((a, b) => b.matchId - a.matchId);
  if (newestFirst.length < DELTA_WINDOW * 2) return [];

  const recent = newestFirst.slice(0, DELTA_WINDOW);
  const prior = newestFirst.slice(DELTA_WINDOW, DELTA_WINDOW * 2);

  const deltas: StatDelta[] = [];
  for (const metricId of metricIds) {
    const read = DELTA_METRIC_VALUES[metricId];
    const values = (window: MatchFacts[]): number[] =>
      window.map(read).filter((value): value is number => value !== undefined);
    const recentValues = values(recent);
    const priorValues = values(prior);
    if (
      recentValues.length * 2 < DELTA_WINDOW ||
      priorValues.length * 2 < DELTA_WINDOW
    ) {
      continue;
    }
    const recentMedian = median(recentValues)!;
    const priorMedian = median(priorValues)!;
    deltas.push({
      metricId,
      recentMedian,
      priorMedian,
      delta: recentMedian - priorMedian,
      sampleRecent: recentValues.length,
      samplePrior: priorValues.length,
    });
  }
  return deltas;
}

/**
 * Reader-facing line for the focus block. States what happened with its sample
 * size; it never credits the focus for the movement (that's the user's
 * inference to make, not ours — see the phrasing rules in SPEC-0006).
 */
export function describeFocusProgress(
  progress: FocusProgress,
  locale?: Locale,
): string {
  // The quoted focus.text is verbatim user data in the language of the
  // report that set it — the sentence follows THAT language (SPEC-0007), so
  // prose and quote never mix. The explicit param stays as an override for
  // callers that know better.
  const resolved = locale ?? progress.locale ?? "en";
  const m = progressMessages[resolved];
  const { focus, gamesConsidered, gamesHit, medianValue } = progress;
  const label = metricLabel(focus.metricId, resolved);
  const median =
    medianValue === undefined
      ? undefined
      : m.medianText(formatValue(medianValue, focus.metricId), label);

  if (progress.verdict === "insufficient-data") {
    const needed = FOCUS_MIN_GAMES - gamesConsidered;
    const tail =
      median === undefined
        ? ""
        : m.soFarTail(gamesHit, gamesConsidered, median);
    return m.insufficientLine(quoteFocus(focus), needed, tail);
  }
  return m.verdictLine(
    quoteFocus(focus),
    progress.verdict === "holding",
    gamesHit,
    gamesConsidered,
    median,
  );
}

/** Reader-facing line for one delta. Direction and sample sizes only — no cause. */
export function describeStatDelta(
  delta: StatDelta,
  locale: Locale = "en",
): string {
  return progressMessages[locale].deltaLine(
    metricLabel(delta.metricId, locale),
    formatValue(delta.priorMedian, delta.metricId),
    formatValue(delta.recentMedian, delta.metricId),
    delta.delta,
    DELTA_WINDOW,
    delta.sampleRecent,
    delta.samplePrior,
  );
}
