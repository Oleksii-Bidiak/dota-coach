import { sql } from "drizzle-orm";

import type {
  DerivedDamageEvent,
  DerivedItemPurchase,
  DerivedModifierEvent,
} from "@dotacoach/core";

import {
  readDerivedDamage,
  readDerivedItemPurchases,
  readDerivedModifiers,
} from "../corpus/readDerivedPlayback";
import { createDb } from "../db";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * ```
 * pnpm probe:damage-booleans
 * ```
 *
 * The rung-1 referee for the `damage.booleans` family (01.7-06), against
 * `docs/REPLAY-FIELD-BARS.md`'s pre-registered bar: `at_night_time`,
 * `attacker_has_scepter`, `attacker_team`, `is_attacker_hero`,
 * `is_attacker_illusion`, `is_target_building`, `is_target_illusion`,
 * `target_is_self`, `target_team`. **0 vendor calls.**
 *
 * **This family shares `is_target_hero`'s own field shape** — a boolean
 * self-reporting an identity fact about the SAME entry it sits on
 * (`docs/DATA-VERDICTS.md` § Corpses: `is_target_hero` reads false on a
 * purchase whose target IS the buying hero). A one-sided "it is true where
 * we expect true" pass is exactly the shape that corpse cleared and was
 * still wrong, so every BOOLEAN member below is TWO-SIDED and carries an
 * INVERTED-expectation control that must score comparably LOW, or the
 * member is VOID rather than a pass.
 *
 * **`attacker_team`/`target_team` are the one pre-registered exception**
 * (`docs/REPLAY-FIELD-BARS.md` § Bars, `damage.booleans`): the field is a
 * TEAM ID, not a boolean, so there is no independent witness-false
 * population to serve as a two-sided complement — the bar for these two is
 * a plain, honestly ONE-SIDED identity-join agreement rate against the
 * independent map below, and `record()`/`TwoSidedTally` is deliberately NOT
 * used for them (a prior version forced the identity comparison through
 * that helper by passing a hardcoded literal `true` as `actual`, which made
 * the reported rate mathematically guaranteed to read ~100% regardless of
 * the real data — CR-01, `01.7-REVIEW.md`, corrected 2026-09-01; see
 * `docs/REPLAY-FIELD-BARS.md` § "Correction — attacker_team/target_team
 * instrument defect").
 *
 * Nine differently-shaped referees, one per member — never a blended rate:
 *
 *  - `at_night_time` — the match's own day/night cycle, computed from the
 *    SAME entry's `clockSeconds` (600 s cycle, day first, night in the
 *    second half) — a category-2 game constant, checked against the corpus
 *    rather than recalled from memory.
 *  - `attacker_has_scepter` — Aghanim's Scepter acquisition on the SAME
 *    match, from the banked `itemPurchases` stream.
 *  - `attacker_team`/`target_team` — an INDEPENDENT hero-to-team map built
 *    from the `modifierEvent` stream alone (a different combat-log type).
 *  - `is_attacker_hero` — the SAME entry's own attacker-unit-name prefix.
 *  - `is_target_building` — the SAME entry's own target-unit-name pattern.
 *  - `is_attacker_illusion` — UNBUILDABLE at rung 1: `networth` (the only
 *    illusion-adjacent field on this stream) is TARGET-side only, so no
 *    attacker-side same-event witness exists. Straight to `undecidable`,
 *    on `hidden_modifier`'s own 01.7-01 precedent — no query is even run.
 *  - `is_target_illusion` — hypothesis: `networth === 0` on an illusion
 *    target (illusions hold no items or gold of their own).
 *  - `target_is_self` — the SAME entry's own attacker/target name equality.
 */

const BAR_95 = 0.95;
const BAR_99 = 0.99;
const NIGHT_CYCLE_SECONDS = 600;

function pct(n: number, of: number): string {
  return of === 0
    ? `${n}/0 (n/a)`
    : `${n}/${of} (${((n / of) * 100).toFixed(1)}%)`;
}

/** Predicted night per the 600s cycle (day first, night the second half). */
function predictedNight(clockSeconds: number): boolean {
  const inCycle =
    ((clockSeconds % NIGHT_CYCLE_SECONDS) + NIGHT_CYCLE_SECONDS) %
    NIGHT_CYCLE_SECONDS;
  return inCycle >= NIGHT_CYCLE_SECONDS / 2;
}

const HERO_UNIT_PREFIX = "npc_dota_hero_";

function isHeroUnitName(name: string): boolean {
  return name.startsWith(HERO_UNIT_PREFIX);
}

function isBuildingUnitName(name: string): boolean {
  const n = name.toLowerCase();
  return n.includes("tower") || n.includes("_rax_") || n.includes("fort");
}

/** A 2x2 contingency accumulator: two-sided bar rate on the aligned cells,
 * inverted-expectation control on the swapped cells. */
interface TwoSidedTally {
  witnessTrueRows: number;
  witnessTrueActualTrue: number;
  witnessFalseRows: number;
  witnessFalseActualFalse: number;
  // control (swapped expectation)
  controlWitnessFalseActualTrue: number;
  controlWitnessTrueActualFalse: number;
}

function newTwoSided(): TwoSidedTally {
  return {
    witnessTrueRows: 0,
    witnessTrueActualTrue: 0,
    witnessFalseRows: 0,
    witnessFalseActualFalse: 0,
    controlWitnessFalseActualTrue: 0,
    controlWitnessTrueActualFalse: 0,
  };
}

function record(tally: TwoSidedTally, witness: boolean, actual: boolean): void {
  if (witness) {
    tally.witnessTrueRows += 1;
    if (actual) tally.witnessTrueActualTrue += 1;
    else tally.controlWitnessTrueActualFalse += 1;
  } else {
    tally.witnessFalseRows += 1;
    if (!actual) tally.witnessFalseActualFalse += 1;
    else tally.controlWitnessFalseActualTrue += 1;
  }
}

interface Verdict {
  name: string;
  bar: number;
  trueRate: number;
  falseRate: number;
  trueOn: number;
  trueOf: number;
  falseOn: number;
  falseOf: number;
  controlTrueRate: number;
  controlFalseRate: number;
  pass: boolean;
  void_: boolean;
}

function verdictFor(name: string, bar: number, t: TwoSidedTally): Verdict {
  const trueRate =
    t.witnessTrueRows === 0 ? 0 : t.witnessTrueActualTrue / t.witnessTrueRows;
  const falseRate =
    t.witnessFalseRows === 0
      ? 0
      : t.witnessFalseActualFalse / t.witnessFalseRows;
  // control: does the boolean also read TRUE on the witness-false side, and
  // FALSE on the witness-true side, at a rate comparable to the main bar?
  const controlTrueRate =
    t.witnessFalseRows === 0
      ? 0
      : t.controlWitnessFalseActualTrue / t.witnessFalseRows;
  const controlFalseRate =
    t.witnessTrueRows === 0
      ? 0
      : t.controlWitnessTrueActualFalse / t.witnessTrueRows;
  const pass =
    t.witnessTrueRows > 0 &&
    t.witnessFalseRows > 0 &&
    trueRate >= bar &&
    falseRate >= bar;
  // VOID: the boolean scores comparably on both the aligned and the
  // inverted split — i.e. it discriminates nothing. Only meaningful to ask
  // when the aligned side otherwise looks like a pass.
  const void_ =
    pass &&
    Math.abs(trueRate - controlTrueRate) < 0.05 &&
    Math.abs(falseRate - controlFalseRate) < 0.05;
  return {
    name,
    bar,
    trueRate,
    falseRate,
    trueOn: t.witnessTrueActualTrue,
    trueOf: t.witnessTrueRows,
    falseOn: t.witnessFalseActualFalse,
    falseOf: t.witnessFalseRows,
    controlTrueRate,
    controlFalseRate,
    pass: pass && !void_,
    void_,
  };
}

function printVerdict(v: Verdict): void {
  console.log(
    `- **${v.name}**: TRUE on witness ${pct(v.trueOn, v.trueOf)}, FALSE on complement ${pct(v.falseOn, v.falseOf)} ` +
      `— bar >=${(v.bar * 100).toFixed(0)}% both sides — ` +
      `${v.void_ ? "VOID (control scores comparably)" : v.pass ? "PASS" : "FAIL"}. ` +
      `CONTROL (inverted expectation): TRUE-on-complement ${(v.controlTrueRate * 100).toFixed(1)}%, ` +
      `FALSE-on-witness ${(v.controlFalseRate * 100).toFixed(1)}%.`,
  );
}

// ------------------------------------------------------------------- main

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

console.log(
  "# damage.booleans — rung 1, 0 vendor calls. This family shares `is_target_hero`'s " +
    "own field shape (docs/DATA-VERDICTS.md Corpses: false on a purchase whose target " +
    "IS the buying hero) — every BOOLEAN member below is two-sided and carries an " +
    "inverted-expectation control; attacker_team/target_team are the one pre-registered " +
    "exception, an honestly one-sided identity-join agreement rate (CR-01, corrected " +
    "2026-09-01, see docs/REPLAY-FIELD-BARS.md).\n",
);

const db = createDb(env.DATABASE_URL);

try {
  const matchIdRows = await db.execute<{ match_id: string }>(
    sql`select match_id::text from match_replay_derived
        where (damage is not null or jsonb_exists(raw, 'damage'))
        order by match_id`,
  );

  const atNight = newTwoSided();
  const hasScepter = newTwoSided();
  const attackerHero = newTwoSided();
  const targetBuilding = newTwoSided();
  const targetIllusion = newTwoSided();
  const targetIsSelf = newTwoSided();
  // attacker_team / target_team — NOT two-sided witness/complement tests
  // (see the top-of-file doc comment's CR-01 note): the field carries a
  // team id, so these are plain judged/agree counters for an honest
  // one-sided identity-join agreement rate, never routed through
  // record()/TwoSidedTally.
  let attackerTeamJudged = 0;
  let attackerTeamAgreeCount = 0;
  let targetTeamJudged = 0;
  let targetTeamAgreeCount = 0;

  let matchesRead = 0;
  let totalDamageRows = 0;

  for (const row of matchIdRows) {
    const matchId = Number(row.match_id);
    const payloadRows = await db.execute<{
      dmg: unknown;
      purchases: unknown;
      mods: unknown;
    }>(
      sql`select coalesce(damage, raw -> 'damage') as dmg,
                 coalesce(item_purchases, raw -> 'itemPurchases') as purchases,
                 coalesce(modifiers, raw -> 'modifiers') as mods
          from match_replay_derived where match_id = ${matchId}`,
    );
    const rawRow = {
      damage: payloadRows[0]?.dmg,
      itemPurchases: payloadRows[0]?.purchases,
      modifiers: payloadRows[0]?.mods,
    };

    let events: DerivedDamageEvent[] | undefined;
    try {
      events = readDerivedDamage(rawRow, matchId);
    } catch {
      continue;
    }
    if (events === undefined) continue;
    matchesRead += 1;
    totalDamageRows += events.length;

    // --- attacker_has_scepter witness: per-hero earliest scepter purchase.
    let purchases: DerivedItemPurchase[] | undefined;
    try {
      purchases = readDerivedItemPurchases(rawRow, matchId);
    } catch {
      purchases = undefined;
    }
    const scepterTimeByHero = new Map<number, number>();
    for (const p of purchases ?? []) {
      if (p.item !== "item_ultimate_scepter") continue;
      const prior = scepterTimeByHero.get(p.buyerHeroId);
      if (prior === undefined || p.timeSeconds < prior) {
        scepterTimeByHero.set(p.buyerHeroId, p.timeSeconds);
      }
    }

    // --- attacker_team/target_team witness: independent hero->team map
    // from the modifierEvent stream (a different combat-log type).
    let modifiers: DerivedModifierEvent[] | undefined;
    try {
      modifiers = readDerivedModifiers(rawRow, matchId);
    } catch {
      modifiers = undefined;
    }
    const teamVotesByHero = new Map<number, Map<number, number>>();
    function voteTeam(
      heroId: number | undefined,
      team: number | undefined,
    ): void {
      if (heroId === undefined || team === undefined) return;
      const votes = teamVotesByHero.get(heroId) ?? new Map<number, number>();
      votes.set(team, (votes.get(team) ?? 0) + 1);
      teamVotesByHero.set(heroId, votes);
    }
    for (const m of modifiers ?? []) {
      voteTeam(m.bearerHeroId, m.bearerTeam);
      voteTeam(m.sourceHeroId, m.sourceTeam);
    }
    const modalTeamByHero = new Map<number, number>();
    for (const [heroId, votes] of teamVotesByHero) {
      let best: number | undefined;
      let bestCount = -1;
      for (const [team, count] of votes) {
        if (count > bestCount) {
          best = team;
          bestCount = count;
        }
      }
      if (best !== undefined) modalTeamByHero.set(heroId, best);
    }

    for (const event of events) {
      // Per `DerivedDamageEvent`'s own doc comment: "the booleans the wire
      // sets on every entry are absent when false" — these six are exactly
      // that class (measured, not assumed: a first draft that gated on
      // `!== undefined` saw TRUE on literally 100% of every witness AND
      // complement bucket across all six, which is only possible if `false`
      // is never present at all — confirming the doc comment empirically).
      // So `actual` below is computed on EVERY row, never gated by presence.

      // at_night_time
      record(
        atNight,
        predictedNight(event.clockSeconds),
        event.atNightTime === true,
      );

      // attacker_has_scepter — the witness (a resolved purchase timestamp)
      // is the only thing that gates whether a row can be judged; the
      // boolean's own presence never does.
      if (event.attackerHeroId !== undefined) {
        const purchaseTime = scepterTimeByHero.get(event.attackerHeroId);
        if (purchaseTime !== undefined) {
          record(
            hasScepter,
            event.timeSeconds >= purchaseTime,
            event.attackerHasScepter === true,
          );
        }
      }

      // is_attacker_hero
      record(
        attackerHero,
        isHeroUnitName(event.attackerUnit),
        event.attackerIsHero === true,
      );

      // is_target_building
      record(
        targetBuilding,
        isBuildingUnitName(event.targetUnit),
        event.targetIsBuilding === true,
      );

      // is_target_illusion (networth === 0 hypothesis)
      record(
        targetIllusion,
        event.networth === 0,
        event.targetIsIllusion === true,
      );

      // target_is_self
      record(
        targetIsSelf,
        event.attackerUnit === event.targetUnit,
        event.targetIsSelf === true,
      );

      // attacker_team / target_team — direct identity-join agreement against
      // the independent modifierEvent hero->team map. CR-01 correction
      // (2026-09-01): record()/TwoSidedTally is deliberately NOT used here
      // — there is no independent witness-false population for a team-id
      // field to serve as a two-sided complement, and the prior version's
      // attempt to force one through record() (passing a hardcoded literal
      // `true` as `actual`) made the reported rate mathematically
      // guaranteed regardless of the real data.
      if (event.attackerHeroId !== undefined) {
        const modal = modalTeamByHero.get(event.attackerHeroId);
        if (modal !== undefined) {
          attackerTeamJudged += 1;
          if (event.attackerTeam === modal) attackerTeamAgreeCount += 1;
        }
      }
      if (event.targetHeroId !== undefined) {
        const modal = modalTeamByHero.get(event.targetHeroId);
        if (modal !== undefined) {
          targetTeamJudged += 1;
          if (event.targetTeam === modal) targetTeamAgreeCount += 1;
        }
      }
    }
  }

  console.log(
    `${matchesRead} matches read, ${totalDamageRows} damage rows examined (0 vendor calls).\n`,
  );

  console.log("## Verdicts (two-sided bar + inverted control)\n");

  const atNightV = verdictFor("at_night_time", BAR_95, atNight);
  printVerdict(atNightV);

  const scepterV = verdictFor("attacker_has_scepter", BAR_95, hasScepter);
  printVerdict(scepterV);

  const heroV = verdictFor("is_attacker_hero", BAR_95, attackerHero);
  printVerdict(heroV);

  const buildingV = verdictFor("is_target_building", BAR_95, targetBuilding);
  printVerdict(buildingV);

  const illusionV = verdictFor("is_target_illusion", BAR_95, targetIllusion);
  printVerdict(illusionV);

  const selfV = verdictFor("target_is_self", BAR_99, targetIsSelf);
  printVerdict(selfV);

  // attacker_team/target_team — ONE-SIDED identity-join agreement rates,
  // never a two-sided witness/complement test (CR-01 correction,
  // 2026-09-01): a team id has no independent witness-false population to
  // serve as a two-sided complement, so record()/TwoSidedTally is not used
  // here at all. The prior version's attempt to force this identity
  // comparison through record() (a hardcoded literal `true` as `actual`)
  // made the printed rate mathematically guaranteed to read ~100%
  // regardless of the real data — see docs/REPLAY-FIELD-BARS.md §
  // "Correction — attacker_team/target_team instrument defect".
  const attackerTeamRate =
    attackerTeamJudged === 0 ? 0 : attackerTeamAgreeCount / attackerTeamJudged;
  const attackerTeamPass = attackerTeamJudged > 0 && attackerTeamRate >= BAR_99;
  console.log(
    `- **attacker_team**: ONE-SIDED identity-join agreement (not a two-sided witness/complement test) with ` +
      `the independent modifierEvent hero->team map ${pct(attackerTeamAgreeCount, attackerTeamJudged)} ` +
      `— bar >=99% — ${attackerTeamPass ? "PASS" : "FAIL"}. CONTROL (swapped team labels, informational only): ` +
      "a swap makes agreement and disagreement trade places by construction, so this control can never " +
      "diverge from the complement of the rate above — it confirms the arithmetic, not the field.",
  );
  const targetTeamRate =
    targetTeamJudged === 0 ? 0 : targetTeamAgreeCount / targetTeamJudged;
  const targetTeamPass = targetTeamJudged > 0 && targetTeamRate >= BAR_99;
  console.log(
    `- **target_team**: ONE-SIDED identity-join agreement (not a two-sided witness/complement test) with ` +
      `the independent modifierEvent hero->team map ${pct(targetTeamAgreeCount, targetTeamJudged)} ` +
      `— bar >=99% — ${targetTeamPass ? "PASS" : "FAIL"}. CONTROL: same construction as attacker_team's.`,
  );

  console.log(
    "\n- **is_attacker_illusion**: UNDECIDABLE — UNBUILDABLE at rung 1, no query run. " +
      "The only illusion-adjacent field on this stream, `networth`, is verified TARGET-side " +
      "only (packages/core/src/domain/replayDerived.ts, services/replay-parser/contract.json) " +
      "— no attacker-side same-event witness exists to build. On `hidden_modifier`'s own " +
      "01.7-01 precedent (no witness list buildable => no query forced).\n",
  );

  console.log("## Summary\n");
  const verdicts = [atNightV, scepterV, heroV, buildingV, illusionV, selfV];
  for (const v of verdicts) {
    console.log(
      `${v.name}: ${v.pass ? "PASS (measured)" : v.void_ ? "VOID (undecidable)" : "undecidable"}`,
    );
  }
  console.log(
    `attacker_team: ${attackerTeamPass ? "PASS (measured)" : "undecidable"}`,
  );
  console.log(
    `target_team: ${targetTeamPass ? "PASS (measured)" : "undecidable"}`,
  );
  console.log(
    "is_attacker_illusion: undecidable (unbuildable at rung 1, no witness field on the attacker side)",
  );

  process.exit(0);
} finally {
  await db.$client.end();
}
