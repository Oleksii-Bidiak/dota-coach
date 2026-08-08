import type { DerivedHeroDeath, KillerKind } from "../domain/replayDerived";

/**
 * Deaths to something that was not an enemy hero (SPEC-0041).
 *
 * The gap: `DeathEvent.killerHeroId` is ABSENT whenever a hero was not killed
 * by a hero, so `attributeDeaths` cannot tell «killed by the jungle» from
 * «killer unknown» and stays silent for both. Measured over the banked corpus,
 * **3,532 of 121,087 deaths (2.92%)** carry no killer, and 245 of the founder's
 * 1,119 matches with deaths hold at least one of his own.
 */

/**
 * Killers worth a line. A hero death is the existing finding's job, and a lane
 * creep or a tower is a death every player already understands — «I dived» is
 * not a lesson a report needs to deliver.
 *
 * The three that stay are the ones a player is measurably surprised by: a camp
 * creep somebody dominated, a hero's summon, and a wild neutral in the jungle.
 */
const TEACHABLE_KILLERS: ReadonlySet<KillerKind> = new Set<KillerKind>([
  "dominated-neutral",
  "summon",
  "wild-neutral",
]);

/**
 * How many such deaths one report may carry.
 *
 * NOT a calibrated threshold and it owes no fire rate — it is an output cap,
 * chosen so a bad game becomes a lesson rather than a list. Two is the number
 * the spec fixed; the measurement that mattered was the one that killed the
 * alternative, see below.
 */
export const MAX_NON_HERO_DEATHS = 2;

export interface NonHeroDeath {
  timeSeconds: number;
  kind: KillerKind;
  /** Valve's own key for the killing unit. */
  unit: string;
  /** The hero who owned it, when anybody did. */
  ownerHeroId?: number;
}

/**
 * The viewer's deaths to a non-hero, oldest first, capped.
 *
 * **Whole-game, not laning-only, and that is measured rather than chosen.**
 * The existing modal-killer rule wants ≥2 deaths from one killer inside the
 * laning phase; on this population that fires on ONE parsed report out of
 * 1,606. Restricting to laning also costs more than half the reach on its own
 * — 19 parsed matches carry such a death in laning against 40 across the whole
 * game. So a single death is the unit here, and the cap moved to the output.
 */
export function findNonHeroDeaths(
  heroDeaths: readonly DerivedHeroDeath[] | undefined,
  viewerHeroId: number,
): NonHeroDeath[] {
  if (heroDeaths === undefined) return [];
  return heroDeaths
    .filter(
      (death) =>
        death.victimHeroId === viewerHeroId &&
        TEACHABLE_KILLERS.has(death.killerKind),
    )
    .sort((a, b) => a.timeSeconds - b.timeSeconds)
    .slice(0, MAX_NON_HERO_DEATHS)
    .map((death) => ({
      timeSeconds: Math.round(death.timeSeconds),
      kind: death.killerKind,
      unit: death.killerUnit,
      ...(death.killerHeroId === undefined || death.killerHeroId === 0
        ? {}
        : { ownerHeroId: death.killerHeroId }),
    }));
}
