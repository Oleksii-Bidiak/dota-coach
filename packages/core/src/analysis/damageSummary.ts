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
 * **`total` is the number that matches the Dota client**, because every entry
 * is credited to the hero its own `damageSource` names — Valve's per-entry
 * statement of whose behalf the damage happened on, banked since SPEC-0045 and
 * read by nothing until SPEC-0058. It is `dealtToHeroes` — their own hands —
 * plus `fromOwnedUnits`, and the two stay separate underneath because which of
 * them a player improved is a different fact about their game.
 *
 * **Nothing here reconstructs ownership from the side any more.** The kill edge
 * this used to consult (SPEC-0048) was structurally blind to summons that never
 * last-hit anything, and wrong about illusions: Valve credits a replica to its
 * OWNER while a copy-based rule credits the hero it imitates. Crediting by the
 * field took exact hero rows against Valve's own `m_flHeroDamage` from 112/160
 * to 123/160 over the 16 replays with a referee, and no match got worse.
 *
 * Two exclusions the wire supports make `dealtToHeroes` Valve's: illusion
 * targets, and SELF-damage. The second is the load-bearing one — Pudge's Rot
 * damages Pudge, and counting it read as 120% of the client's number.
 *
 * What remains unexplained is named rather than smoothed: **Spectre −119**,
 * where both of Valve's own counters agree against us. She owns no units on the
 * referee match, so the source rule moves her for nobody: 15,772 against their
 * 15,891, exactly as before. Jakiro's +794 was on this list and is not a defect
 * of ours: the replay's `m_flHeroDamage` says 9,950 while STRATZ says 10,744,
 * which is our number exactly (SPEC-0048 probe report) — two of Valve's
 * counters disagreeing.
 *
 * The one thing this must never do is flatter the data, which is why
 * `unattributed` still exists. It now holds ONLY what Valve itself credits to
 * nobody — lane creeps, towers, neutrals naming themselves — and a view that
 * folded those into the nearest hero would be inventing attribution.
 */

/** Damage a hero dealt and took, split the few ways the wire supports. */
export interface HeroDamageSummary {
  heroId: number;
  /**
   * To heroes by their OWN HAND — source-credited entries where
   * `attackerUnit === damageSource`. Illusion targets and SELF-damage excluded,
   * both counted separately below.
   *
   * A hero's own illusions land here: the two names are equal, and Valve's own
   * counter merges them anyway. An ENEMY-owned replica has
   * `attackerUnit !== damageSource` and pays its owner instead, so the hero it
   * copies gets nothing for it — which is what reconciled Axe, Phantom Lancer,
   * Dark Seer and Grimstroke on 8916184844, four for four, with no residue.
   *
   * Those two exclusions are not taste. Without the self-damage one, Pudge
   * reads 120% of Valve's number, because Rot damages Pudge (SPEC-0045 probe
   * report, per-hero pass).
   */
  dealtToHeroes: number;
  /**
   * To heroes THROUGH the units this hero owns — source-credited entries where
   * `attackerUnit !== damageSource`: serpent wards, dominated creeps, the
   * replicas a hero owns. Valve credits these to the owner and so do we;
   * keeping it as its own field is what lets the view show whose hands did the
   * work, and it is the one thing on this page the Dota client does not show.
   *
   * Coverage is now every entry rather than every unit the kill edge could
   * see: on 8916184791 this is exactly `npc_dota_shadow_shaman_ward_1` 1,858 +
   * `npc_dota_shadow_shaman_ward_2` 939 = 2,797, the figure SPEC-0048 built a
   * whole join to reach.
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
   * The exact mirror of `total`: damage taken from every entry whose
   * `damageSource` resolves to a hero — ward and replica damage included.
   *
   * Same predicate on both sides, so a match's two columns describe ONE game
   * and the per-match invariant Σ `total` = Σ `takenFromHeroes` holds by
   * construction. SPEC-0048 suspended that principle while ownership was
   * unmeasured on the taken side; the field measures it now, so it is restored
   * (SPEC-0058 ⚠ 2, founder decision). This column sums what arrived from
   * heroes' actions; the dealt side says from whom.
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

/** Damage whose `damageSource` names no hero — Valve credits it to nobody. */
export interface UnattributedDamage {
  /**
   * The `damageSource` the entries carried, e.g.
   * `npc_dota_creep_goodguys_melee` — which for these entries is the unit
   * naming itself. Falls back to `attackerUnit` only when the source is an
   * empty string, a case measured at 0 of 6,236,597 entries.
   */
  unit: string;
  value: number;
  events: number;
}

export interface MatchDamageSummary {
  heroes: readonly HeroDamageSummary[];
  /**
   * **The honesty line, not a footnote.** Lane creeps, towers and neutrals live
   * here, because Valve itself names nobody for them. Since SPEC-0058 that is
   * ALL it holds: no summon lands here for want of an ownership edge, because
   * the edge is on the entry. A view that hides this teaches a reader to
   * distrust the page instead of to read it.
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
 */
export function summariseMatchDamage(
  damage: readonly DerivedDamageEvent[],
  heroIds: readonly number[],
): MatchDamageSummary {
  const heroes = new Map<number, MutableHero>();
  for (const heroId of heroIds) heroes.set(heroId, emptyHero(heroId));
  const unattributed = new Map<string, UnattributedDamage>();
  const names = heroNamesFromStream(damage);

  for (const event of damage) {
    // Valve's own answer to «on whose behalf», per entry. `attackerHeroId` is
    // no longer consulted for crediting at all — it feeds the name map and
    // nothing else — because falling back to it would silently reinstate
    // crediting an illusion to the hero it COPIES, which is the defect
    // SPEC-0058 removes.
    const owner = names.get(event.damageSource);
    if (owner === undefined) {
      // Valve credits this to nobody: a lane creep, a tower, a neutral naming
      // itself. Folding it into the nearest hero would invent attribution.
      const unit =
        event.damageSource === "" ? event.attackerUnit : event.damageSource;
      const row = unattributed.get(unit) ?? { unit, value: 0, events: 0 };
      row.value += event.value;
      row.events += 1;
      unattributed.set(unit, row);
    } else {
      // A hero the roster does not list is possible in principle (a mid-match
      // swap the cache missed) and is recorded rather than dropped: losing
      // damage silently is the failure mode this whole stream exists against.
      const hero = heroes.get(owner) ?? emptyHero(owner);
      heroes.set(owner, hero);
      // Everything the unit did follows it to its owner, split by what it
      // landed on — the ward is the shaman's spell (founder, 2026-08-11), and
      // dropping the two thirds of it that hit creeps and towers would be the
      // silent loss this stream exists against.
      addDealt(hero, event, event.attackerUnit !== event.damageSource);
    }
    // The EXACT mirror of the dealt side's hero-damage branch — the same five
    // conditions, so a match's two columns describe one game and
    // Σ `total` = Σ `takenFromHeroes` holds by construction (SPEC-0058 ⚠ 2).
    // The predicate is «the source resolved to a hero», never the
    // `is_attacker_hero` flag: that flag is banked as data and is not asked
    // questions (SPEC-0045 §A.1).
    if (
      owner !== undefined &&
      event.targetHeroId !== undefined &&
      event.targetIsIllusion !== true &&
      event.targetIsSelf !== true &&
      event.targetIsBuilding !== true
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
 * @param byOwnedUnit the entry's `attackerUnit` is not its `damageSource` — a
 * unit this hero owns swung it rather than the hero. It changes exactly two
 * things: hero damage lands in `fromOwnedUnits`, and the entry does not enter
 * `bySource` — that list answers «which of your abilities did this», and
 * neither a summon's auto-attack nor a portrait's Axe-shaped attack among
 * Grimstroke's abilities would answer that question.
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
