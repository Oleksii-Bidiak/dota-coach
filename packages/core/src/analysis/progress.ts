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
import type { GameFocus } from "../domain/report";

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

/** Reader-facing metric names, used by the phrasing helpers below. */
const METRIC_LABELS: Record<string, string> = {
  deaths: "deaths",
  laningDeaths: "deaths before 10:00",
  csAtTen: "cs@10",
  killParticipation: "kill participation",
  gpm: "GPM",
};

/**
 * Causal connectives banned from progress texts (statistical hygiene): a
 * cross-match difference is a correlate — selection bias, regression to the
 * mean and matchmaking pull all fake causal stories. uk + en, matched on whole
 * words so "бо" never fires inside "боротьба".
 */
export const CAUSAL_CONNECTIVES: readonly string[] = [
  "завдяки",
  "бо",
  "тому що",
  "через те",
  "because",
  "thanks to",
  "caused by",
];

/** The whole-word match the phrasing rule is tested against. */
export function findCausalConnective(text: string): string | undefined {
  const lower = text.toLowerCase();
  return CAUSAL_CONNECTIVES.find((phrase) =>
    new RegExp(`(?<!\\p{L})${phrase}(?!\\p{L})`, "u").test(lower),
  );
}

function median(values: number[]): number | undefined {
  if (values.length === 0) return undefined;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]!
    : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** Medians of whole numbers stay whole; halves keep one decimal. */
const formatValue = (value: number, metricId: string): string => {
  if (metricId === "killParticipation") return `${Math.round(value * 100)}%`;
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
};

const metricLabel = (metricId: string): string =>
  METRIC_LABELS[metricId] ?? metricId;

/** Focus texts are full sentences; embedding them in prose drops the full stop. */
const quoteFocus = (focus: GameFocus): string =>
  `"${focus.text.trim().replace(/\.$/, "")}"`;

const satisfies = (value: number, focus: GameFocus): boolean =>
  focus.comparator === "<=" ? value <= focus.target : value >= focus.target;

/**
 * Focus follow-through: of the games the player played AFTER the report that
 * set this focus, how many met it.
 *
 * `gamesConsidered` counts only the games that actually carry the focus metric
 * — a game with no data can neither hit nor miss, and counting it as a miss
 * would invent a failure. The gap is reported in `dataCoverage` instead.
 *
 * @param focus the focus from the player's latest report with one
 * @param focusMatchId the match that report was about; only later matches count
 * @param history the player's stored ranked matches, any order
 */
export function computeFocusProgress(
  focus: GameFocus,
  focusMatchId: number,
  history: MatchFacts[],
): FocusProgress {
  // Match ids grow over time — the same ordering the caches rely on.
  const since = history.filter((f) => f.matchId > focusMatchId);
  const readMetric = FOCUS_METRIC_VALUES[focus.metricId];

  if (readMetric === undefined) {
    return {
      focus,
      gamesConsidered: 0,
      gamesHit: 0,
      verdict: "insufficient-data",
      dataCoverage: `"${metricLabel(focus.metricId)}" is not derivable from stored match history yet — no verdict on this focus`,
    };
  }

  const values = since
    .map((facts) => readMetric(facts))
    .filter((value): value is number => value !== undefined);
  const missing = since.length - values.length;
  const gamesHit = values.filter((value) => satisfies(value, focus)).length;
  const coverage =
    missing > 0
      ? `${missing} of ${since.length} games since carry no ${metricLabel(focus.metricId)} data and are left out`
      : undefined;

  if (values.length < FOCUS_MIN_GAMES) {
    return {
      focus,
      gamesConsidered: values.length,
      gamesHit,
      medianValue: median(values),
      verdict: "insufficient-data",
      dataCoverage: coverage,
    };
  }
  return {
    focus,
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
export function describeFocusProgress(progress: FocusProgress): string {
  const { focus, gamesConsidered, gamesHit, medianValue } = progress;
  const label = metricLabel(focus.metricId);
  const median =
    medianValue === undefined
      ? undefined
      : `median ${formatValue(medianValue, focus.metricId)} ${label}`;

  if (progress.verdict === "insufficient-data") {
    const needed = FOCUS_MIN_GAMES - gamesConsidered;
    const tail =
      median === undefined
        ? ""
        : ` So far: ${gamesHit} of ${gamesConsidered} games met it (${median}).`;
    return (
      `Your last focus was ${quoteFocus(focus)}. ` +
      `${needed} more game${needed === 1 ? "" : "s"} needed before there is anything honest to say.${tail}`
    );
  }
  const verdict =
    progress.verdict === "holding" ? "holding it" : "not there yet";
  return (
    `Your last focus was ${quoteFocus(focus)} — ${verdict}: ` +
    `${gamesHit} of ${gamesConsidered} games since met it (${median}).`
  );
}

/** Reader-facing line for one delta. Direction and sample sizes only — no cause. */
export function describeStatDelta(delta: StatDelta): string {
  const label = metricLabel(delta.metricId);
  const from = formatValue(delta.priorMedian, delta.metricId);
  const to = formatValue(delta.recentMedian, delta.metricId);
  const direction =
    delta.delta === 0 ? "unchanged" : delta.delta > 0 ? "up" : "down";
  return (
    `${label}: median ${from} → ${to} (${direction}) — ` +
    `last ${DELTA_WINDOW} ranked games vs the ${DELTA_WINDOW} before ` +
    `(${delta.sampleRecent} and ${delta.samplePrior} games carried the data).`
  );
}
