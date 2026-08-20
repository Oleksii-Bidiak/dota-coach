import { parseArgs } from "node:util";

import { sql } from "drizzle-orm";

import {
  composeRoomTeamLayer,
  fightsForChronology,
  type RoomFight,
  type RoomTeamLayer,
} from "@dotacoach/core";
import { mapStratzMatch } from "@dotacoach/dota-client";

import { createDb } from "../db";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * ```
 * pnpm probe:fights -- --sweep    # the SPEC-0077 sensitivity table
 * ```
 *
 * SPEC-0077 — the calibration probe for the fight-clustering constants.
 * 0 vendor calls, structurally: no vendor client is constructed here; it
 * reads the `matches` jsonb cache and runs the same `fightsForChronology`
 * the product ships.
 *
 * PRE-REGISTERED before the first run (the spec's §Verification protocol):
 * gap 15/20/30 s × radius 20/30/40 grid units, and the swing-noise-floor
 * candidates 500/1000/2000 gold. No bar to «pass» — this is presentation —
 * but the chosen pair must sit on a plateau, not a cliff.
 *
 * **Memory-safe by construction**: match ids first, then ONE payload at a
 * time (`probe:attribution` and `duel:benchmarks` both OOMed on the default
 * heap by selecting every raw row at once).
 */

const GAP_CANDIDATES = [15, 20, 30] as const;
const RADIUS_CANDIDATES = [20, 30, 40] as const;
const SWING_FLOOR_CANDIDATES = [500, 1000, 2000] as const;

const args = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: { sweep: { type: "boolean" } },
});

loadEnvFiles();
const env = loadEnv(process.env);
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}
const db = createDb(env.DATABASE_URL);

interface CellStats {
  fights: number;
  deathsGrouped: number;
  swingMeasured: number;
  beyondFloor: number[];
}

const pct = (part: number, whole: number): string =>
  whole === 0 ? "n/a" : `${((100 * part) / whole).toFixed(1)}%`;

function recordFights(cell: CellStats, fights: RoomFight[]): void {
  cell.fights += fights.length;
  for (const fight of fights) {
    cell.deathsGrouped += fight.endIndex - fight.startIndex + 1;
    if (fight.networthSwing !== undefined) {
      cell.swingMeasured += 1;
      SWING_FLOOR_CANDIDATES.forEach((floor, i) => {
        if (Math.abs(fight.networthSwing!) > floor) cell.beyondFloor[i]! += 1;
      });
    }
  }
}

async function sweep(): Promise<void> {
  const idRows = await db.execute<{ id: string }>(
    sql`select match_id::text as id from matches order by match_id`,
  );
  console.log(`sweeping ${idRows.length} cached matches…`);

  const cells = new Map<string, CellStats>();
  for (const gap of GAP_CANDIDATES) {
    for (const radius of RADIUS_CANDIDATES) {
      cells.set(`${gap}/${radius}`, {
        fights: 0,
        deathsGrouped: 0,
        swingMeasured: 0,
        beyondFloor: SWING_FLOOR_CANDIDATES.map(() => 0),
      });
    }
  }

  let scanned = 0;
  let unmappable = 0;
  let matchesWithDeaths = 0;
  let matchesWithLeads = 0;
  let deathsTotal = 0;
  let deathsPositioned = 0;

  for (const { id } of idRows) {
    const rows = await db.execute<{ raw: unknown }>(
      sql`select raw from matches where match_id = ${Number(id)} limit 1`,
    );
    let layer: RoomTeamLayer;
    try {
      layer = composeRoomTeamLayer(mapStratzMatch(rows[0]?.raw));
    } catch {
      unmappable += 1;
      continue;
    }
    scanned += 1;
    if (layer.deaths.length === 0) continue;
    matchesWithDeaths += 1;
    if (layer.radiantNetworthLeads !== undefined) matchesWithLeads += 1;
    deathsTotal += layer.deaths.length;
    deathsPositioned += layer.deaths.filter(
      (death) => death.positionX !== undefined,
    ).length;

    for (const gap of GAP_CANDIDATES) {
      for (const radius of RADIUS_CANDIDATES) {
        recordFights(
          cells.get(`${gap}/${radius}`)!,
          fightsForChronology({
            deaths: layer.deaths,
            lineup: layer.lineup,
            ...(layer.radiantNetworthLeads !== undefined
              ? { radiantNetworthLeads: layer.radiantNetworthLeads }
              : {}),
            options: { gapSeconds: gap, radiusGridUnits: radius },
          }),
        );
      }
    }
  }

  console.log("");
  console.log(`scanned:            ${scanned} (unmappable: ${unmappable})`);
  console.log(`with deaths:        ${matchesWithDeaths}`);
  console.log(
    `with leads:         ${matchesWithLeads} (${pct(matchesWithLeads, matchesWithDeaths)})`,
  );
  console.log(
    `death positions:    ${deathsPositioned}/${deathsTotal} (${pct(deathsPositioned, deathsTotal)})`,
  );
  console.log("");
  console.log(
    "| gap | radius | fights/match | deaths grouped | swing measured | >500 | >1000 | >2000 |",
  );
  console.log("| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |");
  for (const gap of GAP_CANDIDATES) {
    for (const radius of RADIUS_CANDIDATES) {
      const cell = cells.get(`${gap}/${radius}`)!;
      const floors = cell.beyondFloor
        .map((count) => pct(count, cell.fights))
        .join(" | ");
      console.log(
        `| ${gap} | ${radius} | ${(cell.fights / matchesWithDeaths).toFixed(2)} | ` +
          `${pct(cell.deathsGrouped, deathsTotal)} | ` +
          `${pct(cell.swingMeasured, cell.fights)} | ${floors} |`,
      );
    }
  }
}

async function main(): Promise<void> {
  if (args.values.sweep !== true) {
    console.error("usage: pnpm probe:fights -- --sweep");
    process.exit(1);
  }
  await sweep();
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
