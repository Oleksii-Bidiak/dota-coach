import type {
  DerivedCreepDeath,
  DerivedHeroDeath,
} from "../domain/replayDerived";

/**
 * Which hero owns a non-hero unit, read off streams that already answer it
 * (SPEC-0048 §A as amended).
 *
 * **The edge is banked, not inferred.** The parser resolves a summon's owner
 * through Valve's own running last-hit counter — the entity stream proposes
 * candidates, the counter picks one, and two heroes whose counters both admit
 * the events end in silence (`creeps.go`, `attributeOwned`). What it resolves
 * lands in two stored streams as a (name, owner) pair: `creepDeaths` carries
 * `attackerUnit` beside `attackerHeroId` whenever a unit a hero owns last-hits
 * something, and `heroDeaths` names the owner of a `summon` kill.
 *
 * This module only reads those pairs back. It does NOT match a combat-log name
 * against an entity class: that rule was measured on 2026-08-11 and every
 * variant of it is silent on every unit of the referee match, because Valve
 * spells the same unit `ShadowShaman_SerpentWard` on the entity and
 * `npc_dota_shadow_shaman_ward_1` in the log — two naming systems that coincide
 * only by luck (ADR-0015). The measured price of using this edge instead: hero
 * rows landing on the vendor's own `heroDamage` go 119/160 → 131/160 over the
 * 16 matches that carry a damage stream.
 *
 * **What it cannot see, stated rather than discovered later:** a unit reaches
 * this edge only by last-hitting something or killing a hero. A summon that
 * only ever damaged heroes is invisible to it, and 4 of those 16 matches gain
 * nothing at all.
 *
 * The obvious way to close that hole — let the `ownedUnits` census propose
 * owners and have Valve's `m_flHeroDamage` pick one — was measured and killed
 * on 2026-08-12 (SPEC-0055): the census names EVERY hero in every match, so it
 * has nothing to exclude.
 *
 * **And on 2026-08-13 the hole turned out not to need closing this way at
 * all.** Every damage entry carries `damageSource` — Valve's own name for the
 * hero on whose behalf the damage happened — banked since SPEC-0045 and asked
 * nothing until then. It reaches this module's own reference number (2,797 to
 * Shadow Shaman) directly, covers summons that never last-hit anything, and
 * separates an illusion's OWNER from the hero it copies, which this table
 * cannot do and got wrong.
 *
 * **So SPEC-0058 retired this table from the production path, and kept it as a
 * probe referee.** The criterion was not taste: a second reader survives only
 * if it answers a question the banked field cannot. For crediting it cannot —
 * 123/160 against 112/160, no match worse. What it uniquely retains is that it
 * is an INDEPENDENTLY-derived attribution, built from Valve's last-hit counter
 * rather than from `damageSource`, and available for every banked match with no
 * `.dem` on disk. That makes it the one cross-check that can still interrogate
 * the field on a future corpus, after the frozen 16-match referee's replays
 * expire (ADR-0013: `.dem`s die in <57 days). Its one reader is
 * `apps/api/src/scripts/damageSourceProbe.ts`.
 */

/** Unit name → owner, keyed by {@link ownedUnitKey}. */
export type UnitOwnership = ReadonlyMap<string, number>;

/**
 * The key both halves of the join use: a unit NAME is not an identity on its
 * own.
 *
 * Dominated neutrals carry identical names on both sides inside one match —
 * `neutral_enraged_wildkin` was observed on team 4 and team 2 at once — so a
 * name-only map would credit one team's creep to the other team's hero. Team
 * is the field that separates them, and the parser's own creep join has keyed
 * on the pair since SPEC-0037 for the same reason.
 */
export function ownedUnitKey(unit: string, team: number): string {
  return `${unit}|${team}`;
}

/**
 * Build the ownership table from the banked pairs.
 *
 * A key that two different heroes claim is DELETED rather than resolved —
 * Rubick stealing a summon puts one name under two owners inside one team, and
 * the rule that governs the creep stream already answers that case: exactly one
 * survivor or nothing. Silence loses a credit; a guess credits the wrong hero
 * on a page whose entire purpose is agreeing with the client.
 *
 * @param streams the banked replay, of which only these two are read.
 * @param roster the match's heroes, for the side a creep-death pair does not
 * carry on the row itself.
 */
export function ownedUnitOwners(
  streams: {
    readonly creepDeaths?: readonly DerivedCreepDeath[];
    readonly heroDeaths?: readonly DerivedHeroDeath[];
  },
  roster: readonly { heroId: number; isRadiant: boolean }[],
): UnitOwnership {
  const owners = new Map<string, number>();
  const contested = new Set<string>();
  // Radiant is 2 and Dire is 3 on the wire, which is what `attackerTeam`
  // carries and why a neutral's 4 can never collide with a hero's side.
  const sideOf = new Map(
    roster.map((player) => [player.heroId, player.isRadiant ? 2 : 3]),
  );

  const observe = (unit: string, team: number, owner: number): void => {
    const key = ownedUnitKey(unit, team);
    const seen = owners.get(key);
    if (seen !== undefined && seen !== owner) {
      contested.add(key);
      return;
    }
    owners.set(key, owner);
  };

  for (const death of streams.creepDeaths ?? []) {
    // Absent means the hero swung it themselves — the pair exists only when a
    // unit they own did.
    if (death.attackerUnit === undefined) continue;
    const team = sideOf.get(death.attackerHeroId);
    if (team === undefined) continue;
    observe(death.attackerUnit, team, death.attackerHeroId);
  }
  for (const death of streams.heroDeaths ?? []) {
    if (death.killerKind !== "summon" || death.killerHeroId === undefined) {
      continue;
    }
    observe(death.killerUnit, death.killerTeam, death.killerHeroId);
  }

  for (const key of contested) owners.delete(key);
  return owners;
}
