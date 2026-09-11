import type { DerivedHealEvent } from "../domain/replayDerived";

/**
 * Who healed whom, from the banked `HEAL` stream (SPEC-0086) — the healing
 * matrix Dota Plus sells, done finer: `healFromLifesteal` and `healFromRegen`
 * kept apart from the total rather than folded in silently, so a reader can
 * see WHICH source kept a hero alive, not just that one did.
 *
 * On `damageSummary.ts`'s exact template: one pass, roster pre-seeded from
 * `heroIds`, absence typed rather than zero-filled. `HealingSummary` mirrors
 * `MatchDamageSummary`'s member names (`heroes`, `unattributed`, `events`) so
 * a later endpoint can copy that template without inventing new shapes.
 *
 * `value` is the amount as the wire states it, labelled as such wherever it
 * renders — this finder sums it and claims nothing more (the module comment
 * on `DerivedHealEvent` calls `value` opaque, the same discipline
 * `damageSummary.ts` already applies to its own `value`).
 */

/** One hero's healing given and received, split by the two named sources the wire carries. */
export interface HeroHealingSummary {
  heroId: number;
  /** Every heal this hero was the TARGET of — always creditable, since `targetUnit` is always present on the wire. */
  healingReceived: number;
  /**
   * Every heal this hero was credited as the SOURCE of. A pure-regen heal has
   * no `attackerHeroId` at all and contributes to nobody's `healingGiven` —
   * never guessed onto the target, the same "credited to nobody rather than
   * invented" discipline `damageSummary.ts` applies to `unattributed`.
   */
  healingGiven: number;
  /** The `healingReceived` share the wire flagged `healFromRegen` — kept apart, not folded into the total silently. */
  receivedFromRegen: number;
  /** The `healingReceived` share the wire flagged `healFromLifesteal` — kept apart, not folded into the total silently. */
  receivedFromLifesteal: number;
  /**
   * The `healingGiven` share with an ILLUSION on EITHER end, on
   * `HeroDamageSummary.dealtToIllusions`'s precedent (07.1-08).
   *
   * It exists so that one number on the screen can be checked against
   * another: `summariseHealMatrix` excludes an illusion on either end,
   * because an illusion's hero id is the id of the hero it COPIES and
   * crediting it would report a heal that never reached him. Without this
   * field the matrix was short of `healingGiven` by an amount nothing named
   * — measured 2026-09-11 at 329 to 6,239 per match across five matches, and
   * exactly 0 on the one match with no illusion heals at all, which is what
   * identified it.
   *
   * **Either end, not just the target**, so that subtracting it from
   * `healingGiven` leaves EXACTLY what the matrix holds, with no residue for
   * a reader to wonder about. Measured 2026-09-11 over eight matches: an
   * illusion healer is almost always healing ITSELF — `isAttackerIllusion`
   * is a subset of `isTargetIllusion` in eight cases of eight (80/80,
   * 131/131, 51/51, 12/12) — so the two conditions pick out nearly the same
   * entries. «Nearly» is the reason this takes both: one match carried 2
   * entries where they disagreed, and 2 unexplained is the same defect as
   * 2,000 unexplained, only harder to notice.
   *
   * It is a SHARE of `healingGiven`, not a sibling of it: subtract to get
   * what reached a real hero.
   */
  givenToIllusions: number;
}

/** A heal whose target names no hero — a summon, a building — credited to nobody's row. */
export interface UnattributedHealing {
  /** The `targetUnit` the entries carried. */
  unit: string;
  value: number;
  events: number;
}

export interface HealingSummary {
  heroes: readonly HeroHealingSummary[];
  unattributed: readonly UnattributedHealing[];
  /** Entries the stream carried, so a reader can see the summary is complete. */
  events: number;
}

function emptyHero(heroId: number): HeroHealingSummary {
  return {
    heroId,
    healingReceived: 0,
    healingGiven: 0,
    receivedFromRegen: 0,
    receivedFromLifesteal: 0,
    givenToIllusions: 0,
  };
}

function byValue(a: { value: number }, b: { value: number }): number {
  return b.value - a.value;
}

/**
 * @param healEvents every entry of the match's `HEAL` stream, unfiltered.
 * @param heroIds the match roster. A hero who received and gave no healing
 * at all still gets a row, so the view can show ten players rather than
 * "the ones who did something" — `damageSummary.ts`'s own discipline.
 */
export function summariseMatchHealing(
  healEvents: readonly DerivedHealEvent[],
  heroIds: readonly number[],
): HealingSummary {
  const heroes = new Map<number, HeroHealingSummary>();
  for (const heroId of heroIds) heroes.set(heroId, emptyHero(heroId));
  const unattributed = new Map<string, UnattributedHealing>();

  for (const heal of healEvents) {
    if (heal.targetHeroId === undefined) {
      // The wire names no hero for this heal at all (a summon, a building) —
      // crediting it to the nearest hero would be the exact invention
      // `damageSummary.ts`'s `unattributed` refuses.
      const unit = heal.targetUnit;
      const row = unattributed.get(unit) ?? { unit, value: 0, events: 0 };
      row.value += heal.value;
      row.events += 1;
      unattributed.set(unit, row);
      continue;
    }

    const target =
      heroes.get(heal.targetHeroId) ?? emptyHero(heal.targetHeroId);
    heroes.set(heal.targetHeroId, target);
    target.healingReceived += heal.value;
    if (heal.healFromRegen === true) target.receivedFromRegen += heal.value;
    if (heal.healFromLifesteal === true)
      target.receivedFromLifesteal += heal.value;

    // Absent on a pure-regen heal — the wire's own "nobody did this" — and
    // the target's own row is never guessed into the giver's seat for it.
    if (heal.attackerHeroId !== undefined) {
      const source =
        heroes.get(heal.attackerHeroId) ?? emptyHero(heal.attackerHeroId);
      heroes.set(heal.attackerHeroId, source);
      source.healingGiven += heal.value;
      // Kept as a SHARE rather than removed from the total: the shipped
      // column is what it has always been, and the matrix beside it now has
      // a named quantity to differ by instead of an unexplained residue.
      if (heal.isTargetIllusion === true || heal.isAttackerIllusion === true)
        source.givenToIllusions += heal.value;
    }
  }

  return {
    heroes: [...heroes.values()],
    unattributed: [...unattributed.values()].sort(byValue),
    events: healEvents.length,
  };
}
