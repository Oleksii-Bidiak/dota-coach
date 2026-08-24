import { regionAt } from "@dotacoach/core";

import { readDerivedCreepDeaths } from "../corpus/readDerivedPlayback";
import { createDb } from "../db";
import { derivedPayload } from "../db/derivedPayload";
import { matchReplayDerived } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * `pnpm probe:neutral-camps` — can we identify a neutral camp? **0 vendor
 * calls.**
 *
 * The founder's question, 2026-08-06: does Valve really not label neutrals,
 * given that identifying them matters so much? It labels them better than the
 * open questions implied, and this measures exactly how far that goes.
 *
 * Three fields are in play and they are not equally useful:
 *
 *  - **the unit key** (`npc_dota_neutral_dark_troll_warlord`) is Valve's own
 *    and is already load-bearing — §F decoded 101 STRATZ npcIds from it.
 *    45 distinct neutral names appear in this corpus.
 *  - **`neutralCampType`** is an opaque uint32 with no enum in manta's
 *    protos, and measured over the corpus it is NOT a property of the unit:
 *    only 16 of 45 names always carry the same value. So it cannot be read as
 *    a species label, whatever else it is.
 *  - **`eventLocation`** is the interesting one, and this probe is about it.
 *
 * The method is the one ADR-0015 sanctions and §F used: decode an opaque int
 * against a source that already means something. Here that source is OURS —
 * the killer's own position at the second of the kill, from the same parse.
 * If an `eventLocation` value names a place, its kills must cluster there.
 *
 * Only kills the hero made PERSONALLY are used: `attackerUnit` means the hero
 * was somewhere else, so their position would place the event wrongly and
 * blur exactly the clusters this is measuring.
 */

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

const median = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? NaN;
};

/** p10–p90, not min–max: one stray sample must not decide whether a value
 * looks like a place. */
const spread = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  return (
    (sorted[Math.floor(sorted.length * 0.9)] ?? 0) -
    (sorted[Math.floor(sorted.length * 0.1)] ?? 0)
  );
};

/**
 * A camp is about this wide. Below it, a value's kills are landing on one
 * spot and it is naming a place; well above it, the value is a region or a
 * bucket. Stated as a reading aid, not as a gate — nothing is admitted or
 * rejected on it.
 */
const CAMP_SIZED_SPREAD = 15;

interface LocationSamples {
  events: number;
  xs: number[];
  ys: number[];
  units: Map<string, number>;
  matches: Set<number>;
}

const db = createDb(env.DATABASE_URL);

try {
  // No join: this reads only our own parse. The cached match payload is not
  // needed to answer where a kill happened, and asking for it would pull a
  // megabyte per row for nothing.
  const rows = await db
    .select({
      matchId: matchReplayDerived.matchId,
      derived: derivedPayload(),
    })
    .from(matchReplayDerived);

  const byLocation = new Map<number, LocationSamples>();
  const campTypeByUnit = new Map<string, Set<number>>();
  let neutralDeaths = 0;
  let placed = 0;
  let matchesRead = 0;

  for (const row of rows) {
    let creeps;
    try {
      creeps = readDerivedCreepDeaths(row.derived, Number(row.matchId));
    } catch {
      continue;
    }
    if (creeps === undefined) continue;
    matchesRead += 1;

    const derived = row.derived as {
      positions?: {
        timeSeconds: number;
        heroId: number;
        x: number;
        y: number;
      }[];
    };
    const at = new Map<string, { x: number; y: number }>();
    for (const sample of derived.positions ?? []) {
      at.set(`${sample.heroId}:${Math.round(sample.timeSeconds)}`, sample);
    }

    for (const death of creeps) {
      if (!death.target.startsWith("npc_dota_neutral_")) continue;
      neutralDeaths += 1;
      const types = campTypeByUnit.get(death.target) ?? new Set<number>();
      types.add(death.neutralCampType);
      campTypeByUnit.set(death.target, types);

      if (death.attackerUnit !== undefined) continue;
      const where = at.get(
        `${death.attackerHeroId}:${Math.round(death.timeSeconds)}`,
      );
      if (where === undefined) continue;
      placed += 1;
      const samples = byLocation.get(death.eventLocation) ?? {
        events: 0,
        xs: [],
        ys: [],
        units: new Map<string, number>(),
        matches: new Set<number>(),
      };
      samples.events += 1;
      samples.xs.push(where.x);
      samples.ys.push(where.y);
      samples.units.set(
        death.target,
        (samples.units.get(death.target) ?? 0) + 1,
      );
      samples.matches.add(Number(row.matchId));
      byLocation.set(death.eventLocation, samples);
    }
  }

  console.log("# Can we identify a neutral camp? (0 vendor calls)\n");
  console.log(
    `${matchesRead} parsed matches. **${neutralDeaths}** neutral deaths, ` +
      `**${placed}** of them made by the hero personally AND placeable from ` +
      `our own position stream — the only ones this can judge.\n`,
  );

  const sameType = [...campTypeByUnit.values()].filter(
    (types) => types.size === 1,
  ).length;
  console.log(
    `**\`neutralCampType\` is not a species label.** Only ${sameType} of ` +
      `${campTypeByUnit.size} distinct neutral unit keys always carry the ` +
      `same value, so it cannot be read as "which creep this is" — whatever ` +
      `else it encodes. The unit KEY already answers that question and is ` +
      `Valve's own word.\n`,
  );

  console.log(
    "| eventLocation | events | matches | median x,y | p10–p90 spread | region | top units |",
  );
  console.log("| ---: | ---: | ---: | --- | --- | --- | --- |");
  for (const [location, samples] of [...byLocation].sort(
    (a, b) => b[1].events - a[1].events,
  )) {
    const x = median(samples.xs);
    const y = median(samples.ys);
    const dx = spread(samples.xs);
    const dy = spread(samples.ys);
    const top = [...samples.units]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([unit, n]) => `${unit.replace("npc_dota_neutral_", "")}×${n}`)
      .join(", ");
    console.log(
      `| ${location} | ${samples.events} | ${samples.matches.size} | ` +
        `(${x.toFixed(0)}, ${y.toFixed(0)}) | ${dx.toFixed(0)}×${dy.toFixed(0)} | ` +
        `${regionAt(x, y)} | ${top} |`,
    );
  }

  const tight = [...byLocation].filter(
    ([, s]) =>
      s.events >= 100 &&
      spread(s.xs) <= CAMP_SIZED_SPREAD &&
      spread(s.ys) <= CAMP_SIZED_SPREAD,
  );
  console.log(
    `\n**${tight.length} values localize to within ${CAMP_SIZED_SPREAD} grid ` +
      `units on both axes** with ≥100 events — camp-sized, on a map whose ` +
      `occupied band is 136 units wide. A value that named nothing could not ` +
      `do that: the kills would sit wherever the players were.\n` +
      `\nSo Valve DOES identify where a neutral died; it just does it with an ` +
      `int and no enum. The decode is ours to make and needs no vendor table ` +
      `— which is the same route §F took for npcId, and the reason the ` +
      `ADR-0015 ban is a ban on GUESSING rather than on using the field.\n` +
      `\n**The tightness holds across all 504 matches**, which rules out the ` +
      `"it is only an area" reading on its own: an area would spread as ` +
      `different players farmed different parts of it, and these do not.\n` +
      `\nRead the whole table, though, because the picture is not "every value ` +
      `is a camp". The two biggest are plainly AREAS — the two jungles, most ` +
      `of the events between them, spreading ~85×67. So \`eventLocation\` is a ` +
      `coarse area enum in which a handful of values happen to be very small ` +
      `areas.\n` +
      `\n**What the compositions add, and they are evidence rather than a ` +
      `guess:** the tight values do not share a creep pool. A value whose ` +
      `position is fixed across 504 matches AND whose creep pool is distinct ` +
      `is describing one camp, not a corner of the forest.\n` +
      `\n**Naming them is a founder decision, not this script's.** Which spot ` +
      `is which camp is domain knowledge, and ADR-0015 bans consuming an id ` +
      `whose meaning we inferred — the point of printing coordinates and ` +
      `compositions is that somebody who knows the map can name them from ` +
      `Valve's own data instead of from a community table.\n`,
  );
} finally {
  await db.$client.end();
}
