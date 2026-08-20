import type { Bracket, Role } from "./player";

/**
 * One row in the "pick a match" list. Deliberately thin — enough to recognise
 * the game (hero, result, when, how long), nothing more.
 */
export interface MatchSummary {
  /** Dota match ids fit safely in a JS number (< 2^53). */
  matchId: number;
  heroId: number;
  won: boolean;
  durationSeconds: number;
  /** Unix seconds of the match start. */
  startDateTime: number;
  kills: number;
  deaths: number;
  assists: number;
  /**
   * SPEC-0075 Phase 2: the vendor's position and the match's bracket, off the
   * SAME history call (two cheap fields, no extra quota). Absent when the
   * vendor did not resolve them — the row renders without the sub-line,
   * never with a guess.
   */
  role?: Role;
  bracket?: Bracket;
}

/**
 * One death with its killer, mapped from the vendor's per-death events
 * (SPEC-0005 §1). `killerHeroId` is absent for neutral/tower deaths or when
 * the payload predates the field — attribution then stays silent for that
 * death, never guessed.
 */
export interface DeathEvent {
  timeSeconds: number;
  killerHeroId?: number;
  /**
   * Vendor map-grid coordinates of the death (SPEC-0077). Absent when the
   * payload did not resolve a position — fight clustering then falls back to
   * time alone for that death, never a guessed location. The TYPE does not
   * enforce the pairing; `composeRoomTeamLayer` is where half a position
   * becomes no position.
   */
  positionX?: number;
  positionY?: number;
}

/**
 * One ward this player placed (SPEC-0025 §A). `kind` is resolved at the vendor
 * edge, so core never handles STRATZ's integer encoding — an encoding that was
 * an unverified assumption until `pnpm --filter @dotacoach/dota-client
 * verify:wards` settled it from frozen payloads.
 */
export interface WardEvent {
  timeSeconds: number;
  kind: "observer" | "sentry";
}

/**
 * A single player's numbers for one finished match. Required fields are the
 * aggregates every parsed match has; optional fields depend on how deeply the
 * vendor parsed the match and MUST degrade gracefully downstream — an absent
 * metric is omitted from the report, never guessed (spec 0001).
 */
export interface PlayerPerformance {
  steamAccountId: number;
  heroId: number;
  isRadiant: boolean;
  won: boolean;
  /** Position resolved by the vendor; absent when the match is too shallowly parsed. */
  role?: Role;
  /**
   * The vendor's OBSERVED lane, team-relative. Preferred over deriving one
   * from `role` (see `laneOf`), because it is observed rather than inferred
   * AND because it survives where `position` does not — measured 2026-08-06:
   * 86.1% of the founder's player-slots against `position`'s 82.8%, and
   * 89.5% against 1% on the public rank-band cohorts.
   *
   * Where both exist they agree on 99.8% of 4,970 slots, which is what makes
   * adopting it safe for detectors that were built on the derived lane.
   */
  lane?: "safe" | "mid" | "off";
  /**
   * The vendor's coarse role, from the same source as `lane`. Coarser than
   * `role` (no pos4/pos5 split) and available more often — enough to answer
   * "is this a core", which is the only question lane pairing asks.
   */
  laneRole?: "core" | "light-support" | "hard-support";
  kills: number;
  deaths: number;
  assists: number;
  goldPerMinute: number;
  experiencePerMinute: number;
  lastHits: number;
  denies: number;
  networth?: number;
  heroDamage?: number;
  towerDamage?: number;
  /** Cumulative last hits at the 10:00 mark (laning economy). */
  lastHitsAtTen?: number;
  /**
   * Cumulative last hits by match minute — `[t]` is the count at `t:00`, so
   * `[0]` is 0 and `[10]` is cs@10. Absent when the vendor series cannot be
   * reconciled with the match total (SPEC-0009 §B: omit, never estimate).
   */
  lastHitsByMinute?: number[];
  /** Match-clock seconds of each death, ascending. */
  deathTimes?: number[];
  /** Per-death events with killer identity, ascending by time (SPEC-0005 §1). */
  deathEvents?: DeathEvent[];
  /**
   * Wards placed, ascending by time (SPEC-0025). Replaced an observer COUNT:
   * the count discarded every timestamp and every sentry, which is 70.8% of the
   * ward events in the dev corpus. Absent when the vendor sent no ward array —
   * an empty array means "placed none", which is data, not absence.
   */
  wardEvents?: WardEvent[];
}

/** A finished match with all ten performances, mapped from the vendor at the edge. */
export interface Match {
  matchId: number;
  didRadiantWin: boolean;
  durationSeconds: number;
  /** Unix seconds of the match start. */
  startDateTime: number;
  /**
   * Whether this was a ranked lobby. Reports are ranked-only in v1 (spec 0001);
   * absent when the vendor didn't say — callers reject only a known `false`.
   */
  isRanked?: boolean;
  /** Bracket derived from the match's average rank; absent for uncalibrated lobbies. */
  bracket?: Bracket;
  /**
   * Radiant net worth minus dire at each match minute, **index = minute**
   * (SPEC-0032 wave E3). Signed and already a comparison, so it needs no
   * normalisation: both sides move together with a patch (ADR-0014 category 1).
   *
   * Absent on the ~39% of matches STRATZ did not parse itself — measured, not
   * assumed (`pnpm probe:networth`, 2026-08-11: 70.5% of the founder's own
   * cohort, 100% of the etalon, 33.8% of the public draw). A consumer treats
   * absence as «not measured», never as «level».
   *
   * The per-player `networthPerMinute` series is a SECOND view of the same
   * number and is deliberately not mapped: the two agree bit for bit on 1 792
   * of 1 793 matches and cover the same rows, so mapping both would be two
   * sources for one feature (SPEC-0042 constraint (a)).
   */
  radiantNetworthLeads?: number[];
  players: PlayerPerformance[];
}
