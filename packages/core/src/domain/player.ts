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
