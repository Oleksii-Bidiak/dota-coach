import {
  type BenchmarkMinute,
  bracketFromRankTier,
  type Bracket,
  type DeathEvent,
  type HeroBenchmark,
  type Match,
  type MatchFacts,
  type MatchSummary,
  type PlayerPerformance,
  type Role,
  ROLES,
  type WardEvent,
} from "@dotacoach/core";

import { DotaClientError } from "../errors";
import {
  heroBenchmarkResponseSchema,
  type heroStatsRowSchema,
  historyMatchSchema,
  recentMatchesSchema,
  stratzMatchSchema,
  type stratzMatchPlayerSchema,
} from "./schemas";
import type { z } from "zod";

/** `SAFE_LANE` → "safe"; anything unrecognised → undefined (never guess). */
function laneFromVendor(
  lane: string | null | undefined,
): PlayerPerformance["lane"] {
  switch (lane) {
    case "SAFE_LANE":
      return "safe";
    case "MID_LANE":
      return "mid";
    case "OFF_LANE":
      return "off";
    default:
      return undefined;
  }
}

/** `CORE`/`LIGHT_SUPPORT`/`HARD_SUPPORT` → our own coarse word. */
function laneRoleFromVendor(
  role: string | null | undefined,
): PlayerPerformance["laneRole"] {
  switch (role) {
    case "CORE":
      return "core";
    case "LIGHT_SUPPORT":
      return "light-support";
    case "HARD_SUPPORT":
      return "hard-support";
    default:
      return undefined;
  }
}

/** "POSITION_1" → "pos1"; anything unrecognised → undefined (never guess a role). */
function roleFromPosition(
  position: string | null | undefined,
): Role | undefined {
  if (position == null) return undefined;
  const slot = position.replace("POSITION_", "pos").toLowerCase();
  return (ROLES as readonly string[]).includes(slot)
    ? (slot as Role)
    : undefined;
}

/**
 * Cumulative last hits at 10:00 from the per-minute series.
 *
 * VERIFY-LIVE: assumes `lastHitsPerMinute` holds per-minute increments. If the
 * live shape is cumulative the sum will exceed the match total — that guard
 * flips to reading the series directly, and if the value still can't be
 * reconciled we omit it rather than report a wrong number.
 */
function lastHitsAtTen(
  series: number[] | null | undefined,
  totalLastHits: number,
  durationSeconds: number,
): number | undefined {
  if (series == null || series.length < 10 || durationSeconds < 600) {
    return undefined;
  }
  const summed = series.slice(0, 10).reduce((sum, v) => sum + v, 0);
  if (summed <= totalLastHits) return summed;
  const cumulative = series[Math.min(10, series.length - 1)];
  return cumulative !== undefined && cumulative <= totalLastHits
    ? cumulative
    : undefined;
}

/**
 * Cumulative last hits by match minute — `[t]` is the count at `t:00`.
 *
 * The vendor sends per-minute INCREMENTS, not a cumulative series. Re-measured
 * against the 12 frozen cases on 2026-07-28: 119 of 120 players have
 * `sum(series) <= numLastHits` and exactly one exceeds it. That inequality is
 * what carries the conclusion — a cumulative series would overshoot the total
 * by orders of magnitude, not fall just short of it.
 *
 * Only 75 of 120 reconcile EXACTLY. (An earlier version of this comment claimed
 * 118 of 120; that number does not reproduce against `eval/cases/data` and is
 * corrected here.) The shortfall trends with the incomplete trailing minute but
 * is not fully explained by it, so the reconciliation guard below stays and the
 * cause stays an open question rather than a story: a series that cannot be
 * squared with the match total is omitted, never estimated.
 */
function lastHitsByMinute(
  series: number[] | null | undefined,
  totalLastHits: number,
): number[] | undefined {
  if (series == null || series.length === 0) return undefined;
  const cumulative = [0];
  for (const increment of series) {
    cumulative.push(
      (cumulative[cumulative.length - 1] ?? 0) + (increment ?? 0),
    );
  }
  const total = cumulative[cumulative.length - 1] ?? 0;
  return total <= totalLastHits ? cumulative : undefined;
}

/**
 * Ward `type` 0 is an observer, 1 is a sentry — VERIFIED 2026-07-29, not
 * assumed. Reproduce with `pnpm --filter @dotacoach/dota-client verify:wards`
 * (0 vendor calls): across 90 frozen player-slots, no player ever placed a kind
 * they had not bought, and only item 42 tracks the team-shared observer stock
 * ceiling. Introspection cannot answer it — the vendor types `type` as a plain
 * `Int` with no enum.
 */
const OBSERVER_WARD_TYPE = 0;
const SENTRY_WARD_TYPE = 1;

/**
 * Wards placed, ascending (SPEC-0025). A type outside `{0, 1}` has never been
 * observed — `verify:wards` asserts it over the frozen set — and if one appears
 * the whole array is dropped rather than guessed into a kind. That is the
 * conservative direction in BOTH directions that matter: an unknown ward
 * silently filed as a sentry would understate vision, and one silently dropped
 * from the observer series would invent a gap that never happened.
 */
function wardEvents(
  wards: { time: number; type: number }[] | null | undefined,
): WardEvent[] | undefined {
  if (wards == null) return undefined;
  const mapped: WardEvent[] = [];
  for (const ward of wards) {
    if (ward.type !== OBSERVER_WARD_TYPE && ward.type !== SENTRY_WARD_TYPE) {
      return undefined;
    }
    mapped.push({
      timeSeconds: ward.time,
      kind: ward.type === OBSERVER_WARD_TYPE ? "observer" : "sentry",
    });
  }
  return mapped.sort((a, b) => a.timeSeconds - b.timeSeconds);
}

/**
 * Deaths, ascending, with a self-attributed entry dropped — but ONLY when the
 * vendor's own `deaths` scalar says the drop is correct. Some STRATZ
 * `stats.deathEvents` arrays carry an entry whose `attacker` equals the
 * victim's own heroId; on the reference match (`docs/BACKLOG.md`) Tinker's
 * `deaths` scalar read 6 while the array held 140 entries, 128 of them
 * self-attributed — almost certainly a hero-owned summon's death counted
 * under the owning player, not a real self-kill. Left uncorrected, that entry
 * reaches `attributeDeaths` (`lessons/deathAttribution.ts:161`, the shipped
 * `death-attribution` `LessonSource`) as a phantom kill credited to a real
 * hero, and `composeRoomTeamLayer` (`roomTeamLayer.ts:113`, feeding
 * `TeamChronology`) prints "Tinker — від Tinker".
 *
 * The referee is arithmetic, never a hero id, for the same reason
 * `wardEvents()` above drops the whole array rather than guess a kind: a
 * genuinely self-caused death exists (Pudge's Rot can kill its own owner and
 * Valve's `deaths` counts it), and an unconditional self-attribution filter
 * would delete that real death alongside the phantom ones. So this guard
 * counts the self-attributed entries and drops them ONLY when doing so makes
 * the array's length agree EXACTLY with `deaths` — never on a tolerance,
 * which would be a calibrated threshold with no derivation behind it
 * (`.claude/rules/analysis-quality.md` category 3). On any other outcome — no
 * self-attributed entries, or removing them still disagrees with `deaths` —
 * the array is returned untouched. That "does not close" case is real and
 * left alone here on purpose: `eval/cases/data/8901170402.json` carries it on
 * heroId 34 (`deaths` 5, forty-two entries, twenty-five self-attributed,
 * 42 − 25 = 17 ≠ 5), and Plan 02's length arm is what handles it.
 *
 * Evidence this shape was chosen on, reproducible at 0 vendor calls and 0 DB
 * access: `eval/cases/data/8576582862.json` carries the self-attribution
 * shape on five ordinary heroes — heroIds 27, 54, 137, 84, 21, each with
 * exactly one self-attributed entry and `entries − 1 === deaths`, closing
 * exactly — and `eval/cases/data/8901170402.json` carries it on heroId 86
 * (`deaths` 2, four entries, two self-attributed, `entries − 2 === deaths`,
 * closing exactly), alongside heroId 34 above, which does not close. Six of
 * the seven affected players in these on-disk fixtures are neither Tinker nor
 * Meepo — the reason this guard is refereed by arithmetic and not by a hero
 * id.
 */
function deathEvents(
  events:
    | {
        time: number;
        attacker?: number | null;
        positionX?: number | null;
        positionY?: number | null;
      }[]
    | null
    | undefined,
  victimHeroId: number,
  deaths: number,
): DeathEvent[] | undefined {
  if (events == null) return undefined;
  const mapped: DeathEvent[] = events
    .map((event) => ({
      timeSeconds: event.time,
      killerHeroId: event.attacker ?? undefined,
      positionX: event.positionX ?? undefined,
      positionY: event.positionY ?? undefined,
    }))
    .sort((a, b) => a.timeSeconds - b.timeSeconds);

  const selfCount = mapped.filter(
    (event) => event.killerHeroId === victimHeroId,
  ).length;
  if (selfCount > 0 && mapped.length - selfCount === deaths) {
    return mapped.filter((event) => event.killerHeroId !== victimHeroId);
  }
  return mapped;
}

function mapPlayer(
  raw: z.infer<typeof stratzMatchPlayerSchema>,
  durationSeconds: number,
): PlayerPerformance {
  const events = deathEvents(raw.stats?.deathEvents, raw.heroId, raw.deaths);
  return {
    steamAccountId: raw.steamAccountId,
    heroId: raw.heroId,
    isRadiant: raw.isRadiant,
    won: raw.isVictory,
    role: roleFromPosition(raw.position),
    ...(laneFromVendor(raw.lane) === undefined
      ? {}
      : { lane: laneFromVendor(raw.lane) }),
    ...(laneRoleFromVendor(raw.role) === undefined
      ? {}
      : { laneRole: laneRoleFromVendor(raw.role) }),
    kills: raw.kills,
    deaths: raw.deaths,
    assists: raw.assists,
    goldPerMinute: raw.goldPerMinute,
    experiencePerMinute: raw.experiencePerMinute,
    lastHits: raw.numLastHits,
    denies: raw.numDenies,
    networth: raw.networth ?? undefined,
    heroDamage: raw.heroDamage ?? undefined,
    towerDamage: raw.towerDamage ?? undefined,
    lastHitsAtTen: lastHitsAtTen(
      raw.stats?.lastHitsPerMinute,
      raw.numLastHits,
      durationSeconds,
    ),
    lastHitsByMinute: lastHitsByMinute(
      raw.stats?.lastHitsPerMinute,
      raw.numLastHits,
    ),
    deathTimes: events?.map((event) => event.timeSeconds),
    deathEvents: events,
    wardEvents: wardEvents(raw.stats?.wards),
  };
}

/** Maps a raw STRATZ match payload (as cached in Postgres) to the core Match. */
export function mapStratzMatch(raw: unknown): Match {
  const parsed = stratzMatchSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DotaClientError(
      "VENDOR_ERROR",
      `STRATZ match payload has an unexpected shape: ${parsed.error.issues
        .slice(0, 3)
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join("; ")}`,
    );
  }
  const match = parsed.data;
  return {
    matchId: match.id,
    didRadiantWin: match.didRadiantWin,
    durationSeconds: match.durationSeconds,
    startDateTime: match.startDateTime,
    isRanked:
      match.lobbyType == null ? undefined : match.lobbyType === "RANKED",
    bracket: bracketFromRankTier(match.rank),
    // No reconciliation guard here, unlike `lastHitsByMinute` above, and that
    // is a measured decision rather than an omission: this series was checked
    // against the vendor's OWN second view of the same number (the per-player
    // `networthPerMinute` sums) and they agree bit for bit on 1 792 of 1 793
    // cached matches — where the last-hit series reconciles on only 75 of 120.
    // An empty array is treated as absent, which is a shape check and not a
    // threshold. See the probe report at the end of SPEC-0032.
    radiantNetworthLeads:
      match.radiantNetworthLeads == null ||
      match.radiantNetworthLeads.length === 0
        ? undefined
        : match.radiantNetworthLeads,
    players: match.players.map((p) => mapPlayer(p, match.durationSeconds)),
  };
}

/** Maps the recent-matches response to the thin picker rows. */
export function mapStratzRecentMatches(raw: unknown): MatchSummary[] {
  const parsed = recentMatchesSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DotaClientError(
      "VENDOR_ERROR",
      "STRATZ recent-matches payload has an unexpected shape",
    );
  }
  const player = parsed.data.player;
  if (player == null) {
    throw new DotaClientError(
      "NOT_FOUND",
      "STRATZ has no data for this Steam account — check the id, and make sure the Dota profile is public (Expose Public Match Data)",
    );
  }
  return player.matches.map((m) => {
    const self = m.players[0]!;
    const role = roleFromPosition(self.position);
    const bracket = bracketFromRankTier(m.rank);
    return {
      matchId: m.id,
      heroId: self.heroId,
      won: self.isVictory,
      durationSeconds: m.durationSeconds,
      startDateTime: m.startDateTime,
      kills: self.kills,
      deaths: self.deaths,
      assists: self.assists,
      ...(role === undefined ? {} : { role }),
      ...(bracket === undefined ? {} : { bracket }),
    };
  });
}

/**
 * Maps one raw history row (as cached in player_match_summaries) to the core
 * MatchFacts. Rows are validated with the same schema at write time, so a
 * failure here means vendor drift — fail loudly rather than skip silently.
 */
export function mapStratzMatchFacts(raw: unknown): MatchFacts {
  const parsed = historyMatchSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DotaClientError(
      "VENDOR_ERROR",
      `STRATZ history row has an unexpected shape: ${parsed.error.issues
        .slice(0, 3)
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join("; ")}`,
    );
  }
  const row = parsed.data;
  const self = row.players[0]!;
  return {
    matchId: row.id,
    heroId: self.heroId,
    won: self.isVictory,
    startDateTime: row.startDateTime,
    durationSeconds: row.durationSeconds,
    role: roleFromPosition(self.position),
    kills: self.kills,
    deaths: self.deaths,
    assists: self.assists,
    goldPerMinute: self.goldPerMinute ?? undefined,
    lobbyAverageRank: row.rank ?? undefined,
    // partyId is null when the player queued solo (live-verified); an absent
    // field (older cached row) stays unknown.
    inParty: self.partyId === undefined ? undefined : self.partyId !== null,
  };
}

/** "pos1" → "POSITION_1". Inverse of `roleFromPosition`. */
function positionFromRole(role: Role): string {
  return `POSITION_${role.slice("pos".length)}`;
}

/**
 * Games a role pool needs before it is preferred over the pooled series
 * (SPEC-0009). Deliberately the same floor §3 uses for a lesson, not stricter:
 * the role effect is ~2× (the same hero averages 280 last hits on pos1 and 146
 * on pos5 at minute 35) and dwarfs the sampling error at n=100, so the right
 * role beats a bigger pool of the wrong one.
 */
const ROLE_MIN_SAMPLE = 100;

/** Bucket rows → an ascending minute series. Rows without a minute are dropped. */
function toMinuteSeries(
  rows: readonly z.infer<typeof heroStatsRowSchema>[],
): BenchmarkMinute[] {
  const series: BenchmarkMinute[] = [];
  for (const row of rows) {
    const minute = row.time;
    if (minute == null) continue;
    series.push({
      minute,
      matchCount: row.matchCount ?? 0,
      lastHits: row.cs ?? undefined,
      deaths: row.deaths ?? undefined,
    });
  }
  return series.sort((a, b) => a.minute - b.minute);
}

/**
 * Collapses the heroStats buckets into one HeroBenchmark (SPEC-0009).
 *
 * A row is a minute bucket, so the result is a series rather than a single
 * average. When `role` is given and that position's pool clears
 * `ROLE_MIN_SAMPLE`, the series is role-filtered and `role` is set on the
 * result; otherwise the pooled series is used and `role` stays undefined — a
 * MISSING position row degrades exactly like an undersized one, because the
 * vendor drops low-count rows unpredictably.
 *
 * The pooled series comes from its own selection and is never summed from the
 * position rows, for the same reason.
 *
 * Returns undefined when no bucket carries a usable metric — the analyzer then
 * skips benchmark comparisons instead of inventing them.
 */
export function mapStratzHeroBenchmark(
  raw: unknown,
  heroId: number,
  bracket: Bracket,
  role?: Role,
): HeroBenchmark | undefined {
  const parsed = heroBenchmarkResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DotaClientError(
      "VENDOR_ERROR",
      "STRATZ heroStats payload has an unexpected shape",
    );
  }
  const forHero = (rows: readonly z.infer<typeof heroStatsRowSchema>[]) =>
    rows.filter((row) => row.heroId === heroId);

  let minutes = toMinuteSeries(forHero(parsed.data.heroStats.pooled));
  let resolvedRole: Role | undefined;

  if (role !== undefined) {
    const position = positionFromRole(role);
    const roleMinutes = toMinuteSeries(
      forHero(parsed.data.heroStats.byRole).filter(
        (row) => row.position === position,
      ),
    );
    // minutes[0] is minute 0 — the full pool, since matchCount only falls.
    if ((roleMinutes[0]?.matchCount ?? 0) >= ROLE_MIN_SAMPLE) {
      minutes = roleMinutes;
      resolvedRole = role;
    }
  }

  const usable = minutes.some(
    (bucket) => bucket.lastHits !== undefined || bucket.deaths !== undefined,
  );
  if (!usable) return undefined;

  return {
    heroId,
    bracket,
    role: resolvedRole,
    minutes,
    poolSize: minutes[0]?.matchCount,
  };
}
