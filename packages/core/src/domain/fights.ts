import type { RoomDeathEntry, RoomLineupEntry } from "./roomTeamLayer";

/**
 * Fight clustering over the all-ten death chronology (SPEC-0077): deaths
 * grouped into the fights they belong to, with the approximate net-worth
 * swing each fight cost. Presentation over banked data — no lesson, no
 * counterfactual (episode rules stay the teaching path, ADR-0020).
 *
 * The gap and radius are ARGUMENTS, not constants, on purpose: the shipped
 * values are ADR-0014 category 3 and must quote the sensitivity table the
 * `probe:fights` sweep prints, so the probe and the product must run the
 * exact same function at different values.
 */

/**
 * The shipped clustering pair — ADR-0014 category 3, derived from the
 * pre-registered `pnpm probe:fights -- --sweep` over 1,979 cached matches
 * with death events (2026-08-20). The whole 3×3 candidate grid is a plateau
 * (fights/match 18.02–18.66, deaths grouped 68.2%–80.0%, no cliff), so the
 * centre is chosen: 20 s/30 units groups 74.5% of the 168,222 deaths into
 * 18.42 fights/match, where the rejected corners read 68.2% (15/20) and
 * 80.0% (30/40). Death-position coverage measured 100.0%, so the
 * time-alone degradation is a rarity, not a mode.
 */
export const FIGHT_GAP_SECONDS = 20;
export const FIGHT_RADIUS_GRID_UNITS = 30;

/**
 * Below this absolute swing a fight's tone stays neutral — ADR-0014
 * category 3, same probe: at the shipped clustering pair 48.8% of fights
 * exceed 1000 gold, where the rejected 500 would tone 69.9% (nearly every
 * fight — minute-bucket lead deltas carry ten players' farm drift, so a
 * floor that low colours drift, not fights) and 2000 would tone only 26.9%.
 */
export const SWING_NOISE_FLOOR_GOLD = 1000;

export interface FightClusterOptions {
  /** A death more than this many seconds after the chain's last one starts a new chain. */
  gapSeconds: number;
  /**
   * A positioned death farther than this (vendor grid units, Euclidean) from
   * the chain's running centroid starts a new chain even inside the gap.
   */
  radiusGridUnits: number;
}

export interface RoomFight {
  /** Match-clock seconds of the first and last member death. */
  startSeconds: number;
  endSeconds: number;
  /**
   * The member deaths as a CONTIGUOUS run `[startIndex, endIndex]` of the
   * layer's time-sorted `deaths` — contiguity is guaranteed by construction
   * (every death joins the open chain or closes it), so members are a slice,
   * never a scatter.
   */
  startIndex: number;
  endIndex: number;
  /** Member deaths per side; a victim missing from the lineup counts nowhere. */
  radiantDeaths: number;
  direDeaths: number;
  /**
   * Radiant-signed change of `radiantNetworthLeads` between the minute bucket
   * at fight start and the bucket after fight end. Minute buckets are coarser
   * than a fight, so this is approximate BY SOURCE and the UI must say «≈».
   * Absent when leads are absent or the series holds no bucket after the
   * fight — an unmeasurable swing is omitted, never guessed.
   */
  networthSwing?: number;
}

interface OpenChain {
  startIndex: number;
  endIndex: number;
  lastSeconds: number;
  positionedCount: number;
  centroidX: number;
  centroidY: number;
}

/**
 * The swing window: `leads[floor(start/60)]` → `leads[floor(end/60) + 1]`,
 * the after-bucket clamped to the last measured minute. A fight in the final
 * minute whose clamped window does not span forward gets no swing — the
 * series simply was not measured past it.
 */
function fightSwing(
  leads: readonly number[] | undefined,
  startSeconds: number,
  endSeconds: number,
): number | undefined {
  if (leads === undefined || leads.length === 0) return undefined;
  const startBucket = Math.floor(Math.max(startSeconds, 0) / 60);
  if (startBucket > leads.length - 1) return undefined;
  const afterBucket = Math.min(
    Math.floor(Math.max(endSeconds, 0) / 60) + 1,
    leads.length - 1,
  );
  if (afterBucket <= startBucket) return undefined;
  return leads[afterBucket]! - leads[startBucket]!;
}

/**
 * Maximal chains of deaths (SPEC-0077 contract): each next death joins the
 * open chain when it is within `gapSeconds` of the chain's previous death
 * and — when it carries a position AND the chain already has one — within
 * `radiusGridUnits` of the chain's running centroid. A death without a
 * position joins by time alone (the honest degradation). A rejected death
 * CLOSES the open chain and seeds the next one — the literal reading of
 * «maximal chain of the previous one», which is what makes fights contiguous
 * runs of the sorted chronology. Chains of one death are not fights.
 */
export function fightsForChronology(args: {
  /** Time-sorted, as `RoomTeamLayer.deaths` already is. */
  deaths: readonly RoomDeathEntry[];
  lineup: readonly RoomLineupEntry[];
  radiantNetworthLeads?: readonly number[];
  options: FightClusterOptions;
}): RoomFight[] {
  const { deaths, lineup, radiantNetworthLeads, options } = args;
  const sideOf = new Map(
    lineup.map((entry) => [entry.heroId, entry.isRadiant]),
  );

  const chains: OpenChain[] = [];
  let open: OpenChain | undefined;
  for (const [index, death] of deaths.entries()) {
    const positioned =
      death.positionX !== undefined && death.positionY !== undefined;
    const joins =
      open !== undefined &&
      death.timeSeconds - open.lastSeconds <= options.gapSeconds &&
      (!positioned ||
        open.positionedCount === 0 ||
        Math.hypot(
          death.positionX! - open.centroidX,
          death.positionY! - open.centroidY,
        ) <= options.radiusGridUnits);

    if (joins) {
      open!.endIndex = index;
      open!.lastSeconds = death.timeSeconds;
      if (positioned) {
        // Running mean over the positioned members only.
        const n = open!.positionedCount + 1;
        open!.centroidX += (death.positionX! - open!.centroidX) / n;
        open!.centroidY += (death.positionY! - open!.centroidY) / n;
        open!.positionedCount = n;
      }
    } else {
      open = {
        startIndex: index,
        endIndex: index,
        lastSeconds: death.timeSeconds,
        positionedCount: positioned ? 1 : 0,
        centroidX: positioned ? death.positionX! : 0,
        centroidY: positioned ? death.positionY! : 0,
      };
      chains.push(open);
    }
  }

  return chains
    .filter((chain) => chain.endIndex > chain.startIndex)
    .map((chain) => {
      let radiantDeaths = 0;
      let direDeaths = 0;
      for (let i = chain.startIndex; i <= chain.endIndex; i += 1) {
        const side = sideOf.get(deaths[i]!.victimHeroId);
        if (side === true) radiantDeaths += 1;
        else if (side === false) direDeaths += 1;
      }
      const startSeconds = deaths[chain.startIndex]!.timeSeconds;
      const endSeconds = deaths[chain.endIndex]!.timeSeconds;
      const networthSwing = fightSwing(
        radiantNetworthLeads,
        startSeconds,
        endSeconds,
      );
      return {
        startSeconds,
        endSeconds,
        startIndex: chain.startIndex,
        endIndex: chain.endIndex,
        radiantDeaths,
        direDeaths,
        ...(networthSwing !== undefined ? { networthSwing } : {}),
      };
    });
}
