/**
 * The sizing invariant (SPEC-0036 §d). Playback is perishable and backfill is
 * impossible (ADR-0013), so a subscription sold past the call budget is not a
 * refund case — the matches we fail to capture are permanently lost corpus for
 * that customer. Capacity is therefore computed FROM the measured budget and
 * refused at grant time, loudly, rather than discovered during a drain.
 */

export interface CapacityInputs {
  /** M — new matches per account per week (founder rate, ADR-0013). */
  newMatchesPerWeek: number;
  /** W — in-window matches per account (~150 per 60-day window, same source). */
  inWindowMatches: number;
  /** f — fraction the vendor never parses (~75% coverage, patchy boundary). */
  neverParsesFraction: number;
  /**
   * S — safety factor. Covers three known unknowns at once: the patchy
   * coverage may re-measure worse, interactive traffic grows, and the etalon
   * cohort rides the same daily cap.
   */
  safetyFactor: number;
}

/**
 * Each number is measured, not chosen. Sources are named per field above; all
 * four come from the ADR-0013 coverage work and the founder's own match rate.
 */
export const CAPACITY_INPUTS: CapacityInputs = {
  newMatchesPerWeek: 18,
  inWindowMatches: 150,
  neverParsesFraction: 0.25,
  safetyFactor: 2,
};

/**
 * C — vendor calls one entitled account costs per week.
 *
 * `2 × M` because the drain both ingests and captures each new match (founder
 * decision D-1: an entitled stranger with no ingest would have zero capture
 * candidates forever). `f × W` is the weekly empty-retry pass over matches the
 * vendor has not parsed — and it is a WEEKLY term only because the drain
 * retries an empty match at most once per UTC week (§c.5). Drop that cadence
 * and this term is off by ×7, which makes the whole formula fiction.
 *
 * Rounded up: a call is an integer, and rounding the cost of a customer DOWN
 * is the direction that oversells.
 */
export function weeklyCallsPerAccount(
  inputs: CapacityInputs = CAPACITY_INPUTS,
): number {
  return Math.ceil(
    2 * inputs.newMatchesPerWeek +
      inputs.neverParsesFraction * inputs.inWindowMatches,
  );
}

/**
 * How many accounts we may promise capture to at a given daily call cap.
 *
 * At the shipped default (1500 calls/day → A = 10 500/week) this is 70. There
 * is deliberately NO override (founder decision D-4): the sanctioned lever is
 * raising `CAPTURE_DAILY_CALL_CAP`, which moves the formula's input rather
 * than bypassing its output.
 */
export function maxEntitled(
  dailyCallCap: number,
  inputs: CapacityInputs = CAPACITY_INPUTS,
): number {
  const weeklyCapacity = 7 * dailyCallCap;
  return Math.floor(
    weeklyCapacity / (weeklyCallsPerAccount(inputs) * inputs.safetyFactor),
  );
}

/** The capacity block the console renders and the 422 quotes. */
export interface CapacityReport {
  granted: number;
  max: number;
  formulaInputs: CapacityInputs & {
    dailyCallCap: number;
    weeklyCallsPerAccount: number;
    weeklyCapacity: number;
  };
}

export function capacityReport(
  granted: number,
  dailyCallCap: number,
  inputs: CapacityInputs = CAPACITY_INPUTS,
): CapacityReport {
  return {
    granted,
    max: maxEntitled(dailyCallCap, inputs),
    formulaInputs: {
      ...inputs,
      dailyCallCap,
      weeklyCallsPerAccount: weeklyCallsPerAccount(inputs),
      weeklyCapacity: 7 * dailyCallCap,
    },
  };
}
