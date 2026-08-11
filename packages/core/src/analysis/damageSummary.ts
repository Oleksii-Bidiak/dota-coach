import type { DerivedDamageEvent } from "../domain/replayDerived";

/**
 * Who dealt what to whom, from the banked `DAMAGE` stream (SPEC-0046 §A).
 *
 * **This is a dashboard and it says so in its own file.**
 * `.claude/rules/analysis-quality.md` calls stat recitation a product with no
 * future, and Valve ships damage accounting itself. Nothing here is an insight,
 * nothing here carries a lesson, and no number here moves the coaching-rate.
 * It exists because a person reading a screen against their memory of a game
 * catches the class of error a sum cannot, and because step 3 needs this
 * grouping to be right before a detector phrases «which ability opened the
 * chain».
 *
 * **`dealtToHeroes` reproduces Valve's own `m_flHeroDamage` exactly on 7 of the
 * 10 heroes of the measured match** (SPEC-0045 probe report, per-hero pass),
 * once two exclusions the wire supports are applied: illusion targets, and
 * SELF-damage. The second is the load-bearing one — Pudge's Rot damages Pudge,
 * and counting it read as 120% of the client's number.
 *
 * The three that still differ are named rather than smoothed: Shadow Shaman at
 * −42% (Valve credits him for his serpent wards, which this stream files under
 * the ward's own name in `unattributed`), Jakiro +794, Spectre −119. The last
 * two are unexplained and stay that way until somebody measures them.
 *
 * The one thing this must never do is flatter the data, which is why
 * `unattributed` exists at all: a view that folded summon damage into the
 * nearest hero would be inventing attribution, and one that dropped it would
 * let a reader believe the totals are the client's.
 */

/** Damage a hero dealt and took, split the few ways the wire supports. */
export interface HeroDamageSummary {
  heroId: number;
  /**
   * To heroes — illusion targets and SELF-damage excluded, both counted
   * separately below.
   *
   * Those two exclusions are not taste. With them, this number reproduces
   * Valve's own `m_flHeroDamage` EXACTLY on 7 of the 10 heroes of the measured
   * match; without the self-damage one, Pudge reads 120% of it, because Rot
   * damages Pudge (SPEC-0045 probe report, per-hero pass).
   */
  dealtToHeroes: number;
  /**
   * Damage a hero did to THEMSELVES — Rot, Armlet, Blade Mail's own recoil.
   * Real, and separated rather than dropped: it is the single largest reason a
   * naive total disagrees with the client's screen.
   */
  selfInflicted: number;
  /**
   * The exact mirror: damage taken from units that resolve to a hero. Damage
   * from a summon is NOT here — it is in `unattributed`, under the summon's own
   * name, which is the same honesty the dealt side observes.
   */
  takenFromHeroes: number;
  /** The line that reproduced Valve's own counter exactly. */
  dealtToBuildings: number;
  /** Creeps, wards, neutrals — everything that is neither hero nor building. */
  dealtToOther: number;
  /** To illusions, kept apart because Valve's own hero-damage counter is unclear on them. */
  dealtToIllusions: number;
  /** Biggest sources first; the plain attack is one of them, see `PLAIN_ATTACK`. */
  bySource: readonly DamageSource[];
}

export interface DamageSource {
  /**
   * Valve's own key — `juggernaut_blade_dance`, `item_dagon_5` — or
   * `PLAIN_ATTACK` for entries the wire sent with no `inflictor` at all.
   *
   * NOT a display name, but there IS a verified source for one, and rendering
   * stays the caller's problem: `displayNameForKey` (SPEC-0047) resolves this
   * key against Valve's own `name_loc`, banked in
   * `data/mechanics-snapshot.json` beside the `name` this field carries.
   * A key the table cannot answer for still prettifies mechanically.
   *
   * The previous version of this comment said no source existed. It was
   * reasoning from OUR file to the world: the snapshot had no display name
   * because our schema stripped it, one key away from the `desc_loc` we were
   * already reading (SPEC-0046 §B.2, `docs/VENDOR-INVENTORY.md`).
   */
  inflictor: string;
  value: number;
  events: number;
}

/** Damage dealt by units that belong to no hero of this match. */
export interface UnattributedDamage {
  /** The unit's own name, e.g. `npc_dota_shadow_shaman_ward_1`. */
  unit: string;
  value: number;
  events: number;
}

export interface MatchDamageSummary {
  heroes: readonly HeroDamageSummary[];
  /**
   * **The honesty line, not a footnote.** Summons live here, and so do lane
   * creeps and towers. It is why a hero's total here is not the number the Dota
   * client shows, and a view that hides it teaches a reader to distrust the
   * page instead of to read it.
   */
  unattributed: readonly UnattributedDamage[];
  /** Entries the stream carried, so a reader can see the summary is complete. */
  events: number;
}

/** The wire sends no `inflictor` on a plain attack; this names that bucket. */
export const PLAIN_ATTACK = "PLAIN_ATTACK";

/**
 * How many sources one hero's row carries.
 *
 * An output cap, not a calibrated threshold, and it owes no fire rate: a hero
 * touches dozens of inflictors in a match and a screen is not a list. Sources
 * are ordered by value, so what is cut is what mattered least.
 */
export const MAX_SOURCES_PER_HERO = 8;

/**
 * @param damage every entry of the match, as SPEC-0045 banked it — unfiltered.
 * @param heroIds the match roster. A hero with no damage still gets a row, so
 * the view can show ten players rather than "the ones who did something".
 */
export function summariseMatchDamage(
  damage: readonly DerivedDamageEvent[],
  heroIds: readonly number[],
): MatchDamageSummary {
  const heroes = new Map<number, MutableHero>();
  for (const heroId of heroIds) heroes.set(heroId, emptyHero(heroId));
  const unattributed = new Map<string, UnattributedDamage>();

  for (const event of damage) {
    if (event.attackerHeroId === undefined) {
      const row = unattributed.get(event.attackerUnit) ?? {
        unit: event.attackerUnit,
        value: 0,
        events: 0,
      };
      row.value += event.value;
      row.events += 1;
      unattributed.set(event.attackerUnit, row);
    } else {
      // A hero the roster does not list is possible in principle (a mid-match
      // swap the cache missed) and is recorded rather than dropped: losing
      // damage silently is the failure mode this whole stream exists against.
      const attacker =
        heroes.get(event.attackerHeroId) ?? emptyHero(event.attackerHeroId);
      heroes.set(event.attackerHeroId, attacker);
      addDealt(attacker, event);
    }
    // The EXACT mirror of `dealtToHeroes` — same predicate on both sides, so a
    // match's two columns describe one game and can be compared. The predicate
    // is «the attacker resolved to a hero», never the `is_attacker_hero` flag:
    // that flag is banked as data and is not asked questions (SPEC-0045 §A.1).
    if (
      event.targetHeroId !== undefined &&
      event.targetIsIllusion !== true &&
      event.targetIsSelf !== true &&
      event.attackerHeroId !== undefined
    ) {
      const target =
        heroes.get(event.targetHeroId) ?? emptyHero(event.targetHeroId);
      heroes.set(event.targetHeroId, target);
      target.takenFromHeroes += event.value;
    }
  }

  return {
    heroes: [...heroes.values()].map(finishHero),
    unattributed: [...unattributed.values()].sort(byValue),
    events: damage.length,
  };
}

interface MutableHero extends Omit<HeroDamageSummary, "bySource"> {
  sources: Map<string, DamageSource>;
}

function emptyHero(heroId: number): MutableHero {
  return {
    heroId,
    dealtToHeroes: 0,
    selfInflicted: 0,
    takenFromHeroes: 0,
    dealtToBuildings: 0,
    dealtToOther: 0,
    dealtToIllusions: 0,
    sources: new Map(),
  };
}

function addDealt(hero: MutableHero, event: DerivedDamageEvent): void {
  if (event.targetIsBuilding === true) {
    hero.dealtToBuildings += event.value;
  } else if (
    event.targetHeroId !== undefined &&
    event.targetIsIllusion === true
  ) {
    hero.dealtToIllusions += event.value;
  } else if (event.targetHeroId !== undefined && event.targetIsSelf === true) {
    hero.selfInflicted += event.value;
  } else if (event.targetHeroId !== undefined) {
    hero.dealtToHeroes += event.value;
  } else {
    hero.dealtToOther += event.value;
  }
  // Absent `inflictor` IS the plain attack — 9,490 of 28,098 entries on the
  // measured match — so it gets a named bucket instead of being dropped or
  // filed under an invented source.
  const key = event.inflictor ?? PLAIN_ATTACK;
  const source = hero.sources.get(key) ?? {
    inflictor: key,
    value: 0,
    events: 0,
  };
  source.value += event.value;
  source.events += 1;
  hero.sources.set(key, source);
}

function finishHero(hero: MutableHero): HeroDamageSummary {
  const { sources, ...rest } = hero;
  return {
    ...rest,
    bySource: [...sources.values()]
      .sort(byValue)
      .slice(0, MAX_SOURCES_PER_HERO),
  };
}

function byValue(a: { value: number }, b: { value: number }): number {
  return b.value - a.value;
}
