import type { DerivedHeroDeath } from "./replayDerived";

/**
 * Repairs the killer classification of a row banked by an OLDER parser
 * (SPEC-0041, measured 2026-08-08).
 *
 * **Why this exists rather than a re-parse.** The classification is the
 * parser's job and every rule here is also in `herodeaths.go`, which is
 * duplication and normally the wrong answer. It is the right one here because
 * of a fact about the corpus rather than about the code: a replay dies inside
 * 57 days (ADR-0013), the last corpus re-parse cost 78 rows their creep stream
 * outright — matches sitting on hosts that answer 403 forever — and a further
 * re-parse would buy a strictly SILENT correction at that price. Nothing this
 * function changes is user-visible: `other`, `lane-creep` and `tower` are all
 * outside `TEACHABLE_KILLERS`.
 *
 * **What it is for, then.** The `other` bucket is the instrument that finds the
 * next real defect — it is how the siege creep and the fountain were found at
 * all. An instrument holding 53 known misfiles out of 68 entries cannot do that
 * job, and the next reader would re-derive the same two answers.
 *
 * **Strictly narrowing.** It reads `other` and nothing else, so it cannot
 * disturb a classification the parser made; a name it does not recognise stays
 * `other`, which is the honest and silent outcome.
 *
 * Removable the day every banked row carries a parser version at or past the
 * one that knows these names — at which point this function becomes a no-op
 * that the corpus itself proves is a no-op.
 */

/**
 * The lane wave, which Valve spells in TWO families — the second is why this
 * is not one prefix test.
 *
 * Measured corpus-wide (`pnpm probe:killer-join`, 0 vendor calls): the siege
 * catapult's key omits the `creep_` infix, so **25 hero deaths to a catapult
 * sat in `other`** while the melee creep walking beside it classified
 * correctly. That it belongs to the wave is measured too — in the creep stream
 * the siege unit dies alongside the lane creeps it walks with.
 *
 * Prefixes rather than a list of four spellings, so an `_upgraded` form Valve
 * adds next patch is covered without an edit. A bare "contains siege" would
 * also claim any future unit with the word in its name; the team prefix is what
 * makes it the LANE's catapult.
 */
export function isLaneCreepName(unit: string): boolean {
  return (
    unit.startsWith("npc_dota_creep_") ||
    unit.startsWith("npc_dota_goodguys_siege") ||
    unit.startsWith("npc_dota_badguys_siege")
  );
}

/**
 * Every immovable thing that can kill a hero, not only towers — `tower` is the
 * label for the whole group, because "you dove a building" is one lesson and
 * not four.
 *
 * `fountain` is in the list because the first re-parse put `dota_fountain` in
 * `other`: it carries none of the building suffixes and does not even start
 * with `npc_dota_`.
 */
export function isStructureName(unit: string): boolean {
  return ["_tower", "_fort", "_rax", "_barracks", "fountain"].some((part) =>
    unit.includes(part),
  );
}

/**
 * The same death, with `other` re-read against names the parser has since
 * learned. Any other kind is returned untouched, by identity.
 */
export function repairKillerKind(death: DerivedHeroDeath): DerivedHeroDeath {
  if (death.killerKind !== "other") return death;
  if (isLaneCreepName(death.killerUnit)) {
    return { ...death, killerKind: "lane-creep" };
  }
  if (isStructureName(death.killerUnit)) {
    return { ...death, killerKind: "tower" };
  }
  return death;
}
