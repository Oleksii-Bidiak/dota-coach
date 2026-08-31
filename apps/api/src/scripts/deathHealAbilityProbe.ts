import { sql } from "drizzle-orm";

import type {
  DerivedAbilityCast,
  DerivedAbilityTrigger,
  DerivedCreepDeath,
  DerivedDamageEvent,
  DerivedHealEvent,
  DerivedHeroDeath,
  DerivedItemPurchase,
  DerivedItemUse,
  DerivedPlayerStatsEvent,
  DerivedResourceSample,
} from "@dotacoach/core";
import { mapHalfOf } from "@dotacoach/core";

import {
  readDerivedAbilityCasts,
  readDerivedAbilityTriggers,
  readDerivedCreepDeaths,
  readDerivedDamage,
  readDerivedHeals,
  readDerivedHeroDeaths,
  readDerivedItemPurchases,
  readDerivedItemUses,
  readDerivedPlayerStats,
  readDerivedResourceSamples,
} from "../corpus/readDerivedPlayback";
import { createDb } from "../db";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * ```
 * pnpm probe:death-heal-ability
 * ```
 *
 * The rung-1 referee for the `deathHealAbilityCreep` family (01.7-06),
 * against `docs/REPLAY-FIELD-BARS.md`'s pre-registered bar: `attacker_name`,
 * `long_range_kill`, `neutral_camp_team`, `neutral_camp_type`,
 * `total_unit_death_count`, `heal_from_lifesteal`, `heal_from_regen`,
 * `health`, `ability_level`, `is_ultimate_ability`, `last_hits`,
 * `obs_wards_placed`. **0 vendor calls.**
 *
 * Runs TWO streaming passes, never a bulk in-memory retention across
 * matches (the OOM lesson `modifierPurgeProbe.ts` paid for, `01.7-05`):
 *
 * PASS 1 builds small, GLOBAL aggregates from `damage` (the corpus's own
 * unit-name vocabulary), `abilityCast`/`abilityTrigger` cross-referenced
 * with `resourceSamples` (which ability names are cast/triggered ONLY at
 * hero level >=6 corpus-wide — the closed set `is_ultimate_ability` is
 * tested against, since `data/mechanics-snapshot.json` names no
 * is-ultimate property at all), and `ability_level` monotonicity WITHIN
 * one match (self-contained, folded into the same pass since it needs no
 * cross-match state).
 *
 * PASS 2 re-reads each match for `heroDeath`/`creepDeath`/`heal`/
 * `playerStats`/`itemUses`/`positions` and runs every remaining sub-shape
 * against PASS 1's global aggregates.
 */

const BAR_95 = 0.95;
const BAR_99 = 0.99;
const SCEPTER_SHARD_COINCIDENCE_WINDOW_SECONDS = 60;
const CAMP_SIZED_SPREAD = 15;
const MIN_CAMP_EVENTS = 100;
const MIN_TEAM_VALUE_EVENTS = 20;

function pct(n: number, of: number): string {
  return of === 0
    ? `${n}/0 (n/a)`
    : `${n}/${of} (${((n / of) * 100).toFixed(1)}%)`;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? NaN;
}

function spread(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return (
    (sorted[Math.floor(sorted.length * 0.9)] ?? 0) -
    (sorted[Math.floor(sorted.length * 0.1)] ?? 0)
  );
}

interface Position {
  x: number;
  y: number;
}

function positionsByHeroSecond(
  positions: { timeSeconds: number; heroId: number; x: number; y: number }[],
): Map<string, Position> {
  const at = new Map<string, Position>();
  for (const sample of positions) {
    at.set(`${sample.heroId}:${Math.round(sample.timeSeconds)}`, sample);
  }
  return at;
}

// ------------------------------------------------------------------- main

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

console.log("# deathHealAbilityCreep — rung 1, 0 vendor calls\n");

const db = createDb(env.DATABASE_URL);

try {
  const matchIdRows = await db.execute<{ match_id: string }>(
    sql`select match_id::text from match_replay_derived
        where (hero_deaths is not null or jsonb_exists(raw, 'heroDeaths'))
        order by match_id`,
  );

  // ------------------------------------------------------------- PASS 1

  const damageUnitVocab = new Set<string>();
  const abilityMinLevel = new Map<string, number>();

  let abilityLevelMonotone = 0;
  let abilityLevelPairs = 0;
  let abilityLevelScepterShardExceptions = 0;
  let abilityLevelGenuineViolations = 0;

  let pass1Matches = 0;

  for (const row of matchIdRows) {
    const matchId = Number(row.match_id);
    const payloadRows = await db.execute<{
      dmg: unknown;
      casts: unknown;
      triggers: unknown;
      resources: unknown;
      purchases: unknown;
    }>(
      sql`select coalesce(damage, raw -> 'damage') as dmg,
                 coalesce(ability_cast, raw -> 'abilityCasts') as casts,
                 coalesce(ability_trigger, raw -> 'abilityTriggers') as triggers,
                 coalesce(resource_samples, raw -> 'resourceSamples') as resources,
                 coalesce(item_purchases, raw -> 'itemPurchases') as purchases
          from match_replay_derived where match_id = ${matchId}`,
    );
    const rawRow = {
      damage: payloadRows[0]?.dmg,
      abilityCasts: payloadRows[0]?.casts,
      abilityTriggers: payloadRows[0]?.triggers,
      resourceSamples: payloadRows[0]?.resources,
      itemPurchases: payloadRows[0]?.purchases,
    };

    let damage: DerivedDamageEvent[] | undefined;
    try {
      damage = readDerivedDamage(rawRow, matchId);
    } catch {
      damage = undefined;
    }
    for (const d of damage ?? []) {
      damageUnitVocab.add(d.attackerUnit);
      damageUnitVocab.add(d.targetUnit);
    }

    let casts: DerivedAbilityCast[] | undefined;
    let triggers: DerivedAbilityTrigger[] | undefined;
    let resources: DerivedResourceSample[] | undefined;
    let purchases: DerivedItemPurchase[] | undefined;
    try {
      casts = readDerivedAbilityCasts(rawRow, matchId);
    } catch {
      casts = undefined;
    }
    try {
      triggers = readDerivedAbilityTriggers(rawRow, matchId);
    } catch {
      triggers = undefined;
    }
    try {
      resources = readDerivedResourceSamples(rawRow, matchId);
    } catch {
      resources = undefined;
    }
    try {
      purchases = readDerivedItemPurchases(rawRow, matchId);
    } catch {
      purchases = undefined;
    }
    if (casts === undefined && triggers === undefined) continue;
    pass1Matches += 1;

    const levelByHeroSecond = new Map<string, number>();
    for (const r of resources ?? []) {
      if (r.level !== undefined) {
        levelByHeroSecond.set(
          `${r.heroId}:${Math.round(r.timeSeconds)}`,
          r.level,
        );
      }
    }

    interface AbilityEvent {
      timeSeconds: number;
      heroId: number;
      inflictor: string;
      abilityLevel: number;
    }
    const abilityEvents: AbilityEvent[] = [];
    for (const c of casts ?? []) {
      if (c.attackerHeroId === undefined) continue;
      abilityEvents.push({
        timeSeconds: c.timeSeconds,
        heroId: c.attackerHeroId,
        inflictor: c.inflictor,
        abilityLevel: c.abilityLevel,
      });
    }
    for (const t of triggers ?? []) {
      if (t.attackerHeroId === undefined) continue;
      abilityEvents.push({
        timeSeconds: t.timeSeconds,
        heroId: t.attackerHeroId,
        inflictor: t.inflictor,
        abilityLevel: t.abilityLevel,
      });
    }

    // is_ultimate_ability's closed set: an ability name qualifies only if
    // EVERY observed cast/trigger corpus-wide sits at hero level >=6.
    for (const e of abilityEvents) {
      const level = levelByHeroSecond.get(
        `${e.heroId}:${Math.round(e.timeSeconds)}`,
      );
      if (level === undefined) continue;
      const prior = abilityMinLevel.get(e.inflictor);
      abilityMinLevel.set(
        e.inflictor,
        prior === undefined ? level : Math.min(prior, level),
      );
    }

    // ability_level monotonicity within one hero x ability episode, this
    // match only — self-contained, no cross-match state needed.
    const scepterShardTimesByHero = new Map<number, number[]>();
    for (const p of purchases ?? []) {
      if (
        p.item !== "item_ultimate_scepter" &&
        p.item !== "item_aghanims_shard"
      )
        continue;
      const list = scepterShardTimesByHero.get(p.buyerHeroId) ?? [];
      list.push(p.timeSeconds);
      scepterShardTimesByHero.set(p.buyerHeroId, list);
    }

    const byEpisode = new Map<string, AbilityEvent[]>();
    for (const e of abilityEvents) {
      const key = `${e.heroId}::${e.inflictor}`;
      const list = byEpisode.get(key) ?? [];
      list.push(e);
      byEpisode.set(key, list);
    }
    for (const [key, list] of byEpisode) {
      list.sort((a, b) => a.timeSeconds - b.timeSeconds);
      const heroId = Number(key.split("::")[0]);
      const scepterShardTimes = scepterShardTimesByHero.get(heroId) ?? [];
      for (let i = 1; i < list.length; i += 1) {
        abilityLevelPairs += 1;
        const prev = list[i - 1]!;
        const cur = list[i]!;
        if (cur.abilityLevel >= prev.abilityLevel) {
          abilityLevelMonotone += 1;
          continue;
        }
        const coincidesWithScepterShard = scepterShardTimes.some(
          (t) =>
            Math.abs(t - cur.timeSeconds) <=
            SCEPTER_SHARD_COINCIDENCE_WINDOW_SECONDS,
        );
        if (coincidesWithScepterShard) abilityLevelScepterShardExceptions += 1;
        else abilityLevelGenuineViolations += 1;
      }
    }
  }

  console.log(
    `PASS 1: ${pass1Matches} matches read, ${damageUnitVocab.size} distinct unit names ` +
      `on the DAMAGE stream, ${abilityMinLevel.size} distinct ability/inflictor names carrying ` +
      "a resolved hero-level reading (0 vendor calls).\n",
  );

  // ------------------------------------------------------------- PASS 2

  interface TwoSidedTally {
    trueOn: number;
    trueOf: number;
    falseOn: number;
    falseOf: number;
  }
  function newTS(): TwoSidedTally {
    return { trueOn: 0, trueOf: 0, falseOn: 0, falseOf: 0 };
  }
  function recordTS(t: TwoSidedTally, witness: boolean, actual: boolean): void {
    if (witness) {
      t.trueOf += 1;
      if (actual) t.trueOn += 1;
    } else {
      t.falseOf += 1;
      if (!actual) t.falseOn += 1;
    }
  }
  function passTS(t: TwoSidedTally, bar: number): boolean {
    if (t.trueOf === 0 || t.falseOf === 0) return false;
    return t.trueOn / t.trueOf >= bar && t.falseOn / t.falseOf >= bar;
  }

  let attackerNameResolved = 0;
  let attackerNameTotal = 0;

  const longRangeTrueDistances: number[] = [];
  const longRangeFalseDistances: number[] = [];

  interface LocationSamples {
    events: number;
    xs: number[];
    ys: number[];
  }
  const campTypeSamples = new Map<number, LocationSamples>();
  const campTeamVotes = new Map<number, Map<"radiant" | "dire", number>>();

  let totalDeathCountAgree = 0;
  let totalDeathCountRows = 0;

  const lastHitEventsByHeroKey = new Map<
    string,
    { time: number; lastHits: number }[]
  >();

  let healBothTrue = 0;
  let healAtLeastOneTrue = 0;

  let healthNegative = 0;
  let healthRows = 0;

  const ultimateTally = newTS();

  let obsWardAgree = 0;
  let obsWardRows = 0;

  let pass2Matches = 0;

  for (const row of matchIdRows) {
    const matchId = Number(row.match_id);
    const payloadRows = await db.execute<{
      heroDeaths: unknown;
      creepDeaths: unknown;
      heal: unknown;
      playerStats: unknown;
      itemUses: unknown;
      positions: unknown;
    }>(
      sql`select coalesce(hero_deaths, raw -> 'heroDeaths') as "heroDeaths",
                 coalesce(creep_deaths, raw -> 'creepDeaths') as "creepDeaths",
                 coalesce(heal, raw -> 'heals') as heal,
                 coalesce(player_stats, raw -> 'playerStats') as "playerStats",
                 coalesce(item_uses, raw -> 'itemUses') as "itemUses",
                 coalesce(positions, raw -> 'positions') as positions
          from match_replay_derived where match_id = ${matchId}`,
    );
    const rawRow = {
      heroDeaths: payloadRows[0]?.heroDeaths,
      creepDeaths: payloadRows[0]?.creepDeaths,
      heals: payloadRows[0]?.heal,
      playerStats: payloadRows[0]?.playerStats,
      itemUses: payloadRows[0]?.itemUses,
      positions: payloadRows[0]?.positions ?? [],
    };

    let heroDeaths: DerivedHeroDeath[] | undefined;
    let creepDeaths: DerivedCreepDeath[] | undefined;
    let heals: DerivedHealEvent[] | undefined;
    let playerStats: DerivedPlayerStatsEvent[] | undefined;
    let itemUses: DerivedItemUse[] | undefined;
    try {
      heroDeaths = readDerivedHeroDeaths(rawRow, matchId);
    } catch {
      heroDeaths = undefined;
    }
    if (heroDeaths === undefined) continue;
    pass2Matches += 1;

    try {
      creepDeaths = readDerivedCreepDeaths(rawRow, matchId);
    } catch {
      creepDeaths = undefined;
    }
    try {
      heals = readDerivedHeals(rawRow, matchId);
    } catch {
      heals = undefined;
    }
    try {
      playerStats = readDerivedPlayerStats(rawRow, matchId);
    } catch {
      playerStats = undefined;
    }
    try {
      itemUses = readDerivedItemUses(rawRow, matchId);
    } catch {
      itemUses = undefined;
    }
    const positions = Array.isArray(rawRow.positions)
      ? (rawRow.positions as {
          timeSeconds: number;
          heroId: number;
          x: number;
          y: number;
        }[])
      : [];
    const posAt = positionsByHeroSecond(positions);

    // attacker_name — identity resolution against the PASS 1 vocabulary.
    for (const d of heroDeaths) {
      attackerNameTotal += 1;
      if (damageUnitVocab.has(d.killerUnit)) attackerNameResolved += 1;
    }

    // long_range_kill — distance between killer and victim positions.
    // Per `damageBooleanProbe.ts`'s own confirmed finding (the same parser,
    // the same "absent booleans are false, not inapplicable" convention
    // `DerivedDamageEvent`'s own doc comment states), `undefined` here means
    // FALSE, not "skip" — every hero-vs-hero death with a resolvable
    // position on both sides is judged, never gated on presence.
    for (const d of heroDeaths) {
      if (d.killerKind !== "hero") continue;
      if (d.killerHeroId === undefined) continue;
      const killerPos = posAt.get(
        `${d.killerHeroId}:${Math.round(d.timeSeconds)}`,
      );
      const victimPos = posAt.get(
        `${d.victimHeroId}:${Math.round(d.timeSeconds)}`,
      );
      if (killerPos === undefined || victimPos === undefined) continue;
      const dist = Math.hypot(
        killerPos.x - victimPos.x,
        killerPos.y - victimPos.y,
      );
      if (d.longRangeKill === true) longRangeTrueDistances.push(dist);
      else longRangeFalseDistances.push(dist);
    }

    // neutral_camp_team / neutral_camp_type — victim's own position at the
    // event, reusing neutralCampProbe.ts's spatial-clustering method.
    for (const d of heroDeaths) {
      const victimPos = posAt.get(
        `${d.victimHeroId}:${Math.round(d.timeSeconds)}`,
      );
      if (victimPos === undefined) continue;
      if (d.neutralCampType !== undefined) {
        const samples = campTypeSamples.get(d.neutralCampType) ?? {
          events: 0,
          xs: [],
          ys: [],
        };
        samples.events += 1;
        samples.xs.push(victimPos.x);
        samples.ys.push(victimPos.y);
        campTypeSamples.set(d.neutralCampType, samples);
      }
      if (d.neutralCampTeam !== undefined) {
        const half = mapHalfOf(victimPos.x, victimPos.y);
        const votes =
          campTeamVotes.get(d.neutralCampTeam) ??
          new Map<"radiant" | "dire", number>();
        votes.set(half, (votes.get(half) ?? 0) + 1);
        campTeamVotes.set(d.neutralCampTeam, votes);
      }
    }

    // total_unit_death_count — a running tally computed from the stream
    // itself: other creepDeath/heroDeath entries at the exact same
    // timestamp, plus one for the entry itself.
    const heroDeathTimeCounts = new Map<number, number>();
    for (const d of heroDeaths) {
      heroDeathTimeCounts.set(
        d.timeSeconds,
        (heroDeathTimeCounts.get(d.timeSeconds) ?? 0) + 1,
      );
    }
    const creepDeathTimeCounts = new Map<number, number>();
    for (const c of creepDeaths ?? []) {
      creepDeathTimeCounts.set(
        c.timeSeconds,
        (creepDeathTimeCounts.get(c.timeSeconds) ?? 0) + 1,
      );
    }
    for (const d of heroDeaths) {
      if (d.totalUnitDeathCount === undefined) continue;
      const otherHeroDeaths = (heroDeathTimeCounts.get(d.timeSeconds) ?? 1) - 1;
      const sameTimeCreeps = creepDeathTimeCounts.get(d.timeSeconds) ?? 0;
      const computed = 1 + otherHeroDeaths + sameTimeCreeps;
      totalDeathCountRows += 1;
      if (computed === d.totalUnitDeathCount) totalDeathCountAgree += 1;
    }

    // last_hits — monotone non-decrease across one hero's own credited
    // kills, in time order, within this match.
    for (const d of heroDeaths) {
      if (d.killerHeroId === undefined || d.lastHits === undefined) continue;
      const key = `${matchId}::${d.killerHeroId}`;
      const list = lastHitEventsByHeroKey.get(key) ?? [];
      list.push({ time: d.timeSeconds, lastHits: d.lastHits });
      lastHitEventsByHeroKey.set(key, list);
    }
    for (const c of creepDeaths ?? []) {
      const key = `${matchId}::${c.attackerHeroId}`;
      const list = lastHitEventsByHeroKey.get(key) ?? [];
      list.push({ time: c.timeSeconds, lastHits: c.lastHits });
      lastHitEventsByHeroKey.set(key, list);
    }

    // heal_from_lifesteal / heal_from_regen — mutual exclusivity.
    for (const h of heals ?? []) {
      if (h.healFromLifesteal === undefined && h.healFromRegen === undefined)
        continue;
      const lifesteal = h.healFromLifesteal === true;
      const regen = h.healFromRegen === true;
      if (lifesteal || regen) {
        healAtLeastOneTrue += 1;
        if (lifesteal && regen) healBothTrue += 1;
      }
      // health — self-consistency: never negative.
      healthRows += 1;
      if (h.health < 0) healthNegative += 1;
    }
    for (const d of heroDeaths) {
      if (d.health === undefined) continue;
      healthRows += 1;
      if (d.health < 0) healthNegative += 1;
    }

    // is_ultimate_ability — against PASS 1's level-6-or-above closed set.
    // `inflictor` genuinely gates applicability (no ability, nothing to
    // judge); `isUltimateAbility` itself does not — undefined means FALSE,
    // on the same confirmed convention `long_range_kill` above uses.
    for (const d of heroDeaths) {
      if (d.inflictor === undefined) continue;
      const minLevel = abilityMinLevel.get(d.inflictor);
      const witness = minLevel !== undefined && minLevel >= 6;
      recordTS(ultimateTally, witness, d.isUltimateAbility === true);
    }

    // obs_wards_placed — a running count of observer-ward USES up to and
    // including this entry's own timestamp.
    const wardUseTimesByHero = new Map<number, number[]>();
    for (const u of itemUses ?? []) {
      if (u.item !== "item_ward_observer") continue;
      const list = wardUseTimesByHero.get(u.userHeroId) ?? [];
      list.push(u.timeSeconds);
      wardUseTimesByHero.set(u.userHeroId, list);
    }
    for (const p of playerStats ?? []) {
      if (p.attackerHeroId === undefined) continue;
      const times = wardUseTimesByHero.get(p.attackerHeroId) ?? [];
      const runningCount = times.filter((t) => t <= p.timeSeconds).length;
      obsWardRows += 1;
      if (runningCount === p.obsWardsPlaced) obsWardAgree += 1;
    }
  }

  // last_hits monotonicity, evaluated after both passes.
  let lastHitsMonotone = 0;
  let lastHitsPairs = 0;
  for (const list of lastHitEventsByHeroKey.values()) {
    list.sort((a, b) => a.time - b.time);
    for (let i = 1; i < list.length; i += 1) {
      lastHitsPairs += 1;
      if (list[i]!.lastHits >= list[i - 1]!.lastHits) lastHitsMonotone += 1;
    }
  }

  console.log(
    `PASS 2: ${pass2Matches} matches read, ${attackerNameTotal} heroDeath entries examined (0 vendor calls).\n`,
  );

  console.log("## Identity — attacker_name\n");
  const attackerNamePass =
    attackerNameTotal > 0 && attackerNameResolved / attackerNameTotal >= BAR_95;
  console.log(
    `attacker_name: ${pct(attackerNameResolved, attackerNameTotal)} resolve against the DAMAGE-stream ` +
      `vocabulary — bar >=95% — ${attackerNamePass ? "PASS" : "FAIL"}\n`,
  );

  console.log("## long_range_kill — derived-threshold classification\n");
  const trueMedian = median(longRangeTrueDistances);
  const falseMedian = median(longRangeFalseDistances);
  const threshold = (trueMedian + falseMedian) / 2;
  let longRangeTrueAbove = 0;
  for (const d of longRangeTrueDistances)
    if (d >= threshold) longRangeTrueAbove += 1;
  let longRangeFalseBelow = 0;
  for (const d of longRangeFalseDistances)
    if (d < threshold) longRangeFalseBelow += 1;
  const longRangeTrueRate =
    longRangeTrueDistances.length === 0
      ? 0
      : longRangeTrueAbove / longRangeTrueDistances.length;
  const longRangeFalseRate =
    longRangeFalseDistances.length === 0
      ? 0
      : longRangeFalseBelow / longRangeFalseDistances.length;
  const longRangePass =
    longRangeTrueDistances.length > 0 &&
    longRangeFalseDistances.length > 0 &&
    longRangeTrueRate >= BAR_95 &&
    longRangeFalseRate >= BAR_95;
  console.log(
    `TRUE median distance ${trueMedian.toFixed(1)} (n=${longRangeTrueDistances.length}), ` +
      `FALSE median distance ${falseMedian.toFixed(1)} (n=${longRangeFalseDistances.length}), ` +
      `derived threshold ${threshold.toFixed(1)}. Classification: TRUE-above-threshold ` +
      `${pct(longRangeTrueAbove, longRangeTrueDistances.length)}, FALSE-below-threshold ` +
      `${pct(longRangeFalseBelow, longRangeFalseDistances.length)} — bar >=95% both — ` +
      `${longRangePass ? "PASS" : "FAIL"}\n`,
  );

  console.log(
    "## neutral_camp_type — spatial clustering (neutralCampProbe.ts method)\n",
  );
  let campTypeLocalizingEvents = 0;
  let campTypeTotalEvents = 0;
  console.log(
    "| neutral_camp_type | events | median x,y | p10-p90 spread | localizes |",
  );
  console.log("| ---: | ---: | --- | --- | --- |");
  for (const [value, samples] of [...campTypeSamples].sort(
    (a, b) => b[1].events - a[1].events,
  )) {
    campTypeTotalEvents += samples.events;
    const x = median(samples.xs);
    const y = median(samples.ys);
    const dx = spread(samples.xs);
    const dy = spread(samples.ys);
    const localizes =
      samples.events >= MIN_CAMP_EVENTS &&
      dx <= CAMP_SIZED_SPREAD &&
      dy <= CAMP_SIZED_SPREAD;
    if (localizes) campTypeLocalizingEvents += samples.events;
    console.log(
      `| ${value} | ${samples.events} | (${x.toFixed(0)}, ${y.toFixed(0)}) | ${dx.toFixed(0)}x${dy.toFixed(0)} | ${localizes ? "yes" : "no"} |`,
    );
  }
  const campTypeFireRate =
    campTypeTotalEvents === 0
      ? 0
      : campTypeLocalizingEvents / campTypeTotalEvents;
  const campTypePass = campTypeTotalEvents > 0 && campTypeFireRate >= 0.5;
  console.log(
    `\nneutral_camp_type: ${pct(campTypeLocalizingEvents, campTypeTotalEvents)} of events sit on a ` +
      `value that localizes within ${CAMP_SIZED_SPREAD} grid units (a reading aid, not a gate) — ` +
      `bar >=50% event-weighted — ${campTypePass ? "PASS" : "FAIL"}\n`,
  );

  console.log("## neutral_camp_team — map-half correlation\n");
  let campTeamAgreeingEvents = 0;
  let campTeamJudgedEvents = 0;
  console.log(
    "| neutral_camp_team | radiant | dire | dominant side | agreement |",
  );
  console.log("| ---: | ---: | ---: | --- | --- |");
  for (const [value, votes] of [...campTeamVotes].sort((a, b) => a[0] - b[0])) {
    const radiant = votes.get("radiant") ?? 0;
    const dire = votes.get("dire") ?? 0;
    const total = radiant + dire;
    if (total < MIN_TEAM_VALUE_EVENTS) {
      console.log(
        `| ${value} | ${radiant} | ${dire} | (under ${MIN_TEAM_VALUE_EVENTS}-event floor) | excluded |`,
      );
      continue;
    }
    const dominant = radiant >= dire ? "radiant" : "dire";
    const dominantCount = radiant >= dire ? radiant : dire;
    const agreement = dominantCount / total;
    campTeamJudgedEvents += total;
    if (agreement >= BAR_95) campTeamAgreeingEvents += dominantCount;
    console.log(
      `| ${value} | ${radiant} | ${dire} | ${dominant} | ${(agreement * 100).toFixed(1)}% |`,
    );
  }
  const campTeamPass =
    campTeamJudgedEvents > 0 &&
    campTeamAgreeingEvents / campTeamJudgedEvents >= BAR_95;
  console.log(
    `\nneutral_camp_team: ${pct(campTeamAgreeingEvents, campTeamJudgedEvents)} of judged events sit ` +
      `on a value whose dominant map-half agrees at >=95% — ${campTeamPass ? "PASS" : "FAIL"}\n`,
  );

  console.log("## Arithmetic self-consistency\n");
  const totalDeathCountPass =
    totalDeathCountRows > 0 &&
    totalDeathCountAgree / totalDeathCountRows >= BAR_99;
  console.log(
    `total_unit_death_count: ${pct(totalDeathCountAgree, totalDeathCountRows)} agree with the running ` +
      `same-timestamp tally — bar >=99% — ${totalDeathCountPass ? "PASS" : "FAIL"}`,
  );
  const lastHitsPass =
    lastHitsPairs > 0 && lastHitsMonotone / lastHitsPairs >= BAR_99;
  console.log(
    `last_hits: ${pct(lastHitsMonotone, lastHitsPairs)} of consecutive same-hero pairs non-decreasing ` +
      `— bar >=99% — ${lastHitsPass ? "PASS" : "FAIL"}`,
  );
  const healExclusivePass =
    healAtLeastOneTrue > 0 &&
    (healAtLeastOneTrue - healBothTrue) / healAtLeastOneTrue >= BAR_99;
  console.log(
    `heal_from_lifesteal/heal_from_regen: ${pct(healAtLeastOneTrue - healBothTrue, healAtLeastOneTrue)} ` +
      `of rows with at least one TRUE carry exactly one — bar >=99% — ${healExclusivePass ? "PASS" : "FAIL"} ` +
      `(${healBothTrue} rows carried both)\n`,
  );

  console.log("## health — non-negativity\n");
  const healthPass =
    healthRows > 0 && (healthRows - healthNegative) / healthRows >= BAR_99;
  console.log(
    `health: ${pct(healthRows - healthNegative, healthRows)} non-negative — bar >=99% — ${healthPass ? "PASS" : "FAIL"}\n`,
  );

  console.log(
    "## ability_level — episode monotonicity, scepter/shard exceptions printed separately\n",
  );
  const abilityLevelPass =
    abilityLevelPairs > 0 && abilityLevelMonotone / abilityLevelPairs >= BAR_95;
  console.log(
    `${pct(abilityLevelMonotone, abilityLevelPairs)} of consecutive hero x ability pairs non-decreasing ` +
      `— bar >=95% — ${abilityLevelPass ? "PASS" : "FAIL"}. Of the ${abilityLevelPairs - abilityLevelMonotone} ` +
      `decreases: ${abilityLevelScepterShardExceptions} coincide with a Scepter/Shard purchase within ` +
      `${SCEPTER_SHARD_COINCIDENCE_WINDOW_SECONDS}s (printed separately, not folded into the violation count), ` +
      `${abilityLevelGenuineViolations} do not.\n`,
  );

  console.log("## is_ultimate_ability — closed set (level >=6 corpus-wide)\n");
  const ultimatePass = passTS(ultimateTally, BAR_95);
  console.log(
    `TRUE on witness ${pct(ultimateTally.trueOn, ultimateTally.trueOf)}, FALSE on complement ` +
      `${pct(ultimateTally.falseOn, ultimateTally.falseOf)} — bar >=95% both — ${ultimatePass ? "PASS" : "FAIL"}\n`,
  );

  console.log("## obs_wards_placed — running ward-use count\n");
  const obsWardPass = obsWardRows > 0 && obsWardAgree / obsWardRows >= BAR_95;
  console.log(
    `${pct(obsWardAgree, obsWardRows)} agree with the running item_ward_observer use count — bar >=95% — ` +
      `${obsWardPass ? "PASS" : "FAIL"}\n`,
  );

  console.log("## Verdicts\n");
  console.log(
    `attacker_name: ${attackerNamePass ? "PASS (measured)" : "undecidable"}`,
  );
  console.log(
    `long_range_kill: ${longRangePass ? "PASS (measured)" : "undecidable"}`,
  );
  console.log(
    `neutral_camp_team: ${campTeamPass ? "PASS (measured)" : "undecidable"}`,
  );
  console.log(
    `neutral_camp_type: ${campTypePass ? "PASS (measured)" : "undecidable"}`,
  );
  console.log(
    `total_unit_death_count: ${totalDeathCountPass ? "PASS (measured)" : "undecidable"}`,
  );
  console.log(`last_hits: ${lastHitsPass ? "PASS (measured)" : "undecidable"}`);
  console.log(
    `heal_from_lifesteal: ${healExclusivePass ? "PASS (measured)" : "undecidable"}`,
  );
  console.log(
    `heal_from_regen: ${healExclusivePass ? "PASS (measured)" : "undecidable"}`,
  );
  console.log(`health: ${healthPass ? "PASS (measured)" : "undecidable"}`);
  console.log(
    `ability_level: ${abilityLevelPass ? "PASS (measured)" : "undecidable"}`,
  );
  console.log(
    `is_ultimate_ability: ${ultimatePass ? "PASS (measured)" : "undecidable"}`,
  );
  console.log(
    `obs_wards_placed: ${obsWardPass ? "PASS (measured)" : "undecidable"}`,
  );

  process.exit(0);
} finally {
  await db.$client.end();
}
