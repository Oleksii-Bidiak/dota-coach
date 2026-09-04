import type { Match, PlayerPerformance } from "../domain/match";
import type { DerivedMatchMetadataPlayer } from "../domain/replayDerived";
import { computeCoveragePair, type CoveragePair } from "./coveragePair";

/**
 * «Табло» (Phase 7, D-07/D-08) — the Dota-client parity FLOOR row for one
 * player. D-05: the floor renders regardless of whether `metadata` is
 * present, because its own source is the vendor cache (`Match.players`),
 * never the replay stream.
 *
 * D-19: column order follows the Dota client's own post-match screen —
 * level, K/D/A, net worth, GPM/XPM, LH/DN, hero damage, then the rest.
 * `level` is the ONE field sourced from `metadata` (`levelUpTimes.length`,
 * `1.5 D-18`'s named-derivation allowance); every other field is copied
 * verbatim from `PlayerPerformance` (D-15: an absent value is `undefined`,
 * never `0` — a real `0`, e.g. `denies: 0`, stays `0`).
 */
export interface MatchRecordRow {
  heroId: number;
  isRadiant: boolean;
  steamAccountId?: number;

  /**
   * `metadata.levelUpTimes.length` — the ONLY source; `PlayerPerformance`
   * carries no level field. `undefined` when `metadata` is absent, or
   * present but without a `levelUpTimes` series for this row — never `0`,
   * never `1`.
   */
  level?: number;

  kills: number;
  deaths: number;
  assists: number;

  networth?: number;

  goldPerMinute: number;
  experiencePerMinute: number;

  lastHits: number;
  denies: number;

  heroDamage?: number;
  towerDamage?: number;

  /**
   * D-04's «did not dominate the lane» claim needs the lane named. Carried
   * on the row from Task 2 onward; Task 2 does not render it as a column —
   * that is 07-03's "rest" of D-19's order.
   */
  lane?: PlayerPerformance["lane"];
  role?: PlayerPerformance["role"];

  /**
   * 07-03 Task 1: the above-parity fields the ledger licenses
   * (`docs/generated/match-record-ledger.json`, `BUILD_THRESHOLD`). All
   * copied verbatim from `DerivedMatchMetadataPlayer` — no derivation, no
   * rounding — `undefined` whenever `metadata` is absent or the row's own
   * field was never banked, never `0`.
   */
  netWorthRank?: number;
  campsStacked?: number;
  observerWardsPlaced?: number;
  sentryWardsPlaced?: number;
  wardsDewarded?: number;
  couriersKilled?: number;
  supportGoldSpent?: number;
  rampages?: number;
  tripleKills?: number;
  aegisSnatched?: number;
  rapiersPurchased?: number;

  /**
   * 07-03 Task 2 (D-18): Valve's own per-player scores, an undocumented
   * formula. Rendered in their OWN block (`CountersSection.tsx`), never as
   * scoreboard columns — they are Valve's opinion, not ours. D-05 argues
   * they ARE floor (the Dota client shows them), so the ledger marks them
   * `floor: true` regardless of their measured pair.
   */
  farmScore?: number;
  fightScore?: number;
  pushScore?: number;
  supportScore?: number;
}

export interface MatchRecord {
  rows: readonly MatchRecordRow[];
}

/**
 * Dota's own `player_slot` convention — an engine-level, patch-independent
 * constant read straight off the entity, not a gameplay value: slots 0-4 are
 * Radiant, 128-132 are Dire. Every replay-reading vendor uses this same
 * split because all of them read the identical underlying
 * `CDOTAMatchMetadataFile` structure (`metadatafile.go`'s own doc comment).
 */
const DIRE_SLOT_FLOOR = 128;

/**
 * Splits `metadata` into per-side arrays, each ascending by `playerSlot`.
 *
 * `DerivedMatchMetadataPlayer` carries no `steamAccountId`/`heroId` of its
 * own — its only join keys are `matchId`/`teamNumber`/`playerSlot`
 * (`metadatafile.go`'s own doc comment) — so `composeMatchRecord` below
 * pairs these ordinally against `match.players`, filtered the same way by
 * `isRadiant`. This is an ASSUMPTION, not a proven per-row identity: it
 * relies on the vendor's own `players` array preserving the same per-side
 * player-slot order the replay itself stores, which is standard behaviour
 * across replay-reading vendors but is not independently verifiable from
 * data this project banks today (no stream carries both `playerSlot` and a
 * hero/account identity). A later plan revisits this if a mismatch is ever
 * found on a real match.
 */
function sideIndex(
  metadata: readonly DerivedMatchMetadataPlayer[] | undefined,
): {
  radiant: DerivedMatchMetadataPlayer[];
  dire: DerivedMatchMetadataPlayer[];
} {
  if (metadata === undefined) return { radiant: [], dire: [] };
  const bySlotAscending = (
    a: DerivedMatchMetadataPlayer,
    b: DerivedMatchMetadataPlayer,
  ) => a.playerSlot - b.playerSlot;
  return {
    radiant: metadata
      .filter((row) => row.playerSlot < DIRE_SLOT_FLOOR)
      .sort(bySlotAscending),
    dire: metadata
      .filter((row) => row.playerSlot >= DIRE_SLOT_FLOOR)
      .sort(bySlotAscending),
  };
}

/**
 * Pre-seeds all ten rows from `match.players` — the vendor-cache FLOOR D-05
 * protects — the way `summariseMatchDamage` pre-seeds from the hero-id list,
 * so every rostered hero gets a row whether or not `metadata` was ever
 * banked for this match.
 *
 * The one derivation this function performs is `levelUpTimes.length`
 * (`1.5 D-18`, criterion 3) — every other value is copied verbatim.
 */
export function composeMatchRecord(
  match: Match,
  metadata?: readonly DerivedMatchMetadataPlayer[],
): MatchRecord {
  const { radiant, dire } = sideIndex(metadata);
  let radiantIndex = 0;
  let direIndex = 0;
  return {
    rows: match.players.map((player) => {
      const meta = player.isRadiant
        ? radiant[radiantIndex++]
        : dire[direIndex++];
      return {
        heroId: player.heroId,
        isRadiant: player.isRadiant,
        steamAccountId: player.steamAccountId,
        level: meta?.levelUpTimes?.length,
        kills: player.kills,
        deaths: player.deaths,
        assists: player.assists,
        networth: player.networth,
        goldPerMinute: player.goldPerMinute,
        experiencePerMinute: player.experiencePerMinute,
        lastHits: player.lastHits,
        denies: player.denies,
        heroDamage: player.heroDamage,
        towerDamage: player.towerDamage,
        lane: player.lane,
        role: player.role,
        netWorthRank: meta?.netWorthRank,
        campsStacked: meta?.campsStacked,
        observerWardsPlaced: meta?.observerWardsPlaced,
        sentryWardsPlaced: meta?.sentryWardsPlaced,
        wardsDewarded: meta?.wardsDewarded,
        couriersKilled: meta?.couriersKilled,
        supportGoldSpent: meta?.supportGoldSpent,
        rampages: meta?.rampages,
        tripleKills: meta?.tripleKills,
        aegisSnatched: meta?.aegisSnatched,
        rapiersPurchased: meta?.rapiersPurchased,
        farmScore: meta?.farmScore,
        fightScore: meta?.fightScore,
        pushScore: meta?.pushScore,
        supportScore: meta?.supportScore,
      };
    }),
  };
}

/**
 * D-13's economy tab (Phase 7). One hero's curve, whichever curve it is —
 * `points` absent means the series was never banked for this player, the
 * same absence contract as `MatchRecordRow`: never an empty array standing
 * in for absence, and never a series of zeros (D-12: nobody is hidden).
 */
export interface HeroSeries {
  heroId: number;
  isRadiant: boolean;
  points?: readonly number[];
}

/** D-10 (net worth, copied verbatim) and D-11 (LEVEL, amended — see
 * `composeEconomyCurves`'s own doc comment). */
export interface EconomyCurves {
  netWorth: readonly HeroSeries[];
  level: readonly HeroSeries[];
}

/**
 * Seconds -> whole match minutes, floor division. The ONE place a second
 * becomes a minute for this phase (Task 2's own text) — every curve's x
 * axis below and Task 3's death/purchase markers all call this, so a
 * renderer never divides `clockSeconds` itself.
 */
export function toMinuteIndex(clockSeconds: number): number {
  return Math.floor(clockSeconds / 60);
}

/**
 * The LEVEL curve's step function: at minute `m`, the value is the count of
 * `levelUpTimes` entries whose OWN minute (via `toMinuteIndex`, the same
 * bucketing every marker in this phase uses) is at or below `m`. Absent
 * input yields an absent series — never a flat line at 1, which would claim
 * a level nobody banked.
 *
 * The domain is the whole match (`toMinuteIndex(durationSeconds) + 1`
 * points), independent of whether `graphNetWorth` happens to be banked for
 * this same player — the two curves are derived separately, D-10 for one,
 * this step function for the other.
 */
function levelSeriesFromLevelUpTimes(
  levelUpTimes: readonly number[] | undefined,
  durationSeconds: number,
): readonly number[] | undefined {
  if (levelUpTimes === undefined) return undefined;
  const bucketed = levelUpTimes.map(toMinuteIndex);
  const totalMinutes = toMinuteIndex(durationSeconds) + 1;
  const points: number[] = [];
  for (let minute = 0; minute < totalMinutes; minute++) {
    points.push(bucketed.filter((m) => m <= minute).length);
  }
  return points;
}

/**
 * D-13's economy tab (Phase 7): the client's own net-worth series, copied
 * verbatim (D-10) — a banked row with zero computation, satisfying
 * criterion 3 outright — plus the LEVEL curve the founder ruled in place of
 * XP. `DerivedMatchMetadataPlayer` carries no `graphXp`; the only per-second
 * XP sits behind the hero-resource stream's still-standing pin
 * (`apps/api/src/corpus/resourceSampleHasNoConsumer.test.ts`). Ruled in
 * `.planning/STATE.md` (07-01 Task 3, Question 2, 2026-09-04): "(X) the
 * second curve is LEVEL, not XP, and D-11 is amended." See
 * `EconomyCurveSection.tsx`'s own doc comment for the same reasoning at the
 * render edge.
 *
 * Ten rows always, on `composeMatchRecord`'s own floor shape (the same
 * `sideIndex` pairing) — a player whose metadata was never banked gets
 * `points: undefined` on both curves, never an omitted row.
 */
export function composeEconomyCurves(
  match: Match,
  metadata?: readonly DerivedMatchMetadataPlayer[],
): EconomyCurves {
  const { radiant, dire } = sideIndex(metadata);
  let radiantIndex = 0;
  let direIndex = 0;
  const netWorth: HeroSeries[] = [];
  const level: HeroSeries[] = [];
  for (const player of match.players) {
    const meta = player.isRadiant ? radiant[radiantIndex++] : dire[direIndex++];
    netWorth.push({
      heroId: player.heroId,
      isRadiant: player.isRadiant,
      points: meta?.graphNetWorth,
    });
    level.push({
      heroId: player.heroId,
      isRadiant: player.isRadiant,
      points: levelSeriesFromLevelUpTimes(
        meta?.levelUpTimes,
        match.durationSeconds,
      ),
    });
  }
  return { netWorth, level };
}

/** Dota is 5v5 — fixed, never derived from `record.rows.length`, which can
 * be absent or malformed on a bad fixture. */
const PLAYERS_PER_MATCH = 10;

/**
 * Every metadata-sourced field a row can carry — 07-03 Tasks 1 and 2's
 * above-parity columns plus `level`. Used only to answer "did THIS row's
 * metadata get banked at all", never rendered directly.
 */
const METADATA_SOURCED_FIELDS = [
  "level",
  "netWorthRank",
  "campsStacked",
  "observerWardsPlaced",
  "sentryWardsPlaced",
  "wardsDewarded",
  "couriersKilled",
  "supportGoldSpent",
  "rampages",
  "tripleKills",
  "aegisSnatched",
  "rapiersPurchased",
  "farmScore",
  "fightScore",
  "pushScore",
  "supportScore",
] as const satisfies readonly (keyof MatchRecordRow)[];

function hasAnyMetadataField(row: MatchRecordRow): boolean {
  return METADATA_SOURCED_FIELDS.some((field) => row[field] !== undefined);
}

/**
 * D-14: on a match page the coverage pair's denominator is TEN PLAYERS, not
 * the corpus. Delegates entirely to `computeCoveragePair` — no division, no
 * percentage, ever (that module's own contract). `banked` and `bankedAny`
 * coincide here: `matchMetadataPlayers` is the one source this record reads
 * from beyond the vendor-cache floor, so "carries a metadata-sourced field"
 * and "carries any metadata field at all" are the same question — the pair
 * shape is kept anyway because `CoveragePair` is total (every field named,
 * no half-quote), matching `damageCoveragePairLine`'s own precedent where
 * the two also coincide (`DamageSection.tsx`).
 */
export function matchRecordCoverage(
  record: MatchRecord,
  stream: string,
): CoveragePair {
  const banked = record.rows.filter(hasAnyMetadataField).length;
  return computeCoveragePair({
    stream,
    banked,
    bankedAny: banked,
    population: PLAYERS_PER_MATCH,
  });
}
