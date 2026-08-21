/**
 * The pre-registered `trade-outcome` bar — Phase 1 "A Sixth Teaching Source",
 * Plan 03 (SPEC-0079, §Verification protocol). PURE — no `drizzle`, no `db`,
 * no `node:` I/O. Rows in, a report out. The I/O half (reading `matches.raw`,
 * `match_episode_facts.raw`, `corpus_labels`) lives in
 * `apps/api/src/scripts/tradeOutcomeProbe.ts`'s `--bar` mode, following the
 * same `corpus/*.ts` (pure) vs `scripts/*.ts` (I/O) split
 * `apps/api/src/corpus/replayReach.ts` / `apps/api/src/scripts/replayReach.ts`
 * already use.
 *
 * **Every threshold below is transcribed from the frozen spec, not invented
 * here.** `docs/specs/0079-trade-outcome.md` §Verification protocol pre-
 * registered the trigger, the bar, the sweep, the kill rules and both
 * controls before any number from this route existed — this file is that
 * pre-registration made runnable, and nothing here may pick a value the spec
 * did not already fix.
 *
 * **The checking order is load-bearing (spec: "Kill rules are checked in
 * order (ii) → (v) → (iii) → (i) → (iv)").** {@link computeVerdict} computes
 * NO lift, delta, sweep, tercile or bracket arm until coverage (ii) AND power
 * (v) both clear — those two gates are facts about bucket sizes and the
 * population base rate alone, never about a trigger-conditional outcome, so
 * they are cheap and honest to check first. The base-rate kill (iii) is
 * checked next, still without needing a lift. Only once all three pass does
 * this module compute `S_joint` / `S_price` / `S_payoff`, their lifts, the
 * bar sweep and the tercile/bracket arms (rule i). Controls (iv) run last,
 * and only when rule (i) would otherwise pass — "there is nothing to control
 * for in a result that was already dead on its own numbers" (spec).
 */

import {
  bracketPairKey,
  mulberry32,
  percentile,
  type Bracket,
} from "@dotacoach/core";

// ---------------------------------------------------------------- constants

/** §The bar sweep — 1.25x / 1.5x / 2.0x the same-population, same-minute
 * median, voting value 1.5x. Unchanged by any amendment. */
export const PRICE_THRESHOLD_SWEEP = [1.25, 1.5, 2.0] as const;
export type PriceThreshold = (typeof PRICE_THRESHOLD_SWEEP)[number];
export const PRICE_THRESHOLD_VOTE: PriceThreshold = 1.5;

/** §The bar sweep, fifth amendment — 60 / 120 / 180 seconds (1/2/3 minutes,
 * each an integer multiple of `networthPerMinute`'s 60s sample interval),
 * voting value 60s. NEVER 30 or 90 — both are superseded and dropped. */
export const PAYOFF_WINDOW_SWEEP = [60, 120, 180] as const;
export type PayoffWindowSeconds = (typeof PAYOFF_WINDOW_SWEEP)[number];
export const PAYOFF_WINDOW_VOTE: PayoffWindowSeconds = 60;

/** §The minimum separation — re-derived 2026-08-21, restated at the
 * mechanism population's base rate by the third amendment. Unchanged since
 * the second amendment. */
export const MIN_LIFT_MARGIN = 0.1;

/** §The kill rule (ii)/(v) — a DEATH/EPISODE count, never a match count
 * (SPEC-0067 §B.2's own unit, `DUEL_MIN_SAMPLE`'s convention). */
export const MIN_BUCKET_N = 100;

/** §The kill rule (iii) — a "wasted" trigger firing on a MAJORITY of laning
 * deaths is measuring the base rate of dying, not a meaningful subset. */
export const BASE_RATE_KILL_CEILING = 0.5;

/** 80% power / 95% two-sided confidence — `z_0.025 + z_0.20`, the exact
 * constant §The power gate states (2.80). */
const Z_ALPHA_2 = 1.96;
const Z_BETA = 0.84;
export const MDE_Z_SUM = Z_ALPHA_2 + Z_BETA;

/** §Primary control — the shuffle may not reach this share of the real
 * improvement (SPEC-0055's own 80% ceiling, reused rather than re-derived). */
export const SHUFFLE_CONTROL_CEILING = 0.8;

/** §Secondary control — the placebo's own delta must not itself clear the
 * bar the real run has to clear. */
export const PLACEBO_CONTROL_CEILING = MIN_LIFT_MARGIN;

/** The "laning-phase (< 600 s)" population `laningDeaths` (the first
 * consumer) and this spec's own coverage-read both use as the primary
 * population; the secondary "all episode-bearing" reading is the caller's
 * choice, not this module's. */
export const LANING_PHASE_CUTOFF_SECONDS = 600;

/** Seeds are FIXED and stated here so a re-run reproduces the same shuffle
 * and the same placebo offsets — a control nobody can re-run is not a
 * control. The placebo seed is deliberately offset from the shuffle seed so
 * the two draws never share a sequence. */
export const DEFAULT_SHUFFLE_SEED = 20_260_821;
export const DEFAULT_PLACEBO_SEED = 20_260_821 + 1_000_003;

// -------------------------------------------------------------------- types

/** One ally's own two ingredients at the moment of a teammate's death. Both
 * independently optional — an ally with neither carries no evidence at all
 * and is skipped by {@link payoffAtWindow}. */
export interface AllySeries {
  /** This ally's own `networthPerMinute` LEVEL series, index = game-minute
   * (0-based), exactly as STRATZ sends it — never itself a rate. */
  networthPerMinute?: readonly number[];
  /** Seconds-resolution timestamps of every kill this ally secured, across
   * the whole match (not windowed here — the window is applied by
   * {@link payoffAtWindow}). */
  killTimesSeconds?: readonly number[];
}

/**
 * One laning-phase death, with everything the bar needs to price it, join it
 * to its payoff, and locate it for the sweep/tercile/bracket arms. `y` is
 * precomputed by the caller — `didRadiantWin === isDeathTeamRadiant`
 * (§The referee is not a subset) — because it is a fixed match/team fact,
 * never time-dependent, so a placebo re-anchor never has to recompute it.
 */
export interface TradeOutcomeEpisode {
  /** For debugging/printing only — never read by the math below. */
  matchId: number;
  bracket?: Bracket;
  /** The vendor's coarse role, "core" | "support" — condition 6, reported
   * only, never gating. Absent when the vendor named no role. */
  role?: "core" | "support";
  timeSeconds: number;
  durationSeconds: number;
  /** `didRadiantWin === isDeathTeamRadiant` — the match-terminal referee. */
  y: boolean;
  /** `m_iGoldLostToDeath` step paired to this death (SPEC-0067, ~0.9%
   * coverage). Present ⇒ `price` is this value, independent of any swept
   * window. Absent ⇒ `price` falls back to the victim's own growth-rate
   * shortfall across the death, window-dependent. */
  goldLost?: number;
  /** The victim's own `networthPerMinute` LEVEL series — the fallback's only
   * input. */
  victimNetworthPerMinute?: readonly number[];
  /** Every OTHER player on the victim's TEAM at the moment of death. */
  allies: readonly AllySeries[];
}

export interface CountPair {
  n: number;
  of: number;
}

export interface SweepEntry {
  value: number;
  isVoting: boolean;
  fireRate: CountPair;
  /** `delta` at this swept point — absent when a gate above rule (i) already
   * closed the route, so no lift was ever computed at this point either. */
  delta?: number;
  deltaPositive?: boolean;
  /** `n1 >= MIN_BUCKET_N && n2 >= MIN_BUCKET_N` at THIS swept value — the
   * same ambiguity-ledger discipline the tercile/bracket cells use, applied
   * uniformly: a swept point that cannot itself support the floor is
   * printed and not read either. */
  readable: boolean;
}

export interface SignCondition {
  passing: number;
  of: number;
  passes: boolean;
}

export interface CellEntry {
  label: string;
  fireRate: CountPair;
  delta?: number;
  deltaPositive?: boolean;
  /** `n1 >= MIN_BUCKET_N && n2 >= MIN_BUCKET_N` within this cell — an
   * unreadable cell is printed and never read (SPEC-0053's own ambiguity
   * ledger discipline). */
  readable: boolean;
}

export interface LiftMeasure {
  lift: number;
  counts: CountPair;
}

export interface ControlRun {
  seed: number;
  delta: number;
  ceiling: number;
  passes: boolean;
}

export type BarGate =
  | "insufficient-population"
  | "ii" // coverage kill
  | "v" // power kill
  | "iii" // base-rate kill
  | "pending-control" // rule (i) would pass; controls not run yet
  | "i" // marginal-contribution / sweep / tercile / bracket kill
  | "iv" // control kill
  | "pass";

export interface BarReport {
  insufficientPopulation: boolean;
  populationSize: number;
  /** The population's complement at the voting trigger — "episodes where the
   * trigger under test does NOT fire", drawn from the identical intersection
   * (§The referee is not a subset). */
  refereeSize: number;
  coverage: { n1: number; n2: number; passes: boolean };
  power: { mdePercentagePoints: number; mdeLift: number; passes: boolean };
  /** `rate(Y | population)` — unconditional, no trigger read. */
  baseRate: CountPair;
  /** `S_joint` ("wasted") fire rate at the voting point. */
  fireRate: CountPair;
  gate: BarGate;
  lift?: {
    joint: LiftMeasure;
    price: LiftMeasure;
    payoff: LiftMeasure;
    delta: number;
    tieRulePasses: boolean;
  };
  sweep?: {
    priceThreshold: SweepEntry[];
    payoffWindow: SweepEntry[];
    priceThresholdCondition: SignCondition;
    payoffWindowCondition: SignCondition;
  };
  terciles?: {
    gameMinute: CellEntry[];
    duration: CellEntry[];
    gameMinuteCondition: SignCondition;
    durationCondition: SignCondition;
  };
  bracketArm?: {
    bands: CellEntry[];
    condition: SignCondition;
    noBracket: number;
  };
  /** Condition 6 — reported, never gating. */
  roleArm?: {
    entries: CellEntry[];
    disagreesInSign: boolean;
    noRole: number;
  };
  /** All of: voting delta >= margin, threshold-sweep sign, window-sweep
   * sign, both tercile signs, bracket sign. */
  ruleIPasses?: boolean;
  control?:
    | { ran: false; reason: string }
    | {
        ran: true;
        shuffle: ControlRun;
        placebo: ControlRun;
        passes: boolean;
      };
}

// ------------------------------------------------------------- price/payoff

function minuteIndexOf(seconds: number): number {
  return Math.floor(seconds / 60);
}

/**
 * `price` (§Behaviour, fourth amendment) — the measured `goldLost` step when
 * present, independent of any window; otherwise the victim's own growth-rate
 * SHORTFALL across the death at the given window: growth in the `W`-second
 * window BEFORE the death minus growth in the equal window AFTER it.
 * Positive ⇒ growth dropped ⇒ the death was expensive. `undefined` when
 * neither ingredient can be read (no `goldLost` AND the fallback's window
 * runs off either end of the victim's own series).
 */
export function priceAtWindow(
  episode: TradeOutcomeEpisode,
  windowSeconds: PayoffWindowSeconds,
): number | undefined {
  if (episode.goldLost !== undefined) return episode.goldLost;
  const nw = episode.victimNetworthPerMinute;
  if (nw === undefined) return undefined;
  const windowMinutes = windowSeconds / 60;
  const m = minuteIndexOf(episode.timeSeconds);
  const before = nw[m - windowMinutes];
  const at = nw[m];
  const after = nw[m + windowMinutes];
  if (before === undefined || at === undefined || after === undefined) {
    return undefined;
  }
  return at - before - (after - at);
}

/**
 * `payoff` (§Behaviour) — true when ANY ally on the victim's team either
 * secured a kill within `windowSeconds` after the death, or had their own
 * `networthPerMinute` LEVEL rise faster in the window after than in the
 * equal window before (a positive acceleration). `undefined` only when NO
 * ally carries either ingredient at all — a single ally's own missing
 * ingredient never poisons another ally's usable one.
 */
export function payoffAtWindow(
  episode: TradeOutcomeEpisode,
  windowSeconds: PayoffWindowSeconds,
): boolean | undefined {
  const windowMinutes = windowSeconds / 60;
  const m = minuteIndexOf(episode.timeSeconds);
  let computable = false;
  for (const ally of episode.allies) {
    if (ally.killTimesSeconds !== undefined) {
      computable = true;
      const fired = ally.killTimesSeconds.some(
        (t) =>
          t > episode.timeSeconds && t <= episode.timeSeconds + windowSeconds,
      );
      if (fired) return true;
    }
    const nw = ally.networthPerMinute;
    if (nw !== undefined) {
      const before = nw[m - windowMinutes];
      const at = nw[m];
      const after = nw[m + windowMinutes];
      if (before !== undefined && at !== undefined && after !== undefined) {
        computable = true;
        const acceleration = after - at - (at - before);
        if (acceleration > 0) return true;
      }
    }
  }
  return computable ? false : undefined;
}

/** §The bar sweep — "expensive" is defined against the same-population,
 * same-minute median (SPEC-0067 §B.2's convention, reused). */
export function priceHighFires(
  price: number,
  sameMinuteMedian: number,
  threshold: PriceThreshold,
): boolean {
  return sameMinuteMedian > 0 && price >= threshold * sameMinuteMedian;
}

/** §The joint signal — `S_joint` IS the "wasted" predicate: price high AND
 * payoff does not fire. The only branch licensed to carry `kind: "coaching"`. */
export function jointWastedFires(
  priceHigh: boolean,
  payoffFired: boolean,
): boolean {
  return priceHigh && !payoffFired;
}

function medianPriceByMinute(
  rows: readonly TradeOutcomeEpisode[],
  window: PayoffWindowSeconds,
): Map<number, number> {
  const byMinute = new Map<number, number[]>();
  for (const row of rows) {
    const price = priceAtWindow(row, window);
    if (price === undefined) continue;
    const m = minuteIndexOf(row.timeSeconds);
    const list = byMinute.get(m) ?? [];
    list.push(price);
    byMinute.set(m, list);
  }
  const medians = new Map<number, number>();
  for (const [m, list] of byMinute) medians.set(m, percentile(list, 0.5) ?? 0);
  return medians;
}

interface RowTrigger {
  row: TradeOutcomeEpisode;
  computable: boolean;
  priceHigh: boolean;
  payoffFired: boolean;
}

function triggersAt(
  rows: readonly TradeOutcomeEpisode[],
  threshold: PriceThreshold,
  window: PayoffWindowSeconds,
): RowTrigger[] {
  const medians = medianPriceByMinute(rows, window);
  return rows.map((row) => {
    const price = priceAtWindow(row, window);
    const payoff = payoffAtWindow(row, window);
    if (price === undefined || payoff === undefined) {
      return { row, computable: false, priceHigh: false, payoffFired: false };
    }
    const median = medians.get(minuteIndexOf(row.timeSeconds)) ?? 0;
    return {
      row,
      computable: true,
      priceHigh: priceHighFires(price, median, threshold),
      payoffFired: payoff,
    };
  });
}

// --------------------------------------------------------- lift primitives

export function conditionalRate(pair: CountPair): number {
  return pair.of === 0 ? 0 : pair.n / pair.of;
}

/** `lift(trigger) = rate(Y | trigger fires) / rate(Y | population)` — the
 * SPEC-0053/0065/0066 comparator shape, reused rather than re-derived. */
export function liftOf(conditional: CountPair, population: CountPair): number {
  const base = conditionalRate(population);
  return base === 0 ? Number.NaN : conditionalRate(conditional) / base;
}

/** `delta = lift(S_joint) - max(lift(S_price), lift(S_payoff))`. */
export function marginalDelta(
  jointLift: number,
  priceLift: number,
  payoffLift: number,
): number {
  return jointLift - Math.max(priceLift, payoffLift);
}

/** The tie rule — inclusive (`>=`, not `>`): at exactly `MIN_LIFT_MARGIN` the
 * bar PASSES, deliberately, so it is never missed by an unmeasurable,
 * sub-display-precision amount. */
export function tieRulePasses(
  delta: number,
  margin: number = MIN_LIFT_MARGIN,
): boolean {
  return delta >= margin;
}

// ------------------------------------------------------- population helper

function yPair(rows: readonly TradeOutcomeEpisode[]): CountPair {
  return { n: rows.filter((r) => r.y).length, of: rows.length };
}

interface AxisResult {
  fireRate: CountPair;
  jointPair: CountPair;
  pricePair: CountPair;
  payoffPair: CountPair;
  jointLift: number;
  priceLift: number;
  payoffLift: number;
  delta: number;
  populationSize: number;
}

/**
 * The one function every sweep point, tercile cell, bracket band, role
 * bucket, and the voting-point lift itself all call — a single code path so
 * a shuffled or placebo INPUT is the only thing that can ever differ from a
 * real one.
 */
function axisResultAt(
  rows: readonly TradeOutcomeEpisode[],
  threshold: PriceThreshold,
  window: PayoffWindowSeconds,
): AxisResult | undefined {
  const triggers = triggersAt(rows, threshold, window);
  const population = triggers.filter((t) => t.computable);
  if (population.length === 0) return undefined;

  const jointFiring = population.filter((t) =>
    jointWastedFires(t.priceHigh, t.payoffFired),
  );
  const priceFiring = population.filter((t) => t.priceHigh);
  const payoffFiring = population.filter((t) => t.payoffFired);

  const populationYPair = yPair(population.map((t) => t.row));
  const jointPair = yPair(jointFiring.map((t) => t.row));
  const pricePair = yPair(priceFiring.map((t) => t.row));
  const payoffPair = yPair(payoffFiring.map((t) => t.row));

  const jointLift = liftOf(jointPair, populationYPair);
  const priceLift = liftOf(pricePair, populationYPair);
  const payoffLift = liftOf(payoffPair, populationYPair);

  return {
    fireRate: { n: jointFiring.length, of: population.length },
    jointPair,
    pricePair,
    payoffPair,
    jointLift,
    priceLift,
    payoffLift,
    delta: marginalDelta(jointLift, priceLift, payoffLift),
    populationSize: population.length,
  };
}

function cellReadable(axis: AxisResult | undefined): boolean {
  if (axis === undefined) return false;
  const n1 = axis.fireRate.n;
  const n2 = axis.populationSize - n1;
  return n1 >= MIN_BUCKET_N && n2 >= MIN_BUCKET_N;
}

function signCondition(
  entries: readonly { readable: boolean; deltaPositive?: boolean }[],
  threshold: number,
  of: number,
): SignCondition {
  const passing = entries.filter(
    (e) => e.readable && e.deltaPositive === true,
  ).length;
  return { passing, of, passes: passing >= threshold };
}

// --------------------------------------------------------------- terciles

function tercileCutsOf(values: readonly number[]): [number, number] {
  const sorted = [...values].sort((a, b) => a - b);
  return [percentile(sorted, 1 / 3) ?? 0, percentile(sorted, 2 / 3) ?? 0];
}

function tercileIndexOf(value: number, c1: number, c2: number): 0 | 1 | 2 {
  if (value <= c1) return 0;
  if (value <= c2) return 1;
  return 2;
}

const TERCILE_LABELS = [
  "tercile 1 (low)",
  "tercile 2 (mid)",
  "tercile 3 (high)",
] as const;

function tercileEntries(
  populationRows: readonly TradeOutcomeEpisode[],
  keyOf: (row: TradeOutcomeEpisode) => number,
): CellEntry[] {
  const [c1, c2] = tercileCutsOf(populationRows.map(keyOf));
  const buckets: TradeOutcomeEpisode[][] = [[], [], []];
  for (const row of populationRows) {
    buckets[tercileIndexOf(keyOf(row), c1, c2)]!.push(row);
  }
  return buckets.map((subset, index) => {
    const axis = axisResultAt(subset, PRICE_THRESHOLD_VOTE, PAYOFF_WINDOW_VOTE);
    return {
      label: TERCILE_LABELS[index]!,
      fireRate: axis?.fireRate ?? { n: 0, of: 0 },
      delta: axis?.delta,
      deltaPositive: axis === undefined ? undefined : axis.delta > 0,
      readable: cellReadable(axis),
    };
  });
}

// --------------------------------------------------------------- brackets

const PUBLIC_BRACKET_BANDS: readonly Bracket[] = [
  "herald",
  "crusader",
  "legend",
  "divine",
];

function bracketEntries(populationRows: readonly TradeOutcomeEpisode[]): {
  bands: CellEntry[];
  noBracket: number;
} {
  const withBracket = populationRows.filter((r) => r.bracket !== undefined);
  const noBracket = populationRows.length - withBracket.length;
  const bands = PUBLIC_BRACKET_BANDS.map((band) => {
    const subset = withBracket.filter(
      (r) => bracketPairKey(r.bracket!) === band,
    );
    const axis = axisResultAt(subset, PRICE_THRESHOLD_VOTE, PAYOFF_WINDOW_VOTE);
    return {
      label: band,
      fireRate: axis?.fireRate ?? { n: 0, of: 0 },
      delta: axis?.delta,
      deltaPositive: axis === undefined ? undefined : axis.delta > 0,
      readable: cellReadable(axis),
    };
  });
  return { bands, noBracket };
}

// ------------------------------------------------------------------ roles

function roleEntries(populationRows: readonly TradeOutcomeEpisode[]): {
  entries: CellEntry[];
  disagreesInSign: boolean;
  noRole: number;
} {
  const withRole = populationRows.filter((r) => r.role !== undefined);
  const noRole = populationRows.length - withRole.length;
  const entries = (["core", "support"] as const).map((role) => {
    const subset = withRole.filter((r) => r.role === role);
    const axis = axisResultAt(subset, PRICE_THRESHOLD_VOTE, PAYOFF_WINDOW_VOTE);
    return {
      label: role,
      fireRate: axis?.fireRate ?? { n: 0, of: 0 },
      delta: axis?.delta,
      deltaPositive: axis === undefined ? undefined : axis.delta > 0,
      readable: cellReadable(axis),
    };
  });
  const signs = entries
    .filter((e) => e.deltaPositive !== undefined)
    .map((e) => e.deltaPositive);
  const disagreesInSign = new Set(signs).size > 1;
  return { entries, disagreesInSign, noRole };
}

// -------------------------------------------------------------------- sweep

function sweepAxis<T extends number>(
  rows: readonly TradeOutcomeEpisode[],
  values: readonly T[],
  votingValue: T,
  runAt: (value: T) => AxisResult | undefined,
): SweepEntry[] {
  return values.map((value) => {
    const axis = runAt(value);
    return {
      value,
      isVoting: value === votingValue,
      fireRate: axis?.fireRate ?? { n: 0, of: 0 },
      delta: axis?.delta,
      deltaPositive: axis === undefined ? undefined : axis.delta > 0,
      readable: cellReadable(axis),
    };
  });
}

// ---------------------------------------------------------------- verdict

function emptyReport(): BarReport {
  return {
    insufficientPopulation: true,
    populationSize: 0,
    refereeSize: 0,
    coverage: { n1: 0, n2: 0, passes: false },
    power: {
      mdePercentagePoints: 0,
      mdeLift: Number.POSITIVE_INFINITY,
      passes: false,
    },
    baseRate: { n: 0, of: 0 },
    fireRate: { n: 0, of: 0 },
    gate: "insufficient-population",
  };
}

/**
 * The real run (or a transformed one — {@link shuffleAssignment} and
 * {@link placeboOffset} both feed their output through THIS SAME function).
 * Computes coverage and power FIRST, from bucket sizes and the population
 * base rate alone; computes no lift, sweep, tercile or bracket arm until
 * both clear (the master instruction this plan was executed under).
 */
export function computeVerdict(
  rows: readonly TradeOutcomeEpisode[],
): BarReport {
  const votingTriggers = triggersAt(
    rows,
    PRICE_THRESHOLD_VOTE,
    PAYOFF_WINDOW_VOTE,
  );
  const population = votingTriggers.filter((t) => t.computable);
  const populationSize = population.length;
  if (populationSize === 0) return emptyReport();

  const populationRows = population.map((t) => t.row);
  const jointFiring = population.filter((t) =>
    jointWastedFires(t.priceHigh, t.payoffFired),
  );
  const n1 = jointFiring.length;
  const n2 = populationSize - n1;
  const baseRate = yPair(populationRows);
  const fireRate = { n: n1, of: populationSize };

  const coveragePasses = n1 >= MIN_BUCKET_N && n2 >= MIN_BUCKET_N;
  const p = conditionalRate(baseRate);
  // `mdeFraction` is on the SAME 0..1 scale as `p` — `MDE_lift = MDE_pp / p`
  // is a ratio of two same-scale quantities, so it is correct whichever
  // scale is used, but the DISPLAY quantity `MDE_pp` is percentage POINTS
  // (×100), never the bare fraction — printing the fraction as "pp" reads a
  // real ~8.8-point MDE as an implausible ~0.1-point one.
  const mdeFraction =
    p > 0 && p < 1
      ? MDE_Z_SUM * Math.sqrt(p * (1 - p) * (1 / n1 + 1 / n2))
      : Number.POSITIVE_INFINITY;
  const mdePercentagePoints = mdeFraction * 100;
  const mdeLift = p > 0 ? mdeFraction / p : Number.POSITIVE_INFINITY;
  const powerPasses = coveragePasses && mdeLift <= MIN_LIFT_MARGIN;

  const report: BarReport = {
    insufficientPopulation: false,
    populationSize,
    refereeSize: n2,
    coverage: { n1, n2, passes: coveragePasses },
    power: { mdePercentagePoints, mdeLift, passes: powerPasses },
    baseRate,
    fireRate,
    gate: "ii",
  };

  if (!coveragePasses) {
    report.gate = "ii";
    return report;
  }
  if (!powerPasses) {
    report.gate = "v";
    return report;
  }

  const fireShare = conditionalRate(fireRate);
  if (fireShare > BASE_RATE_KILL_CEILING) {
    report.gate = "iii";
    return report;
  }

  // --- rule (i): lift, sweep, tercile arms, bracket arm, role arm -------
  const voting = axisResultAt(
    populationRows,
    PRICE_THRESHOLD_VOTE,
    PAYOFF_WINDOW_VOTE,
  )!;
  const votingPasses = tieRulePasses(voting.delta, MIN_LIFT_MARGIN);

  report.lift = {
    joint: { lift: voting.jointLift, counts: voting.jointPair },
    price: { lift: voting.priceLift, counts: voting.pricePair },
    payoff: { lift: voting.payoffLift, counts: voting.payoffPair },
    delta: voting.delta,
    tieRulePasses: votingPasses,
  };

  const priceThresholdSweep = sweepAxis(
    populationRows,
    PRICE_THRESHOLD_SWEEP,
    PRICE_THRESHOLD_VOTE,
    (value) => axisResultAt(populationRows, value, PAYOFF_WINDOW_VOTE),
  );
  const payoffWindowSweep = sweepAxis(
    populationRows,
    PAYOFF_WINDOW_SWEEP,
    PAYOFF_WINDOW_VOTE,
    (value) => axisResultAt(populationRows, PRICE_THRESHOLD_VOTE, value),
  );
  const priceThresholdCondition = signCondition(priceThresholdSweep, 2, 3);
  const payoffWindowCondition = signCondition(payoffWindowSweep, 2, 3);
  report.sweep = {
    priceThreshold: priceThresholdSweep,
    payoffWindow: payoffWindowSweep,
    priceThresholdCondition,
    payoffWindowCondition,
  };

  const gameMinuteEntries = tercileEntries(
    populationRows,
    (r) => r.timeSeconds,
  );
  const durationEntries = tercileEntries(
    populationRows,
    (r) => r.durationSeconds,
  );
  const gameMinuteCondition = signCondition(gameMinuteEntries, 2, 3);
  const durationCondition = signCondition(durationEntries, 2, 3);
  report.terciles = {
    gameMinute: gameMinuteEntries,
    duration: durationEntries,
    gameMinuteCondition,
    durationCondition,
  };

  const { bands, noBracket } = bracketEntries(populationRows);
  const bracketCondition = signCondition(bands, 3, 4);
  report.bracketArm = { bands, condition: bracketCondition, noBracket };

  const {
    entries: roleEntriesList,
    disagreesInSign,
    noRole,
  } = roleEntries(populationRows);
  report.roleArm = { entries: roleEntriesList, disagreesInSign, noRole };

  const ruleIPasses =
    votingPasses &&
    priceThresholdCondition.passes &&
    payoffWindowCondition.passes &&
    gameMinuteCondition.passes &&
    durationCondition.passes &&
    bracketCondition.passes;
  report.ruleIPasses = ruleIPasses;
  report.gate = ruleIPasses ? "pending-control" : "i";
  return report;
}

// ------------------------------------------------------------- controls

function fisherYates(indices: readonly number[], rng: () => number): number[] {
  const arr = [...indices];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const a = arr[i]!;
    const b = arr[j]!;
    arr[i] = b;
    arr[j] = a;
  }
  return arr;
}

/**
 * §Primary control (SHUFFLED/SWAPPED ASSIGNMENT) — pairs a random episode's
 * `price` half with a DIFFERENT random episode's `payoff` half. Draws within
 * the SAME minute-bucket as the episode being paired (the artefact fix: an
 * unconstrained shuffle would also break the death's time alignment with
 * `Y`); where a minute-bucket has too few candidates, permutes only the
 * `payoff` label globally, keeping `Y` and `price` anchored to the real
 * death — never an unconstrained within-match shuffle.
 */
export function shuffleAssignment(
  rows: readonly TradeOutcomeEpisode[],
  rng: () => number,
): TradeOutcomeEpisode[] {
  const allies = rows.map((r) => r.allies);
  const newAllies: (readonly AllySeries[])[] = [...allies];

  const byMinute = new Map<number, number[]>();
  rows.forEach((row, index) => {
    const m = minuteIndexOf(row.timeSeconds);
    const list = byMinute.get(m) ?? [];
    list.push(index);
    byMinute.set(m, list);
  });

  const leftovers: number[] = [];
  for (const indices of byMinute.values()) {
    if (indices.length < 2) {
      leftovers.push(...indices);
      continue;
    }
    const shuffled = fisherYates(indices, rng);
    indices.forEach((originalIndex, position) => {
      newAllies[originalIndex] = allies[shuffled[position]!]!;
    });
  }
  if (leftovers.length >= 2) {
    const shuffled = fisherYates(leftovers, rng);
    leftovers.forEach((originalIndex, position) => {
      newAllies[originalIndex] = allies[shuffled[position]!]!;
    });
  }

  return rows.map((row, index) => ({ ...row, allies: newAllies[index]! }));
}

/**
 * §Secondary control (PLACEBO WINDOW) — re-anchors every episode's `payoff`
 * (and `price`'s fallback, when it is in play) window at a same-length
 * random offset elsewhere in the match, leaving `y`, `goldLost`, and every
 * ally's own arrays untouched. Slack on both sides is the widest swept
 * window (180s) so the placebo anchor stays realisable at every swept point,
 * not only the voting one.
 */
export function placeboOffset(
  rows: readonly TradeOutcomeEpisode[],
  rng: () => number,
): TradeOutcomeEpisode[] {
  const slack = PAYOFF_WINDOW_SWEEP[PAYOFF_WINDOW_SWEEP.length - 1]!;
  return rows.map((row) => {
    const earliest = slack;
    const latest = Math.max(earliest, row.durationSeconds - slack);
    if (latest <= earliest) return row;
    const offset = earliest + rng() * (latest - earliest);
    return { ...row, timeSeconds: offset };
  });
}

// ------------------------------------------------------------- top level

/**
 * The full report: coverage → power → base rate → rule (i) → control, in
 * that order, matching the spec's own checking order. Runs the shuffle and
 * placebo controls through the SAME {@link computeVerdict} the real run uses
 * — never a separate reimplementation — and only when rule (i) would
 * otherwise pass ("there is nothing to control for in a result that was
 * already dead on its own numbers").
 */
export function summarizeBar(
  rows: readonly TradeOutcomeEpisode[],
  options: { shuffleSeed?: number; placeboSeed?: number } = {},
): BarReport {
  const report = computeVerdict(rows);
  if (report.gate !== "pending-control") {
    if (
      report.gate !== "insufficient-population" &&
      report.lift !== undefined
    ) {
      report.control = {
        ran: false,
        reason:
          "route already killed before rule (i) could pass — nothing to control for",
      };
    }
    return report;
  }

  const shuffleSeed = options.shuffleSeed ?? DEFAULT_SHUFFLE_SEED;
  const placeboSeed = options.placeboSeed ?? DEFAULT_PLACEBO_SEED;

  const shuffledReport = computeVerdict(
    shuffleAssignment(rows, mulberry32(shuffleSeed)),
  );
  const placeboReport = computeVerdict(
    placeboOffset(rows, mulberry32(placeboSeed)),
  );

  const realDelta = report.lift!.delta;
  const shuffleDelta = shuffledReport.lift?.delta ?? Number.NaN;
  const placeboDelta = placeboReport.lift?.delta ?? Number.NaN;

  const shuffleCeiling = SHUFFLE_CONTROL_CEILING * realDelta;
  const shufflePasses =
    Number.isFinite(shuffleDelta) && shuffleDelta <= shuffleCeiling;
  const placeboPasses =
    Number.isFinite(placeboDelta) && placeboDelta < PLACEBO_CONTROL_CEILING;
  const controlPasses = shufflePasses && placeboPasses;

  report.control = {
    ran: true,
    shuffle: {
      seed: shuffleSeed,
      delta: shuffleDelta,
      ceiling: shuffleCeiling,
      passes: shufflePasses,
    },
    placebo: {
      seed: placeboSeed,
      delta: placeboDelta,
      ceiling: PLACEBO_CONTROL_CEILING,
      passes: placeboPasses,
    },
    passes: controlPasses,
  };
  report.gate = controlPasses ? "pass" : "iv";
  return report;
}

// --------------------------------------------------------------- formatter

/** `((n / of) * 100).toFixed(1)` with a "—" for an empty denominator —
 * `pct()` in `reportCandidates.ts:535`, reproduced rather than imported (a
 * pure `corpus/` module does not import from `scripts/`). */
function pct(n: number, of: number): string {
  return of === 0 ? "—" : `${((n / of) * 100).toFixed(1)}%`;
}

/** "702/3,170 (22.1%)" — the spec's own rounding-and-display contract: an
 * integer numerator and denominator first, a percentage never alone. */
export function formatPair(pair: CountPair): string {
  return `${pair.n.toLocaleString("en-US")}/${pair.of.toLocaleString("en-US")} (${pct(pair.n, pair.of)})`;
}

function formatCell(cell: CellEntry): string {
  const delta = cell.delta === undefined ? "n/a" : cell.delta.toFixed(3);
  const sign =
    cell.deltaPositive === undefined ? "" : cell.deltaPositive ? " +" : " -";
  return `    ${cell.label.padEnd(16)} fire ${formatPair(cell.fireRate).padEnd(20)} delta ${delta}${sign}${cell.readable ? "" : "  (n < " + MIN_BUCKET_N + " — printed, not read)"}`;
}

function formatSweepEntry(entry: SweepEntry): string {
  const mark = entry.isVoting ? "*" : " ";
  const delta = entry.delta === undefined ? "n/a" : entry.delta.toFixed(3);
  return `    ${mark}${String(entry.value).padStart(6)}  fire ${formatPair(entry.fireRate).padEnd(20)} delta ${delta}`;
}

/**
 * The full CLI report — every pre-registered figure with its raw counts,
 * per D-06/the rounding contract. `pnpm probe:trade-outcome -- --bar`'s
 * entire text output routes through this one function.
 */
export function formatBarReport(report: BarReport): string {
  const lines: string[] = [];
  lines.push(
    "trade-outcome bar (SPEC-0079) — mechanism population, pooled account:+public:",
  );
  lines.push("");
  if (report.insufficientPopulation) {
    lines.push(
      "INSUFFICIENT POPULATION — 0 episodes carried both a computable price and a computable payoff.",
    );
    return lines.join("\n");
  }
  lines.push(
    `population under test: ${report.populationSize.toLocaleString("en-US")} episodes`,
  );
  lines.push(
    `referee population (trigger does NOT fire): ${report.refereeSize.toLocaleString("en-US")} episodes`,
  );
  lines.push("");
  // Base rate and fire rate need no trigger-conditional-on-Y comparison —
  // they are population facts (D-06), printed regardless of gate outcome,
  // unlike the lift/sweep/control figures below which a coverage or power
  // kill withholds entirely (the master instruction this run was executed
  // under: "no lift is computed... no signal number is ever produced").
  lines.push(`base rate  rate(Y | population)  ${formatPair(report.baseRate)}`);
  lines.push(
    `fire rate  S_joint ("wasted")     ${formatPair(report.fireRate)}  (D-06: >50% is presumptive base-rate measurement)`,
  );
  lines.push("");
  lines.push("=== (ii) coverage — checked first, from bucket sizes alone ===");
  lines.push(
    `  n1 (S_joint fires)      ${report.coverage.n1.toLocaleString("en-US")}  (floor ${MIN_BUCKET_N})`,
  );
  lines.push(
    `  n2 (S_joint does not)   ${report.coverage.n2.toLocaleString("en-US")}  (floor ${MIN_BUCKET_N})`,
  );
  lines.push(
    `  verdict: ${report.coverage.passes ? "PASS" : "KILL (ii) — coverage"}`,
  );
  if (!report.coverage.passes) {
    lines.push("");
    lines.push(
      "No lift is computed. This is a coverage fact, not truth about the route.",
    );
    return lines.join("\n");
  }
  lines.push("");
  lines.push("=== (v) power — checked second, before any lift is computed ===");
  lines.push(
    `  MDE     ${report.power.mdePercentagePoints.toFixed(1)} pp   MDE_lift ${report.power.mdeLift.toFixed(3)}   margin ${MIN_LIFT_MARGIN}`,
  );
  lines.push(
    `  verdict: ${report.power.passes ? "PASS" : "KILL (v) — underpowered"}`,
  );
  if (!report.power.passes) {
    lines.push("");
    lines.push(
      "No lift is computed. This population's bucket sizes could not distinguish the bar's own effect size from noise.",
    );
    return lines.join("\n");
  }
  lines.push("");
  lines.push(
    `=== (iii) base-rate kill: ${report.gate === "iii" ? "FIRED" : "clear"} ===`,
  );
  if (report.gate === "iii") {
    lines.push(
      "The 'wasted' trigger fires on a majority of laning deaths — killed regardless of delta.",
    );
    return lines.join("\n");
  }
  if (report.lift === undefined) return lines.join("\n");

  lines.push("");
  lines.push(
    "=== (i) marginal contribution — the join vs its own best single ingredient ===",
  );
  lines.push(
    `  S_joint (wasted)   lift ${report.lift.joint.lift.toFixed(3)}   ${formatPair(report.lift.joint.counts)}`,
  );
  lines.push(
    `  S_price alone      lift ${report.lift.price.lift.toFixed(3)}   ${formatPair(report.lift.price.counts)}`,
  );
  lines.push(
    `  S_payoff alone     lift ${report.lift.payoff.lift.toFixed(3)}   ${formatPair(report.lift.payoff.counts)}`,
  );
  lines.push(
    `  delta = ${report.lift.delta.toFixed(3)}   (margin ${MIN_LIFT_MARGIN})   voting pair ${report.lift.tieRulePasses ? "PASSES" : "FAILS"}`,
  );

  if (report.sweep !== undefined) {
    lines.push("");
    lines.push("  PRICE_THRESHOLD sweep (* = voting value):");
    report.sweep.priceThreshold.forEach((e) => lines.push(formatSweepEntry(e)));
    lines.push(
      `    sign condition: ${report.sweep.priceThresholdCondition.passing} of ${report.sweep.priceThresholdCondition.of} — ${report.sweep.priceThresholdCondition.passes ? "PASS" : "FAIL"}`,
    );
    lines.push("  PAYOFF_WINDOW_SECONDS sweep (* = voting value):");
    report.sweep.payoffWindow.forEach((e) => lines.push(formatSweepEntry(e)));
    lines.push(
      `    sign condition: ${report.sweep.payoffWindowCondition.passing} of ${report.sweep.payoffWindowCondition.of} — ${report.sweep.payoffWindowCondition.passes ? "PASS" : "FAIL"}`,
    );
  }
  if (report.terciles !== undefined) {
    lines.push("");
    lines.push("  game-minute terciles:");
    report.terciles.gameMinute.forEach((c) => lines.push(formatCell(c)));
    lines.push(
      `    sign condition: ${report.terciles.gameMinuteCondition.passing} of ${report.terciles.gameMinuteCondition.of} — ${report.terciles.gameMinuteCondition.passes ? "PASS" : "FAIL"}`,
    );
    lines.push("  duration terciles:");
    report.terciles.duration.forEach((c) => lines.push(formatCell(c)));
    lines.push(
      `    sign condition: ${report.terciles.durationCondition.passing} of ${report.terciles.durationCondition.of} — ${report.terciles.durationCondition.passes ? "PASS" : "FAIL"}`,
    );
  }
  if (report.bracketArm !== undefined) {
    lines.push("");
    lines.push(
      `  public rank bands (${report.bracketArm.noBracket} episode(s) carry no bracket):`,
    );
    report.bracketArm.bands.forEach((c) => lines.push(formatCell(c)));
    lines.push(
      `    sign condition: ${report.bracketArm.condition.passing} of ${report.bracketArm.condition.of} — ${report.bracketArm.condition.passes ? "PASS" : "FAIL"}`,
    );
  }
  if (report.roleArm !== undefined) {
    lines.push("");
    lines.push(
      `  coarse role (reported only, never gating; ${report.roleArm.noRole} episode(s) carry no role):`,
    );
    report.roleArm.entries.forEach((c) => lines.push(formatCell(c)));
    if (report.roleArm.disagreesInSign) {
      lines.push(
        "    ⚠ role arm disagrees in sign — printed as a caveat on any pass.",
      );
    }
  }

  lines.push("");
  lines.push(
    `rule (i) verdict: ${report.ruleIPasses ? "would PASS — controls run" : "KILL (i) — marginal contribution / sweep / tercile / bracket sign"}`,
  );

  if (report.control !== undefined) {
    lines.push("");
    lines.push("=== (iv) controls ===");
    if (!report.control.ran) {
      lines.push(`  not run — ${report.control.reason}`);
    } else {
      lines.push(
        `  shuffled/swapped assignment  delta ${report.control.shuffle.delta.toFixed(3)}  ceiling ${report.control.shuffle.ceiling.toFixed(3)}  ${report.control.shuffle.passes ? "PASS" : "FAIL"}`,
      );
      lines.push(
        `  placebo window                delta ${report.control.placebo.delta.toFixed(3)}  ceiling < ${report.control.placebo.ceiling.toFixed(3)}  ${report.control.placebo.passes ? "PASS" : "FAIL"}`,
      );
    }
  }

  lines.push("");
  lines.push(`FINAL GATE: ${report.gate}`);
  return lines.join("\n");
}
