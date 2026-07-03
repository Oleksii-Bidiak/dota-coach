/**
 * Ranked medal cohorts, lowest to highest. Benchmarks are always relative to
 * the player's own bracket (see docs/adr/0005-benchmark-sourcing-and-analysis-stack.md).
 */
export const BRACKETS = [
  "herald",
  "guardian",
  "crusader",
  "archon",
  "legend",
  "ancient",
  "divine",
  "immortal",
] as const;

export type Bracket = (typeof BRACKETS)[number];

/**
 * Roles as position numbers (the domain-standard vocabulary):
 * pos1 carry · pos2 mid · pos3 offlane · pos4 soft support · pos5 hard support.
 * Metrics are role-weighted — never judge a pos5 on net worth.
 */
export const ROLES = ["pos1", "pos2", "pos3", "pos4", "pos5"] as const;

export type Role = (typeof ROLES)[number];

/**
 * Maps a vendor rank tier (OpenDota `rank_tier` / STRATZ `seasonRank`; two
 * digits — tens = medal 1–8, ones = stars, e.g. 54 = Legend ★4) to the bracket
 * used for benchmarking. Returns `undefined` for uncalibrated players
 * (null/0) and out-of-range values.
 */
export function bracketFromRankTier(
  rankTier: number | null | undefined,
): Bracket | undefined {
  if (rankTier == null) return undefined;
  const medal = Math.floor(rankTier / 10);
  if (medal < 1) return undefined;
  return BRACKETS[medal - 1];
}
