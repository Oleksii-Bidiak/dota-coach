import type { Match, PlayerPerformance } from "../domain/match";
import type { DerivedMatchMetadataPlayer } from "../domain/replayDerived";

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
      };
    }),
  };
}
