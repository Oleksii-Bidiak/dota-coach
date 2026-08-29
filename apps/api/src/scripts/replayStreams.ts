import { parseArgs } from "node:util";

import { eq } from "drizzle-orm";

import { HERO_NAMES } from "@dotacoach/core";

import {
  readDerivedAbilityCasts,
  readDerivedHeals,
  readDerivedPlayerStats,
} from "../corpus/readDerivedPlayback";
import { PARSER_VERSION } from "../corpus/replayParse";
import {
  readStreamManifest,
  type DerivedStreamKey,
  type StreamManifest,
} from "../corpus/streamManifest";
import { createDb } from "../db";
import { matchReplayDerived } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * ```
 * pnpm replay:streams -- --match <matchId>
 * ```
 *
 * Phase 1.4 D-03 / SC4. Prints the three streams Phase 1.3 added and this
 * phase's own door (Plans 03/04/07/08) finally landed on the founder's own
 * matches — `HEAL` (the healing matrix), `ABILITY` (microcontrol, how items
 * were actually USED) and `PLAYERSTATS` (`stunDuration`/`slowDuration` behind
 * Dota Plus ЕФЕКТИ) — per hero, from a single banked row. **0 vendor calls,
 * structurally**: this file opens no vendor client, no downloader and no
 * call budget, so it cannot spend one.
 *
 * **Why this does NOT call `createPostgresReplayStore(db).getDerived(matchId)`,
 * even though that is the wiring this plan's own text describes.** `getDerived`
 * runs `derivedPayload()` (`apps/api/src/db/derivedPayload.ts`), which
 * reconstructs the WHOLE row by `||`-concatenating `raw` with all 24 stream
 * columns. That exact query OOM-killed the Postgres container on 2026-08-29
 * running `pnpm damage:summary` against one of these SAME rows, now that
 * fully-populated rows run 10-11 MB (`.planning/STATE.md` § Blockers,
 * "Broken window 2 reaching a second consumer"). This script needs three
 * columns, not twenty-four, so it selects exactly `heal`, `ability_cast` and
 * `player_stats` (plus `parser_version`/`stream_manifest` for the header) —
 * never `raw`, never the other twenty-one streams. The three exported readers
 * below only ever look at the one key each expects, so handing each a
 * minimal `{ heals: [...] }`-shaped object is not a second parser — it is the
 * same reader, given less to ignore. Documented as a deviation in
 * `01.4-05-SUMMARY.md`.
 *
 * **Absence vs emptiness, per stream.** `stream_manifest` names every stream
 * the WRITING parser version attempted, unconditionally (`buildStreamManifest`
 * takes no payload — see `streamManifest.ts`). So for a column read as `null`:
 * if the manifest does not name the stream, this row's parser never attempted
 * it (fix: `--refresh-stale`); if the manifest DOES name it, the stream was
 * attempted and genuinely came back with nothing, which prints as an EMPTY
 * section with a zero count rather than the missing-row message.
 */

const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: { match: { type: "string" } },
});

const matchId = Number(values.match);
if (!Number.isSafeInteger(matchId) || matchId <= 0) {
  console.error("usage: pnpm replay:streams -- --match <matchId>");
  process.exit(2);
}

loadEnvFiles();
const env = loadEnv(process.env);
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set — the banked rows live there");
  process.exit(2);
}
const db = createDb(env.DATABASE_URL);

// One lean, per-column select — never the full-row `derivedPayload()` join.
// See the module comment above for why.
const rows = await db
  .select({
    parserVersion: matchReplayDerived.parserVersion,
    streamManifest: matchReplayDerived.streamManifest,
    heal: matchReplayDerived.heal,
    abilityCast: matchReplayDerived.abilityCast,
    playerStats: matchReplayDerived.playerStats,
  })
  .from(matchReplayDerived)
  .where(eq(matchReplayDerived.matchId, matchId))
  .limit(1);

const row = rows[0];
if (row === undefined) {
  console.error(`match ${matchId} has no derived replay row`);
  process.exit(1);
}

const manifest = readStreamManifest(row.streamManifest);
const isCurrent = row.parserVersion === PARSER_VERSION;

const pad = (value: number, width: number): string =>
  String(value).padStart(width);

/**
 * `null` in the column becomes the array the manifest says was attempted
 * (possibly empty), or `undefined` when the manifest never names this key —
 * the "row predates the parser" case. A non-null column always wins as-is.
 */
function presentOrUndefined(
  key: DerivedStreamKey,
  column: unknown,
  manifestValue: StreamManifest | undefined,
): unknown {
  if (Array.isArray(column)) return column;
  return manifestValue?.streams.includes(key) ? [] : undefined;
}

function printMissing(streamName: string): void {
  console.log(
    `  this row does not carry the ${streamName} stream — a statement about ` +
      `THIS ROW, not the match. Fix: pnpm replay:acquire -- --match ${matchId} --refresh-stale`,
  );
}

function heroName(heroId: number): string {
  return HERO_NAMES[heroId] ?? `hero ${heroId}`;
}

function sumBy<T>(events: readonly T[], value: (event: T) => number): number {
  return events.reduce((total, event) => total + value(event), 0);
}

function countBy<T>(
  events: readonly T[],
  predicate: (event: T) => boolean,
): number {
  return events.reduce((total, event) => total + (predicate(event) ? 1 : 0), 0);
}

/** Splits events by an optional hero id — heroes on one side, everyone else on the other. */
function groupByHero<T>(
  events: readonly T[],
  heroIdOf: (event: T) => number | undefined,
): { byHero: Map<number, T[]>; remainder: T[] } {
  const byHero = new Map<number, T[]>();
  const remainder: T[] = [];
  for (const event of events) {
    const heroId = heroIdOf(event);
    if (heroId === undefined) {
      remainder.push(event);
      continue;
    }
    const bucket = byHero.get(heroId);
    if (bucket === undefined) byHero.set(heroId, [event]);
    else bucket.push(event);
  }
  return { byHero, remainder };
}

function sortedHeroEntries<T>(byHero: Map<number, T[]>): [number, T[]][] {
  return [...byHero.entries()].sort((a, b) => a[0] - b[0]);
}

/** Top N keys by a summed metric, tie-broken alphabetically for determinism. */
function topByValue<T>(
  events: readonly T[],
  keyOf: (event: T) => string,
  valueOf: (event: T) => number,
  limit: number,
): { key: string; total: number }[] {
  const totals = new Map<string, number>();
  for (const event of events) {
    const key = keyOf(event);
    totals.set(key, (totals.get(key) ?? 0) + valueOf(event));
  }
  return [...totals.entries()]
    .map(([key, total]) => ({ key, total }))
    .sort((a, b) => b.total - a.total || a.key.localeCompare(b.key))
    .slice(0, limit);
}

/** Top N keys by cast COUNT, carrying the max of a secondary metric per key. */
function topByCount<T>(
  events: readonly T[],
  keyOf: (event: T) => string,
  extraOf: (event: T) => number,
  limit: number,
): { key: string; count: number; maxExtra: number }[] {
  const rows = new Map<string, { count: number; maxExtra: number }>();
  for (const event of events) {
    const key = keyOf(event);
    const current = rows.get(key) ?? { count: 0, maxExtra: 0 };
    current.count += 1;
    current.maxExtra = Math.max(current.maxExtra, extraOf(event));
    rows.set(key, current);
  }
  return [...rows.entries()]
    .map(([key, { count, maxExtra }]) => ({ key, count, maxExtra }))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))
    .slice(0, limit);
}

console.log(`match ${matchId}`);
console.log(
  `  row parser_version:      ${row.parserVersion ?? "(none — this row predates the parser_version column)"}`,
);
console.log(
  `  stream_manifest version: ${manifest?.parserVersion ?? "(no manifest — this row predates SPEC-0085)"}`,
);
if (isCurrent) {
  console.log(
    `  CURRENT — this row was written by the parser running today (${PARSER_VERSION}).`,
  );
} else {
  console.log(
    `  STALE — this row was written by a different parser than the one running ` +
      `today (${PARSER_VERSION}). A stream reported below as absent may simply be one ` +
      `this older parser never wrote. Fix: pnpm replay:acquire -- --match ${matchId} --refresh-stale`,
  );
}
console.log();

// ---- HEAL ----
const heals = readDerivedHeals(
  { heals: presentOrUndefined("heals", row.heal, manifest) },
  matchId,
);
console.log("HEAL");
if (heals === undefined) {
  printMissing("HEAL");
} else if (heals.length === 0) {
  console.log("  0 heal events in this row.");
} else {
  const { byHero, remainder } = groupByHero(
    heals,
    (event) => event.targetHeroId,
  );
  console.log(
    `  ${heals.length} heal event(s) total, across ${byHero.size} healed hero(es)`,
  );
  for (const [heroId, events] of sortedHeroEntries(byHero)) {
    const totalValue = sumBy(events, (event) => event.value);
    const lifesteal = countBy(
      events,
      (event) => event.healFromLifesteal === true,
    );
    const regen = countBy(events, (event) => event.healFromRegen === true);
    const top = topByValue(
      events,
      (event) => event.inflictor ?? "(no inflictor)",
      (event) => event.value,
      3,
    );
    console.log(
      `    ${heroName(heroId).padEnd(18)} events=${pad(events.length, 5)}  value=${pad(totalValue, 8)}  ` +
        `lifesteal=${pad(lifesteal, 3)}  regen=${pad(regen, 3)}  top: ` +
        (top.map((t) => `${t.key} ${t.total}`).join(", ") || "(none)"),
    );
  }
  const remainderValue = sumBy(remainder, (event) => event.value);
  console.log(
    `    (non-hero targets: creeps/buildings/illusions/other) events=${remainder.length}  value=${remainderValue}`,
  );
}
console.log();

// ---- ABILITY ----
const abilityCasts = readDerivedAbilityCasts(
  {
    abilityCasts: presentOrUndefined("abilityCasts", row.abilityCast, manifest),
  },
  matchId,
);
console.log("ABILITY");
if (abilityCasts === undefined) {
  printMissing("ABILITY");
} else if (abilityCasts.length === 0) {
  console.log("  0 ability/item casts in this row.");
} else {
  const { byHero, remainder } = groupByHero(
    abilityCasts,
    (event) => event.attackerHeroId,
  );
  console.log(
    `  ${abilityCasts.length} cast(s) total, across ${byHero.size} casting hero(es)`,
  );
  for (const [heroId, events] of sortedHeroEntries(byHero)) {
    const distinctInflictors = new Set(events.map((event) => event.inflictor))
      .size;
    const toggleOn = countBy(
      events,
      (event) => event.isAbilityToggleOn === true,
    );
    const toggleOff = countBy(
      events,
      (event) => event.isAbilityToggleOff === true,
    );
    const charges = countBy(events, (event) => event.usesCharges === true);
    const top = topByCount(
      events,
      (event) => event.inflictor,
      (event) => event.abilityLevel,
      5,
    );
    console.log(
      `    ${heroName(heroId).padEnd(18)} casts=${pad(events.length, 5)}  distinct=${pad(distinctInflictors, 3)}  ` +
        `toggleOn=${pad(toggleOn, 3)}  toggleOff=${pad(toggleOff, 3)}  charges=${pad(charges, 3)}`,
    );
    console.log(
      `        top: ` +
        (top
          .map((t) => `${t.key} x${t.count} (max lvl ${t.maxExtra})`)
          .join(", ") || "(none)"),
    );
  }
  if (remainder.length > 0) {
    console.log(`    (casts by non-hero units) events=${remainder.length}`);
  }
}
console.log();

// ---- PLAYERSTATS ----
const playerStats = readDerivedPlayerStats(
  { playerStats: presentOrUndefined("playerStats", row.playerStats, manifest) },
  matchId,
);
console.log("PLAYERSTATS");
if (playerStats === undefined) {
  printMissing("PLAYERSTATS");
} else if (playerStats.length === 0) {
  console.log("  0 playerstats samples in this row.");
} else {
  const { byHero, remainder } = groupByHero(
    playerStats,
    (event) => event.attackerHeroId,
  );
  console.log(
    `  ${playerStats.length} sample(s) total, across ${byHero.size} hero(es)`,
  );
  for (const [heroId, events] of sortedHeroEntries(byHero)) {
    const sorted = [...events].sort((a, b) => a.timeSeconds - b.timeSeconds);
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    if (first === undefined || last === undefined) continue;
    console.log(
      `    ${heroName(heroId).padEnd(18)} samples=${pad(sorted.length, 5)}  first=${pad(first.timeSeconds, 6)}s  last=${pad(last.timeSeconds, 6)}s  ` +
        `stunDuration=${last.stunDuration}  slowDuration=${last.slowDuration}  lastHits=${last.lastHits}  ` +
        `networth=${last.networth}  obsWardsPlaced=${last.obsWardsPlaced}`,
    );
  }
  if (remainder.length > 0) {
    console.log(`    (samples for non-hero units) events=${remainder.length}`);
  }
  console.log(
    `  note: "value" is carried on this stream but is documented OPAQUE ` +
      `(packages/core/src/domain/replayDerived.ts) — not printed above.`,
  );
}
console.log();

process.exit(0);
