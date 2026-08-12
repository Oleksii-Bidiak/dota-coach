import type { DerivedDamageEvent } from "../domain/replayDerived";
import { ownedUnitKey, type UnitOwnership } from "./ownedUnits";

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
 * **`total` is the number that matches the Dota client**, because it applies
 * Valve's own attribution rule: a hero is credited for what their summons do
 * (SPEC-0048). It is `dealtToHeroes` — their own hands — plus `fromOwnedUnits`,
 * and the two stay separate underneath because which of them a player improved
 * is a different fact about their game.
 *
 * Two exclusions the wire supports make `dealtToHeroes` Valve's: illusion
 * targets, and SELF-damage. The second is the load-bearing one — Pudge's Rot
 * damages Pudge, and counting it read as 120% of the client's number.
 *
 * What remains unexplained is named rather than smoothed: **Spectre −119**,
 * where both of Valve's own counters agree against us. Jakiro's +794 was on
 * this list and is not a defect of ours: the replay's `m_flHeroDamage` says
 * 9,950 while STRATZ says 10,744, which is our number exactly (SPEC-0048 probe
 * report) — two of Valve's counters disagreeing.
 *
 * The one thing this must never do is flatter the data, which is why
 * `unattributed` still exists: it holds the units that resolve to NO owner —
 * lane creeps, towers, and the summons the ownership edge cannot see — and a
 * view that folded those into the nearest hero would be inventing attribution.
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
   * To heroes, by the units this hero OWNS — serpent wards, skeletons, a
   * dominated creep. Valve credits these to the owner and so do we; keeping it
   * as its own field is what lets the view show whose hands did the work.
   *
   * Zero is a claim about the game only when the ownership table could see the
   * unit: it is built from units that last-hit something or killed a hero, so
   * a summon that only ever damaged heroes leaves this at 0 (SPEC-0048).
   */
  fromOwnedUnits: number;
  /**
   * `dealtToHeroes + fromOwnedUnits` — **the number the Dota client shows**,
   * and the one the view leads with.
   */
  total: number;
  /**
   * Damage a hero did to THEMSELVES — Rot, Armlet, Blade Mail's own recoil.
   * Real, and separated rather than dropped: it is the single largest reason a
   * naive total disagrees with the client's screen.
   */
  selfInflicted: number;
  /**
   * The exact mirror of `dealtToHeroes`: damage taken from units that resolve
   * to a hero DIRECTLY.
   *
   * It deliberately does not mirror `total`. Damage a summon dealt to this hero
   * is credited to that summon's owner on the dealt side and is absent here —
   * SPEC-0048 changed one side of the page and says so rather than widening
   * both on an assumption nobody measured.
   */
  takenFromHeroes: number;
  /**
   * To buildings, owned units included (`m_flTowerDamage` credits an owner for
   * their summon: Shadow Shaman reads −9,383 without his wards and +1,226 with
   * them, SPEC-0048).
   *
   * **Not per-hero exact against Valve, and the claim that it was is retired
   * here**: the 634 = 634 that SPEC-0046 §A quoted is a TEAM total. Per hero it
   * is 6 of 10, and the misses overshoot — we count every building while
   * `m_flTowerDamage` counts towers. Backlog line, not this field's bug.
   */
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

/** Damage dealt by units that resolve to NO owner. */
export interface UnattributedDamage {
  /** The unit's own name, e.g. `npc_dota_creep_goodguys_melee`. */
  unit: string;
  value: number;
  events: number;
}

export interface MatchDamageSummary {
  heroes: readonly HeroDamageSummary[];
  /**
   * **The honesty line, not a footnote.** Lane creeps and towers live here,
   * because they belong to nobody — and so do the summons the ownership table
   * could not see, which is why it shrank rather than emptied when the join
   * landed. A view that hides it teaches a reader to distrust the page instead
   * of to read it.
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
 * `attackerUnit` → `attackerHeroId`, learned from the stream itself.
 *
 * Entries that already resolved to a hero carry BOTH the combat-log name and
 * the id, so the vocabulary needed to read `damageSource` is in the same stream
 * that asks the question. No `npc_dota_hero_*` table is written by hand and
 * `HERO_CDN_NAMES` is not inverted: two naming systems coincide only by luck
 * (ADR-0015, SPEC-0035).
 *
 * A name observed under two different ids is DELETED — exactly one or nothing,
 * the rule {@link ownedUnitOwners} uses for contested keys and for the same
 * reason: a guess credits the wrong hero on a page whose entire purpose is
 * agreeing with the client.
 *
 * An illusion entry teaches this nothing new. Its `attackerUnit` is the COPIED
 * hero's name and its `attackerHeroId` is the copied hero's id — a consistent
 * pair. Which hero the illusion belongs to is what `damageSource` answers, and
 * that is a question for the caller, not for this map.
 */
export function heroNamesFromStream(
  damage: readonly DerivedDamageEvent[],
): ReadonlyMap<string, number> {
  const names = new Map<string, number>();
  const contested = new Set<string>();

  for (const event of damage) {
    if (event.attackerHeroId === undefined) continue;
    const seen = names.get(event.attackerUnit);
    if (seen !== undefined && seen !== event.attackerHeroId) {
      contested.add(event.attackerUnit);
      continue;
    }
    names.set(event.attackerUnit, event.attackerHeroId);
  }

  for (const name of contested) names.delete(name);
  return names;
}

/**
 * @param damage every entry of the match, as SPEC-0045 banked it — unfiltered.
 * @param heroIds the match roster. A hero with no damage still gets a row, so
 * the view can show ten players rather than "the ones who did something".
 * @param ownership who owns each non-hero unit, from `ownedUnitOwners`. Passed
 * in rather than derived here so the route, the operator CLI and the harness
 * cannot disagree about it — and REQUIRED rather than optional, because an
 * input a caller may forget is an input a caller will forget, silently.
 */
export function summariseMatchDamage(
  damage: readonly DerivedDamageEvent[],
  heroIds: readonly number[],
  ownership: UnitOwnership,
): MatchDamageSummary {
  const heroes = new Map<number, MutableHero>();
  for (const heroId of heroIds) heroes.set(heroId, emptyHero(heroId));
  const unattributed = new Map<string, UnattributedDamage>();

  for (const event of damage) {
    if (event.attackerHeroId === undefined) {
      const owner = ownership.get(
        ownedUnitKey(event.attackerUnit, event.attackerTeam),
      );
      if (owner !== undefined) {
        // Everything this unit did follows it to its owner, split by what it
        // landed on — the ward is the shaman's spell (founder, 2026-08-11), and
        // dropping the two thirds of it that hit creeps and towers would be the
        // silent loss this stream exists against.
        const hero = heroes.get(owner) ?? emptyHero(owner);
        heroes.set(owner, hero);
        addDealt(hero, event, true);
      } else {
        const row = unattributed.get(event.attackerUnit) ?? {
          unit: event.attackerUnit,
          value: 0,
          events: 0,
        };
        row.value += event.value;
        row.events += 1;
        unattributed.set(event.attackerUnit, row);
      }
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

interface MutableHero extends Omit<HeroDamageSummary, "bySource" | "total"> {
  sources: Map<string, DamageSource>;
}

function emptyHero(heroId: number): MutableHero {
  return {
    heroId,
    dealtToHeroes: 0,
    fromOwnedUnits: 0,
    selfInflicted: 0,
    takenFromHeroes: 0,
    dealtToBuildings: 0,
    dealtToOther: 0,
    dealtToIllusions: 0,
    sources: new Map(),
  };
}

/**
 * One ladder for both hands, so the two can never drift apart.
 *
 * @param byOwnedUnit the event was dealt by a unit this hero owns rather than
 * by the hero. It changes exactly two things: hero damage lands in
 * `fromOwnedUnits`, and the unit's attacks do not enter `bySource` — that list
 * answers «which of your abilities did this», and a summon's auto-attack
 * displacing a player's own spell would make it answer a different question.
 */
function addDealt(
  hero: MutableHero,
  event: DerivedDamageEvent,
  byOwnedUnit = false,
): void {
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
    if (byOwnedUnit) hero.fromOwnedUnits += event.value;
    else hero.dealtToHeroes += event.value;
  } else {
    hero.dealtToOther += event.value;
  }
  if (byOwnedUnit) return;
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
    // Derived at the end rather than accumulated, so it cannot go stale
    // against the two fields it sums.
    total: hero.dealtToHeroes + hero.fromOwnedUnits,
    bySource: [...sources.values()]
      .sort(byValue)
      .slice(0, MAX_SOURCES_PER_HERO),
  };
}

function byValue(a: { value: number }, b: { value: number }): number {
  return b.value - a.value;
}
