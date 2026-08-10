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
 * Benchmark data aggregates by bracket PAIR (ADR-0005 addendum — per-medal
 * aggregates don't exist upstream). The pairs, lowest to highest:
 * Herald+Guardian · Crusader+Archon · Legend+Ancient · Divine+Immortal.
 * A pair is represented by either of its medals; `bracketPairUp` returns the
 * LOWER medal of the next pair up (a stable cache/query key), or undefined
 * for the top pair — bracket-comparison lessons stay silent there
 * (SPEC-0005 §3).
 */
const PAIR_UP: Partial<Record<Bracket, Bracket>> = {
  herald: "crusader",
  guardian: "crusader",
  crusader: "legend",
  archon: "legend",
  legend: "divine",
  ancient: "divine",
};

export function bracketPairUp(bracket: Bracket): Bracket | undefined {
  return PAIR_UP[bracket];
}

/**
 * The LOWER medal of a bracket's pair — the canonical key for anything stored
 * per pair, so `guardian` and `herald` cannot end up in two different rows of
 * the same table (ADR-0017).
 */
export function bracketPairKey(bracket: Bracket): Bracket {
  const index = BRACKETS.indexOf(bracket);
  return BRACKETS[index - (index % 2)]!;
}

/** Human label of a bracket's PAIR, e.g. "Legend+Ancient" — for lesson text. */
export function bracketPairLabel(bracket: Bracket): string {
  const capitalize = (b: Bracket): string => b[0]!.toUpperCase() + b.slice(1);
  const low = bracketPairKey(bracket);
  const high = BRACKETS[BRACKETS.indexOf(low) + 1]!;
  return `${capitalize(low)}+${capitalize(high)}`;
}

/**
 * Roles as position numbers (the domain-standard vocabulary):
 * pos1 carry · pos2 mid · pos3 offlane · pos4 soft support · pos5 hard support.
 * Metrics are role-weighted — never judge a pos5 on net worth.
 */
export const ROLES = ["pos1", "pos2", "pos3", "pos4", "pos5"] as const;

export type Role = (typeof ROLES)[number];

/** The roles whose creep score is the measure of a lane — supports are not. */
export type CoreRole = "pos1" | "pos2" | "pos3";

/**
 * One home for the core/support split, because it is a PRODUCT rule and not a
 * local convenience: a support's last hits are not a verdict on their lane, so
 * every consumer that compares farm must gate on the same predicate.
 *
 * Extracted when the third caller appeared (the SPEC-0032 C1 selector); before
 * that `detectors.ts` and `analyze.ts` each carried their own copy, which is
 * two places for the rule to drift.
 */
export const isCoreRole = (role: Role): role is CoreRole =>
  role === "pos1" || role === "pos2" || role === "pos3";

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

/** Steam64 = Steam32 + this offset; Steam64 ids exceed 2^53, hence BigInt. */
const STEAM64_OFFSET = 76561197960265728n;
/** Steam32 account ids are unsigned 32-bit. */
const STEAM32_MAX = 4294967295n;

/**
 * Extracts a Steam32 account id from whatever a player pastes: a Steam32 id,
 * a Steam64 id, or a profile URL (steamcommunity/Dotabuff/STRATZ). Returns
 * `undefined` when nothing usable is found — never guesses.
 */
export function parseSteamAccountId(input: string): number | undefined {
  // Query strings / fragments can carry unrelated digits (?date=20260704).
  const path = input.trim().split(/[?#]/)[0] ?? "";
  // The id is the last run of 6+ digits (profile URLs may carry other digits).
  const runs = path.match(/\d{6,}/g);
  const digits = runs?.[runs.length - 1];
  if (digits === undefined) return undefined;
  let value: bigint;
  try {
    value = BigInt(digits);
  } catch {
    return undefined;
  }
  if (value >= STEAM64_OFFSET) value -= STEAM64_OFFSET;
  if (value <= 0n || value > STEAM32_MAX) return undefined;
  return Number(value);
}
