/**
 * The period gate's null model (SPEC-0002): the best/worst window scan as a
 * pure function, plus the machinery to re-run it over reshuffles of the
 * player's own win/loss order. The scan reads ONLY the win flags — that is
 * what makes "permute `won`, keep everything else" the exact null for the
 * window selection (same player, same overall winrate, no temporal
 * structure).
 *
 * Everything here is deterministic and Node-free (core-portability rule):
 * randomness comes from a seeded PRNG, never `Math.random`, so
 * `analyzePeriod` stays byte-identical for identical input.
 */

/**
 * Reshuffles per gate decision. The 2026-07-29 sweep evidence behind the
 * founder's option-(a) decision was computed at 200 (`pnpm period:sweep`
 * default) — the shipped gate repeats that measurement, not a cousin of it.
 *
 * Estimator stability, measured 2026-08-03 on the founder's 1587 cached
 * summaries and the test fixtures: the null's p95 moves at most one window
 * quantum (5 pp at window 20) across seeds 1–5, and going 200 → 1000
 * shuffles moves it by the same single quantum at one size and not at all
 * elsewhere — so more shuffles buy nothing the quantisation doesn't already
 * bound. 200 shuffles of a ≤500-game scan is sub-millisecond; the choice is
 * about estimator stability, not cost.
 */
export const GATE_SHUFFLES = 200;
/** Fixed seed: the gate is a deterministic function of the history. */
export const GATE_SEED = 1;

/** What one pass of the window scan saw. Never an error — a gap of 0 (or a
 *  negative sentinel when `won.length < window`) is data, not an exception;
 *  the null distribution needs every outcome, uncensored. */
export interface WindowScan {
  bestStart: number;
  worstStart: number;
  bestWins: number;
  worstWins: number;
  /** (bestWins − worstWins) / window, the winrate gap in 0..1. */
  gap: number;
}

/** mulberry32 — seeded PRNG, pure arithmetic. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The single rolling-sum best/worst window scan over a win/loss sequence.
 * Ties resolve to the most recent stretch — recent habits matter more.
 *
 * Callers guarantee `won.length >= window` (analyzePeriod's MIN_HISTORY_GAMES
 * floor is above both window sizes); on shorter input no window exists and
 * the scan reports its initial sentinels (gap < 0).
 */
export function scanWindows(
  won: readonly boolean[],
  window: number,
): WindowScan {
  let bestStart = 0;
  let worstStart = 0;
  let bestWins = -1;
  let worstWins = window + 1;
  let wins = 0;
  for (let i = 0; i < won.length; i += 1) {
    if (won[i]!) wins += 1;
    if (i < window - 1) continue;
    if (i >= window && won[i - window]!) wins -= 1;
    const start = i - window + 1;
    if (wins >= bestWins) {
      bestWins = wins;
      bestStart = start;
    }
    if (wins <= worstWins) {
      worstWins = wins;
      worstStart = start;
    }
  }
  return {
    bestStart,
    worstStart,
    bestWins,
    worstWins,
    gap: (bestWins - worstWins) / window,
  };
}

/** Nearest-rank percentile; `at` is 0..1. Undefined on an empty sample. */
export function percentile(
  values: readonly number[],
  at: number,
): number | undefined {
  if (values.length === 0) return undefined;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.ceil(at * sorted.length);
  return sorted[Math.min(Math.max(rank, 1), sorted.length) - 1]!;
}

/**
 * The uncensored null: Fisher–Yates reshuffles of the win/loss order, each
 * re-scanned by the same {@link scanWindows} the real pass uses. EVERY
 * shuffle contributes its gap — nothing is gated out. (The sweep's original
 * p95 only collected shuffles that had already cleared the old fixed gate,
 * which silently baked that gate into the "null"; a gate built on this
 * function must never repeat that.)
 *
 * Each shuffle permutes the ORIGINAL order (independent permutations under
 * one continuing PRNG), so the distribution does not drift with shuffle
 * count.
 */
export function shuffledGaps(
  won: readonly boolean[],
  window: number,
  shuffles: number = GATE_SHUFFLES,
  seed: number = GATE_SEED,
): number[] {
  const random = mulberry32(seed);
  const gaps: number[] = [];
  for (let s = 0; s < shuffles; s += 1) {
    const shuffled = [...won];
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
    }
    gaps.push(scanWindows(shuffled, window).gap);
  }
  return gaps;
}
