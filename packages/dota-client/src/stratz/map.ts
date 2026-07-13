import {
  bracketFromRankTier,
  type Bracket,
  type HeroBenchmark,
  type Match,
  type MatchFacts,
  type MatchSummary,
  type PlayerPerformance,
  type Role,
  ROLES,
} from "@dotacoach/core";

import { DotaClientError } from "../errors";
import {
  heroBenchmarkResponseSchema,
  historyMatchSchema,
  recentMatchesSchema,
  stratzMatchSchema,
  type stratzMatchPlayerSchema,
} from "./schemas";
import type { z } from "zod";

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

/** Ward `type` 0 assumed to be observer wards (VERIFY-LIVE, see schemas.ts). */
const OBSERVER_WARD_TYPE = 0;

function mapPlayer(
  raw: z.infer<typeof stratzMatchPlayerSchema>,
  durationSeconds: number,
): PlayerPerformance {
  const deathEvents = raw.stats?.deathEvents
    ?.map((event) => ({
      timeSeconds: event.time,
      killerHeroId: event.attacker ?? undefined,
    }))
    .sort((a, b) => a.timeSeconds - b.timeSeconds);
  const wards = raw.stats?.wards;
  return {
    steamAccountId: raw.steamAccountId,
    heroId: raw.heroId,
    isRadiant: raw.isRadiant,
    won: raw.isVictory,
    role: roleFromPosition(raw.position),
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
    imp: raw.imp ?? undefined,
    lastHitsAtTen: lastHitsAtTen(
      raw.stats?.lastHitsPerMinute,
      raw.numLastHits,
      durationSeconds,
    ),
    deathTimes: deathEvents?.map((event) => event.timeSeconds),
    deathEvents,
    observerWardsPlaced:
      wards == null
        ? undefined
        : wards.filter((w) => w.type === OBSERVER_WARD_TYPE).length,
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
    return {
      matchId: m.id,
      heroId: self.heroId,
      won: self.isVictory,
      durationSeconds: m.durationSeconds,
      startDateTime: m.startDateTime,
      kills: self.kills,
      deaths: self.deaths,
      assists: self.assists,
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
    imp: self.imp ?? undefined,
    lobbyAverageRank: row.rank ?? undefined,
    // partyId is null when the player queued solo (live-verified); an absent
    // field (older cached row) stays unknown.
    inParty: self.partyId === undefined ? undefined : self.partyId !== null,
  };
}

/**
 * Collapses the bracket-filtered heroStats rows into one HeroBenchmark.
 * Rows are weighted by matchCount when present. Returns undefined when the
 * response carries no usable rows — the analyzer then skips benchmark
 * comparisons instead of inventing them.
 */
export function mapStratzHeroBenchmark(
  raw: unknown,
  heroId: number,
  bracket: Bracket,
): HeroBenchmark | undefined {
  const parsed = heroBenchmarkResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DotaClientError(
      "VENDOR_ERROR",
      "STRATZ heroStats payload has an unexpected shape",
    );
  }
  const rows = (parsed.data.heroStats?.stats ?? []).filter(
    (row) => row.heroId === heroId,
  );
  if (rows.length === 0) return undefined;

  // No gpm/xpm here: STRATZ heroStats returns goldPerMinute as null and has
  // no per-minute XP at all (live-verified 2026-07-04) — farm/XP detectors
  // degrade to no-comparison instead of using a fabricated number.
  const fields = {
    lastHits: "cs",
    kills: "kills",
    deaths: "deaths",
    assists: "assists",
  } as const;

  const metrics: HeroBenchmark["metrics"] = {};
  for (const [metric, field] of Object.entries(fields) as [
    keyof typeof fields,
    (typeof fields)[keyof typeof fields],
  ][]) {
    let weighted = 0;
    let weight = 0;
    for (const row of rows) {
      const value = row[field];
      if (value == null) continue;
      const rowWeight = row.matchCount ?? 1;
      weighted += value * rowWeight;
      weight += rowWeight;
    }
    if (weight > 0) metrics[metric] = weighted / weight;
  }
  if (Object.keys(metrics).length === 0) return undefined;

  const sampleSize = rows.reduce((sum, row) => sum + (row.matchCount ?? 0), 0);
  return {
    heroId,
    bracket,
    metrics,
    sampleSize: sampleSize > 0 ? sampleSize : undefined,
  };
}
