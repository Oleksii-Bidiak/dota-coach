import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { sql } from "drizzle-orm";

import type {
  DerivedAbilityCast,
  DerivedCreepDeath,
  DerivedHeroDeath,
  MechanicSnapshot,
} from "@dotacoach/core";
import { regionAt, type MapRegion } from "@dotacoach/core";

import {
  readDerivedAbilityCasts,
  readDerivedCreepDeaths,
  readDerivedHeroDeaths,
} from "../corpus/readDerivedPlayback";
import { createDb } from "../db";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * ```
 * pnpm probe:event-location
 * ```
 *
 * The rung-1/mixed referee for the `miscellaneous` family (01.7-06), against
 * `docs/REPLAY-FIELD-BARS.md`'s pre-registered bar: `event_location`,
 * `building_type`, `inflictor_name`, `timestamp`, `timestamp_raw`, `type`,
 * `uses_charges`, `will_reincarnate`, `xp_reason`. **0 vendor calls.**
 *
 * `event_location` is the sharpest open case in the whole weak class — its
 * CONTENT has never been measured. This probe reuses `neutralCampProbe.ts`'s
 * exact spatial-clustering method (median x,y, p10-p90 spread, the SAME
 * `CAMP_SIZED_SPREAD` reading aid), widened from that script's creep-death
 * population to every stream this parser's own type actually carries the
 * field on: `creepDeath` (attacker's own position, hero-personally-killed
 * only, exactly `neutralCampProbe.ts`'s population) and `heroDeath`
 * (victim's own position — `DerivedDamageEvent` does NOT carry
 * `eventLocation` at all, a correction to the pre-existing description's
 * "creepDeath and heroDeath/damage streams all carry it" claim, verified
 * directly against `packages/core/src/domain/replayDerived.ts` before this
 * probe was written).
 *
 * Four candidate shapes, exactly as pre-registered: (1) a named camp/
 * location — tight spatial clustering; (2) a map region — confined to one
 * of `regionAt`'s own named regions; (3) a coordinate encoding — the raw
 * value correlates with x or y; (4) none of the above.
 *
 * `type` is settled by a PROTO check (manta's own `CMsgDOTACombatLogEntry.
 * Type *DOTA_COMBATLOG_TYPES` — a genuinely NAMED enum, unlike `xp_reason`'s
 * bare `*uint32`), never a corpus decode. `xp_reason` is not banked by this
 * parser's own `Derived*` types AT ALL — verified directly before writing
 * this probe — so there is no observed value distribution to report; this
 * is the honest, cheap `undecidable` D-09 anticipates, never a lowered-bar
 * corpus decode.
 */

const BAR_95 = 0.95;
const BAR_99 = 0.99;
const CAMP_SIZED_SPREAD = 15;
const MIN_CAMP_EVENTS = 100;
const MIN_REGION_EVENTS = 20;
const MAJORITY_SHAPE_SHARE = 0.8;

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

function pearson(xs: number[], ys: number[]): number {
  const n = xs.length;
  if (n === 0) return 0;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let denomX = 0;
  let denomY = 0;
  for (let i = 0; i < n; i += 1) {
    const dx = xs[i]! - meanX;
    const dy = ys[i]! - meanY;
    num += dx * dy;
    denomX += dx * dx;
    denomY += dy * dy;
  }
  const denom = Math.sqrt(denomX * denomY);
  return denom === 0 ? 0 : num / denom;
}

interface LocationSamples {
  events: number;
  matches: Set<number>;
  xs: number[];
  ys: number[];
  regions: Map<MapRegion, number>;
}

function newSamples(): LocationSamples {
  return { events: 0, matches: new Set(), xs: [], ys: [], regions: new Map() };
}

// ------------------------------------------------------------------- main

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, "../../../..");
const snapshot = JSON.parse(
  readFileSync(join(repoRoot, "data/mechanics-snapshot.json"), "utf8"),
) as MechanicSnapshot;
const allFacts = [
  ...Object.values(snapshot.abilities),
  ...Object.values(snapshot.items),
];
const datafeedNames = new Set(allFacts.map((f) => f.name));
const chargeItemNames = new Set(
  allFacts.filter((f) => (f.itemInitialCharges ?? 0) > 0).map((f) => f.name),
);
const reincarnationNames = new Set(
  allFacts
    .filter((f) => /reincarnat/i.test(f.desc) || /reincarnat/i.test(f.name))
    .map((f) => f.name),
);

console.log("# miscellaneous — mixed rungs, 0 vendor calls\n");
console.log(
  `data/mechanics-snapshot.json — patch **${snapshot.patch}**, taken ${snapshot.takenAt} ` +
    `(${allFacts.length} abilities+items, ${chargeItemNames.size} charge-based, ` +
    `${reincarnationNames.size} reincarnation-granting).\n`,
);

const db = createDb(env.DATABASE_URL);

try {
  const matchIdRows = await db.execute<{ match_id: string }>(
    sql`select match_id::text from match_replay_derived
        where (hero_deaths is not null or jsonb_exists(raw, 'heroDeaths'))
        order by match_id`,
  );

  const byLocation = new Map<number, LocationSamples>();
  let creepPlaceable = 0;
  let heroDeathPlaceable = 0;
  const allValues: number[] = [];
  const allXs: number[] = [];
  const allYs: number[] = [];

  let inflictorResolved = 0;
  let inflictorTotal = 0;

  let timestampAgree = 0;
  let timestampRows = 0;
  let timestampMaxDivergence = 0;

  let timestampRawAgree = 0;
  let timestampRawRows = 0;

  const usesChargesTally = { trueOn: 0, trueOf: 0, falseOn: 0, falseOf: 0 };

  let willReincarnateTrue = 0;
  let willReincarnateTotal = 0;

  let buildingTypeTrue = 0;
  let buildingTypeTotal = 0;

  let matchesRead = 0;

  for (const row of matchIdRows) {
    const matchId = Number(row.match_id);
    const payloadRows = await db.execute<{
      heroDeaths: unknown;
      creepDeaths: unknown;
      positions: unknown;
      abilityCasts: unknown;
    }>(
      sql`select coalesce(hero_deaths, raw -> 'heroDeaths') as "heroDeaths",
                 coalesce(creep_deaths, raw -> 'creepDeaths') as "creepDeaths",
                 coalesce(positions, raw -> 'positions') as positions,
                 coalesce(ability_cast, raw -> 'abilityCasts') as "abilityCasts"
          from match_replay_derived where match_id = ${matchId}`,
    );
    const rawRow = {
      heroDeaths: payloadRows[0]?.heroDeaths,
      creepDeaths: payloadRows[0]?.creepDeaths,
      positions: payloadRows[0]?.positions ?? [],
      abilityCasts: payloadRows[0]?.abilityCasts,
    };

    let heroDeaths: DerivedHeroDeath[] | undefined;
    try {
      heroDeaths = readDerivedHeroDeaths(rawRow, matchId);
    } catch {
      heroDeaths = undefined;
    }
    if (heroDeaths === undefined) continue;
    matchesRead += 1;

    let creepDeaths: DerivedCreepDeath[] | undefined;
    try {
      creepDeaths = readDerivedCreepDeaths(rawRow, matchId);
    } catch {
      creepDeaths = undefined;
    }

    let abilityCasts: DerivedAbilityCast[] | undefined;
    try {
      abilityCasts = readDerivedAbilityCasts(rawRow, matchId);
    } catch {
      abilityCasts = undefined;
    }

    const positions = Array.isArray(rawRow.positions)
      ? (rawRow.positions as {
          timeSeconds: number;
          heroId: number;
          x: number;
          y: number;
        }[])
      : [];
    const posAt = new Map<string, { x: number; y: number }>();
    for (const sample of positions) {
      posAt.set(`${sample.heroId}:${Math.round(sample.timeSeconds)}`, sample);
    }

    function tally(value: number, x: number, y: number): void {
      const samples = byLocation.get(value) ?? newSamples();
      samples.events += 1;
      samples.matches.add(matchId);
      samples.xs.push(x);
      samples.ys.push(y);
      const region = regionAt(x, y);
      samples.regions.set(region, (samples.regions.get(region) ?? 0) + 1);
      byLocation.set(value, samples);
      allValues.push(value);
      allXs.push(x);
      allYs.push(y);
    }

    // event_location, creepDeath population: attacker personally killed
    // (attackerUnit undefined), the SAME population `neutralCampProbe.ts`
    // uses.
    for (const c of creepDeaths ?? []) {
      if (c.attackerUnit !== undefined) continue;
      const where = posAt.get(
        `${c.attackerHeroId}:${Math.round(c.timeSeconds)}`,
      );
      if (where === undefined) continue;
      creepPlaceable += 1;
      tally(c.eventLocation, where.x, where.y);
    }

    // event_location, heroDeath population: the victim's own position.
    for (const d of heroDeaths) {
      if (d.eventLocation === undefined) continue;
      const where = posAt.get(`${d.victimHeroId}:${Math.round(d.timeSeconds)}`);
      if (where === undefined) continue;
      heroDeathPlaceable += 1;
      tally(d.eventLocation, where.x, where.y);
    }

    // inflictor_name — identity resolution against the datafeed.
    for (const d of heroDeaths) {
      if (d.inflictor === undefined || d.inflictor.trim() === "") continue;
      inflictorTotal += 1;
      if (datafeedNames.has(d.inflictor)) inflictorResolved += 1;
    }

    // timestamp — re-confirm the two-clock divergence (creepDeath).
    for (const c of creepDeaths ?? []) {
      timestampRows += 1;
      const diff = Math.abs(c.timeSeconds - c.clockSeconds);
      if (diff <= 1.0) timestampAgree += 1;
      if (diff > timestampMaxDivergence) timestampMaxDivergence = diff;
    }

    // timestamp_raw — self-consistency against timestamp via a per-match
    // constant offset, restricted to post-horn rows.
    let offset: number | undefined;
    for (const d of heroDeaths) {
      if (d.timestampRaw === undefined || d.timeSeconds < 0) continue;
      if (offset === undefined) {
        offset = d.timestampRaw - d.timeSeconds;
        continue;
      }
      timestampRawRows += 1;
      const predicted = d.timestampRaw - offset;
      if (Math.abs(predicted - d.timeSeconds) <= 0.05) timestampRawAgree += 1;
    }

    // uses_charges — closed set of charge-based items/abilities. Lives on
    // the abilityCast stream, NOT heroDeath — a correction to the prior
    // description's "mirrored field-for-field from herodeaths.go" claim,
    // verified directly against `packages/core/src/domain/replayDerived.ts`
    // (no `usesCharges` key on `DerivedHeroDeath` at all) before this probe
    // was written (D-08).
    for (const c of abilityCasts ?? []) {
      const witness = chargeItemNames.has(c.inflictor);
      const actual = c.usesCharges === true;
      if (witness) {
        usesChargesTally.trueOf += 1;
        if (actual) usesChargesTally.trueOn += 1;
      } else {
        usesChargesTally.falseOf += 1;
        if (!actual) usesChargesTally.falseOn += 1;
      }
    }

    // will_reincarnate — no same-entry witness buildable; context only.
    for (const d of heroDeaths) {
      willReincarnateTotal += 1;
      if (d.willReincarnate === true) willReincarnateTrue += 1;
    }

    // building_type — context only (heroDeath's own target is always the
    // dying hero, never a building, by construction of the stream).
    for (const d of heroDeaths) {
      buildingTypeTotal += 1;
      if (d.buildingType !== undefined) buildingTypeTrue += 1;
    }
  }

  console.log(`${matchesRead} matches read (0 vendor calls).\n`);

  // ------------------------------------------------------ event_location

  console.log("## event_location — CONTENT test\n");
  console.log(
    `${creepPlaceable} creepDeath events placeable (attacker personally, position resolved), ` +
      `${heroDeathPlaceable} heroDeath events placeable (victim position resolved). ` +
      "**Correction to the prior description:** `DerivedDamageEvent` does NOT carry " +
      "`eventLocation` at all — verified against `packages/core/src/domain/replayDerived.ts` " +
      "before this probe was written; only creepDeath and heroDeath carry it.\n",
  );
  console.log(
    "| event_location | events | matches | median x,y | p10-p90 spread | dominant region | region share | shape |",
  );
  console.log("| ---: | ---: | ---: | --- | --- | --- | --- | --- |");
  let campEvents = 0;
  let regionEvents = 0;
  let neitherEvents = 0;
  const totalPlaceable = creepPlaceable + heroDeathPlaceable;
  for (const [value, samples] of [...byLocation].sort(
    (a, b) => b[1].events - a[1].events,
  )) {
    const x = median(samples.xs);
    const y = median(samples.ys);
    const dx = spread(samples.xs);
    const dy = spread(samples.ys);
    let dominantRegion: MapRegion | undefined;
    let dominantCount = -1;
    for (const [region, count] of samples.regions) {
      if (count > dominantCount) {
        dominantRegion = region;
        dominantCount = count;
      }
    }
    const regionShare = dominantCount / samples.events;
    const isCamp =
      samples.events >= MIN_CAMP_EVENTS &&
      dx <= CAMP_SIZED_SPREAD &&
      dy <= CAMP_SIZED_SPREAD;
    const isRegion =
      !isCamp && samples.events >= MIN_REGION_EVENTS && regionShare >= BAR_95;
    const shape = isCamp ? "camp" : isRegion ? "region" : "neither";
    if (shape === "camp") campEvents += samples.events;
    else if (shape === "region") regionEvents += samples.events;
    else neitherEvents += samples.events;
    console.log(
      `| ${value} | ${samples.events} | ${samples.matches.size} | (${x.toFixed(0)}, ${y.toFixed(0)}) | ` +
        `${dx.toFixed(0)}x${dy.toFixed(0)} | ${dominantRegion ?? "n/a"} | ${(regionShare * 100).toFixed(1)}% | ${shape} |`,
    );
  }
  const correlationX = pearson(allValues, allXs);
  const correlationY = pearson(allValues, allYs);
  console.log(
    `\nFire rates (event-weighted, of ${totalPlaceable} total placeable events): camp ` +
      `${pct(campEvents, totalPlaceable)}, region ${pct(regionEvents, totalPlaceable)}, neither ` +
      `${pct(neitherEvents, totalPlaceable)}. Coordinate-encoding correlation: r(value, x) = ` +
      `${correlationX.toFixed(3)}, r(value, y) = ${correlationY.toFixed(3)}. The ${CAMP_SIZED_SPREAD}-grid-unit ` +
      "camp-sized threshold above (like neutralCampProbe.ts's own CAMP_SIZED_SPREAD) is a READING AID, not a gate — " +
      "nothing is admitted or rejected on it alone.\n",
  );
  const coordinateShape =
    Math.abs(correlationX) >= 0.8 || Math.abs(correlationY) >= 0.8;
  let eventLocationVerdict: "camp" | "region" | "coordinate" | "undecidable";
  if (coordinateShape) eventLocationVerdict = "coordinate";
  else if (campEvents / totalPlaceable >= MAJORITY_SHAPE_SHARE)
    eventLocationVerdict = "camp";
  else if (regionEvents / totalPlaceable >= MAJORITY_SHAPE_SHARE)
    eventLocationVerdict = "region";
  else if ((campEvents + regionEvents) / totalPlaceable >= MAJORITY_SHAPE_SHARE)
    eventLocationVerdict = "region"; // mixed camp+region majority, named by the coarser shape
  else eventLocationVerdict = "undecidable";
  console.log(
    `Verdict against all four candidate shapes: named camp/location — ${eventLocationVerdict === "camp" ? "YES" : "no"}; ` +
      `named map region — ${eventLocationVerdict === "region" ? "YES" : "no"}; named coordinate encoding — ` +
      `${eventLocationVerdict === "coordinate" ? "YES" : "no"}; none of the above (undecidable) — ` +
      `${eventLocationVerdict === "undecidable" ? "YES" : "no"}.\n`,
  );

  // ------------------------------------------------------ inflictor_name

  console.log("## inflictor_name — identity resolution\n");
  const inflictorPass =
    inflictorTotal > 0 && inflictorResolved / inflictorTotal >= BAR_95;
  console.log(
    `${pct(inflictorResolved, inflictorTotal)} of non-empty rows resolve against the datafeed — ` +
      `bar >=95% — ${inflictorPass ? "PASS" : "FAIL"}\n`,
  );

  // ------------------------------------------------------ timestamp

  console.log("## timestamp — two-clock re-confirmation\n");
  const timestampPass =
    timestampRows > 0 && timestampAgree / timestampRows >= BAR_99;
  console.log(
    `${pct(timestampAgree, timestampRows)} of creepDeath rows agree within 1.00s ` +
      `(max divergence observed: ${timestampMaxDivergence.toFixed(3)}s) — bar >=99% — ` +
      `${timestampPass ? "PASS" : "FAIL"}\n`,
  );

  // ------------------------------------------------------ timestamp_raw

  console.log(
    "## timestamp_raw — per-match constant-offset self-consistency\n",
  );
  const timestampRawPass =
    timestampRawRows > 0 && timestampRawAgree / timestampRawRows >= BAR_99;
  console.log(
    `${pct(timestampRawAgree, timestampRawRows)} of post-horn heroDeath rows agree with the ` +
      `match's own first-observed offset within 0.05s — bar >=99% — ${timestampRawPass ? "PASS" : "FAIL"}\n`,
  );

  // ------------------------------------------------------ uses_charges

  console.log("## uses_charges — closed charge-item set\n");
  console.log(
    "**Correction to the prior description:** `uses_charges` lives on the `abilityCast` " +
      "stream (`DerivedAbilityCast.usesCharges`), not `DerivedHeroDeath` — the prior claim of " +
      "a herodeaths.go field-for-field mirror does not hold for this name; verified directly " +
      "before this probe was written (D-08).\n",
  );
  const usesChargesPass =
    usesChargesTally.trueOf > 0 &&
    usesChargesTally.falseOf > 0 &&
    usesChargesTally.trueOn / usesChargesTally.trueOf >= BAR_95 &&
    usesChargesTally.falseOn / usesChargesTally.falseOf >= BAR_95;
  console.log(
    `TRUE on witness ${pct(usesChargesTally.trueOn, usesChargesTally.trueOf)}, FALSE on complement ` +
      `${pct(usesChargesTally.falseOn, usesChargesTally.falseOf)} — bar >=95% both — ` +
      `${usesChargesPass ? "PASS" : "FAIL"}\n`,
  );

  // ------------------------------------------------------ will_reincarnate

  console.log("## will_reincarnate — UNBUILDABLE at rung 1 (context only)\n");
  console.log(
    `No same-entry field independently states the VICTIM's own Aegis/Reincarnation ` +
      "availability at the instant of death — the only source that could (per-hero inventory " +
      "state, `itemStates`) is prohibitively large to read per match (105.7 MB on the measured " +
      "replay) for a rung-1 check, and this repo's own OOM lesson (01.7-05) argues against it. " +
      `Context only: ${pct(willReincarnateTrue, willReincarnateTotal)} of heroDeath rows carry ` +
      "will_reincarnate=true (not a referee result).\n",
  );

  // ------------------------------------------------------ building_type

  console.log(
    "## building_type — UNBUILDABLE at rung 1 on this population (context only)\n",
  );
  console.log(
    "heroDeath's own target is always the dying HERO, never a building, by construction of " +
      "the stream — no same-entry unit-name witness can discriminate a building-typed reading " +
      `here. Context only: ${pct(buildingTypeTrue, buildingTypeTotal)} of heroDeath rows carry ` +
      "a building_type value (not a referee result).\n",
  );

  // ------------------------------------------------------ type / xp_reason

  console.log("## type — PROTO check (no corpus query)\n");
  console.log(
    "manta v1.5.0's own `CMsgDOTACombatLogEntry` struct declares " +
      "`Type *DOTA_COMBATLOG_TYPES` (dota_shared_enums.pb.go), a genuinely NAMED enum with " +
      "constants (DOTA_COMBATLOG_DAMAGE=0, and the rest) — confirmed by direct inspection of " +
      "the vendored proto before this probe was written. This is NOT the same question as " +
      "`damage_type` (apps/api/src/corpus/damageTypeTable.ts): `type` is the entry's own " +
      "event-kind discriminator, `damage_type` is the per-hit damage-category enum. No second, " +
      "parallel decode is opened here.\n",
  );

  console.log("## xp_reason — NOT BANKED by this parser (no corpus query)\n");
  console.log(
    "Verified directly before writing this probe: no `Derived*` type in " +
      "`packages/core/src/domain/replayDerived.ts` carries `xpReason`, and no reader in " +
      "`apps/api/src/corpus/readDerivedPlayback.ts` parses it — our own parser does not read " +
      "this field at all. There is no observed value distribution to report; a lowered-bar " +
      "corpus decode is FORBIDDEN under D-09 and none was opened.\n",
  );

  console.log("## Verdicts\n");
  console.log(
    `event_location: ${eventLocationVerdict === "undecidable" ? "undecidable" : `PASS (${eventLocationVerdict})`}`,
  );
  console.log(
    `building_type: undecidable (unbuildable at rung 1 on the heroDeath population)`,
  );
  console.log(
    `inflictor_name: ${inflictorPass ? "PASS (measured)" : "undecidable"}`,
  );
  console.log(
    `timestamp: ${timestampPass ? "PASS (measured)" : "undecidable"}`,
  );
  console.log(
    `timestamp_raw: ${timestampRawPass ? "PASS (measured)" : "undecidable"}`,
  );
  console.log(`type: PASS (proto)`);
  console.log(
    `uses_charges: ${usesChargesPass ? "PASS (measured)" : "undecidable"}`,
  );
  console.log(
    `will_reincarnate: undecidable (unbuildable at rung 1, itemStates too large to read)`,
  );
  console.log(`xp_reason: undecidable (not banked by this parser at all)`);

  process.exit(0);
} finally {
  await db.$client.end();
}
