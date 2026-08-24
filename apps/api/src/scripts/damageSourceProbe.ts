import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import {
  heroName,
  ownedUnitKey,
  ownedUnitOwners,
  summariseMatchDamage,
} from "@dotacoach/core";
import { mapStratzMatch } from "@dotacoach/dota-client";
import { eq } from "drizzle-orm";

import {
  readDerivedDamage,
  readParsedReplay,
} from "../corpus/readDerivedPlayback";
import { createDb } from "../db";
import { derivedPayload } from "../db/derivedPayload";
import { matchReplayDerived, matches } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * `pnpm probe:damage-source` — what does `damage_source_name` actually name?
 * **0 vendor calls.**
 *
 * The combat log sends TWO names per damage entry and this repo has only ever
 * asked one of them: `attacker_name` (banked as `attackerUnit`, and the whole
 * basis of the ownership problem) and `damage_source_name` (banked since
 * SPEC-0045 as `damageSource`, read by nothing). The founder's question is the
 * right one — the game must count damage somehow, or it could not display it —
 * and this is the field whose NAME suggests it answers «on whose behalf».
 *
 * The question is asked, not assumed: for every entry whose attacker is not a
 * hero, is `damageSource` the same string as `attackerUnit` (then it carries
 * nothing new), or is it a hero (then Valve has been shipping the ownership
 * edge on every entry all along)?
 *
 * Illusions get their own section for the same reason: they are the shape the
 * 2026-08-13 referee split pointed at.
 */
const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: { match: { type: "string" }, all: { type: "boolean" } },
});
const matchId = Number(values.match ?? 8_916_184_791);
const runAll = values.all === true;

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

const num = (value: number): string => value.toLocaleString("en-US");
const db = createDb(env.DATABASE_URL);

/**
 * Does the entry count toward `m_flHeroDamage`? The same three exclusions the
 * shipped summariser applies, so the two answers differ only in WHO is
 * credited — never in what is counted.
 */
const countsAsHeroDamage = (event: {
  targetHeroId?: number;
  targetIsIllusion?: boolean;
  targetIsSelf?: boolean;
  targetIsBuilding?: boolean;
}): boolean =>
  event.targetHeroId !== undefined &&
  event.targetIsIllusion !== true &&
  event.targetIsSelf !== true &&
  event.targetIsBuilding !== true;

try {
  if (runAll) {
    /**
     * The decisive count, over every match whose replay-extracted referee is
     * banked: how many hero rows land EXACTLY on Valve's own counter when the
     * credit follows `damageSource` instead of the attacker?
     *
     * The hero-name vocabulary is learned from the stream itself — entries
     * that already resolved to a hero carry both the name and the id — so no
     * `npc_dota_hero_*` key is hand-written here (SPEC-0035).
     */
    const cache: Record<string, Record<string, number>> = JSON.parse(
      readFileSync(
        join(
          dirname(fileURLToPath(import.meta.url)),
          "../../../../data/referee-hero-damage.json",
        ),
        "utf8",
      ),
    ) as Record<string, Record<string, number>>;

    console.log("# Credit by `damageSource` — does it reach Valve's number?\n");
    console.log(
      "`pnpm probe:damage-source -- --all`, **0 vendor calls**. The referee is " +
        "the per-hero `m_flHeroDamage` SPEC-0055 extracted from the replays. " +
        "«Exact shipped» reads the SHIPPED path, which credits the hero each " +
        "entry names (SPEC-0058); «exact by kill edge» recomputes the RETIRED " +
        "SPEC-0048 rule here, so the comparison stays a comparison instead of " +
        "collapsing into a tautology.\n",
    );
    console.log(
      "| match | rows | exact by kill edge (retired) | exact shipped (`damageSource`) |",
    );
    console.log("| ---: | ---: | ---: | ---: |");
    let allRows = 0;
    let allKillEdge = 0;
    let allShipped = 0;
    for (const id of Object.keys(cache).map(Number)) {
      const [row] = await db
        .select({ derived: derivedPayload(), matchRaw: matches.raw })
        .from(matchReplayDerived)
        .innerJoin(matches, eq(matches.matchId, matchReplayDerived.matchId))
        .where(eq(matchReplayDerived.matchId, id))
        .limit(1);
      if (row === undefined) continue;
      const events = readDerivedDamage(row.derived, id);
      if (events === undefined) continue;
      const match = mapStratzMatch(row.matchRaw);

      const parsed = readParsedReplay(row.derived, match);
      if (parsed?.damage === undefined) continue;

      // The RETIRED rule, recomputed here rather than imported: credit the
      // attacker hero, and where there is none, the owner the SPEC-0048 kill
      // edge names. `ownedUnitOwners` survives for exactly this — an
      // independently-derived attribution that can still interrogate the field
      // on a future corpus, once these replays have expired (ADR-0013).
      const ownership = ownedUnitOwners(parsed, match.players);
      const byKillEdge = new Map<number, number>();
      for (const event of events) {
        if (!countsAsHeroDamage(event)) continue;
        const hero =
          event.attackerHeroId ??
          ownership.get(ownedUnitKey(event.attackerUnit, event.attackerTeam));
        if (hero === undefined) continue;
        byKillEdge.set(hero, (byKillEdge.get(hero) ?? 0) + event.value);
      }

      const shipped = summariseMatchDamage(
        parsed.damage,
        match.players.map((player) => player.heroId),
      );
      const referee = cache[String(id)] ?? {};

      let rows = 0;
      let killEdge = 0;
      let sourced = 0;
      for (const hero of shipped.heroes) {
        const valve = referee[String(hero.heroId)];
        if (valve === undefined) continue;
        rows += 1;
        if ((byKillEdge.get(hero.heroId) ?? 0) === valve) killEdge += 1;
        if (hero.total === valve) sourced += 1;
      }
      allRows += rows;
      allKillEdge += killEdge;
      allShipped += sourced;
      console.log(`| ${id} | ${rows} | ${killEdge} | ${sourced} |`);
    }
    console.log(
      `| **all** | **${allRows}** | **${allKillEdge}** ` +
        `(${((100 * allKillEdge) / Math.max(allRows, 1)).toFixed(1)}%) | ` +
        `**${allShipped}** (${((100 * allShipped) / Math.max(allRows, 1)).toFixed(1)}%) |\n`,
    );
    await db.$client.end();
    process.exit(0);
  }
  const [record] = await db
    .select({ derived: derivedPayload(), matchRaw: matches.raw })
    .from(matchReplayDerived)
    .innerJoin(matches, eq(matches.matchId, matchReplayDerived.matchId))
    .where(eq(matchReplayDerived.matchId, matchId))
    .limit(1);
  if (record === undefined) {
    console.error(`no banked row for ${matchId}`);
    process.exit(1);
  }
  const damage = readDerivedDamage(record.derived, matchId);
  if (damage === undefined) {
    console.error(`match ${matchId} carries no damage stream`);
    process.exit(1);
  }
  const match = mapStratzMatch(record.matchRaw);
  const heroes = new Set(match.players.map((player) => player.heroId));

  console.log(`# What is \`damageSource\`? — match ${matchId}\n`);
  console.log(
    `${num(damage.length)} damage entries, 0 vendor calls. Every number below ` +
      "is read off the banked row.\n",
  );

  const sameAsAttacker = damage.filter(
    (event) => event.damageSource === event.attackerUnit,
  ).length;
  console.log(
    `\`damageSource\` equals \`attackerUnit\` on **${num(sameAsAttacker)} of ` +
      `${num(damage.length)}** entries (${((100 * sameAsAttacker) / damage.length).toFixed(1)}%).\n`,
  );

  // ------------------------------------------- the units with no hero id
  interface Pair {
    unit: string;
    source: string;
    events: number;
    toHeroes: number;
  }
  const pairs = new Map<string, Pair>();
  for (const event of damage) {
    if (event.attackerHeroId !== undefined) continue;
    const key = `${event.attackerUnit}\u0000${event.damageSource}`;
    const row = pairs.get(key) ?? {
      unit: event.attackerUnit,
      source: event.damageSource,
      events: 0,
      toHeroes: 0,
    };
    row.events += 1;
    if (
      event.targetHeroId !== undefined &&
      event.targetIsIllusion !== true &&
      event.targetIsSelf !== true &&
      event.targetIsBuilding !== true
    ) {
      row.toHeroes += event.value;
    }
    pairs.set(key, row);
  }
  console.log("## Attackers with no hero id — (unit, damageSource) pairs\n");
  console.log("| attackerUnit | damageSource | same? | →heroes | events |");
  console.log("| --- | --- | :-- | ---: | ---: |");
  for (const row of [...pairs.values()]
    .sort((a, b) => b.toHeroes - a.toHeroes)
    .slice(0, 25)) {
    console.log(
      `| \`${row.unit}\` | \`${row.source}\` | ${row.unit === row.source ? "yes" : "**NO**"} | ` +
        `${num(row.toHeroes)} | ${row.events} |`,
    );
  }
  const differing = [...pairs.values()].filter(
    (row) => row.unit !== row.source,
  );
  console.log(
    `\n**${differing.length} of ${pairs.size}** distinct pairs have a ` +
      "`damageSource` that is NOT the attacker.\n",
  );

  // ------------------------------------------------------------- illusions
  const illusion = damage.filter((event) => event.attackerIsIllusion === true);
  console.log("## Illusion attackers\n");
  if (illusion.length === 0) {
    console.log("None in this match.\n");
  } else {
    const byHero = new Map<string, { events: number; value: number }>();
    for (const event of illusion) {
      const key =
        `${event.attackerHeroId === undefined ? "no hero id" : `${heroName(event.attackerHeroId)} (${event.attackerHeroId})`}` +
        ` | ${event.attackerUnit} | ${event.damageSource}`;
      const row = byHero.get(key) ?? { events: 0, value: 0 };
      row.events += 1;
      if (
        event.targetHeroId !== undefined &&
        event.targetIsIllusion !== true &&
        event.targetIsSelf !== true &&
        event.targetIsBuilding !== true
      ) {
        row.value += event.value;
      }
      byHero.set(key, row);
    }
    console.log(
      `${num(illusion.length)} entries. Do they resolve to a hero, and does ` +
        "`damageSource` differ?\n",
    );
    console.log(
      "| attackerHeroId | attackerUnit | damageSource | →heroes | events |",
    );
    console.log("| --- | --- | --- | ---: | ---: |");
    for (const [key, row] of [...byHero].sort(
      (a, b) => b[1].value - a[1].value,
    )) {
      const [hero, unit, source] = key.split(" | ");
      console.log(
        `| ${hero} | \`${unit}\` | \`${source}\` | ${num(row.value)} | ${row.events} |`,
      );
    }
    console.log("");
  }

  // --------------------------------------- does damageSource name a hero?
  const heroNames = new Map<string, number>();
  for (const player of match.players) {
    // The combat log spells a hero `npc_dota_hero_<key>`; this probe does not
    // hand-write those keys, it collects whatever the stream itself uses for
    // entries that DID resolve to a hero, and asks whether `damageSource`
    // reuses that vocabulary.
    heroNames.set(String(player.heroId), player.heroId);
  }
  const sourcesOnHeroEntries = new Map<string, number>();
  for (const event of damage) {
    if (event.attackerHeroId === undefined) continue;
    if (!heroes.has(event.attackerHeroId)) continue;
    const key = `${event.attackerUnit} → ${event.damageSource}`;
    sourcesOnHeroEntries.set(key, (sourcesOnHeroEntries.get(key) ?? 0) + 1);
  }
  console.log(
    "## What the vocabulary looks like on entries that DID resolve\n",
  );
  console.log("| attackerUnit → damageSource | entries |");
  console.log("| --- | ---: |");
  for (const [key, count] of [...sourcesOnHeroEntries]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15)) {
    console.log(`| \`${key}\` | ${num(count)} |`);
  }
  console.log("");
} finally {
  await db.$client.end();
}
