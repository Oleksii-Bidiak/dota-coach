import { parseArgs } from "node:util";

import { eq, sql } from "drizzle-orm";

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
 * **DAMAGE (SPEC-0092, 01.4-09), added on the founder's SC4 answer** — the
 * hero-to-hero matrix, by-what-means breakdown, by-type counts and
 * resistance (both paths) he asked for. It is deliberately NOT built the
 * same way as HEAL/ABILITY/PLAYERSTATS above: `damage` (46,866 events on
 * the founder's own match) and `modifiers` (393,258) are an order of
 * magnitude bigger than any of the three small streams, so this section
 * never pulls either array into Node — every number below is a targeted
 * `jsonb_array_elements` + `GROUP BY`/window-function SQL aggregate,
 * scoped to `match_id = ${matchId}` alone, with one narrow per-event
 * exception (the resistance computation, restricted server-side to events
 * on heroes who held a BKB in THIS match). **`value` is never rendered as a
 * damage amount and `damageType` is never named beyond what SPEC-0092's
 * probe earned** — see the section's own printed note and
 * `docs/DATA-VERDICTS.md` for why.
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

/** Thousands-separated, for the DAMAGE section's larger corpus-scale counts. */
const num = (value: number): string => value.toLocaleString("en-US");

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

// ---- DAMAGE (SPEC-0092, 01.4-09) ----
console.log("DAMAGE");
const damagePresenceRows = await db.execute<{ present: boolean }>(sql`
  select damage is not null as present
  from match_replay_derived where match_id = ${matchId} limit 1
`);
if (damagePresenceRows[0]?.present !== true) {
  if (manifest?.streams.includes("damage")) {
    console.log("  0 damage events in this row.");
  } else {
    printMissing("DAMAGE");
  }
} else {
  console.log(
    "  SPEC-0092 verdicts (docs/DATA-VERDICTS.md) govern every number below: " +
      "`value` failed BOTH verification referees and is NEVER rendered as a " +
      "damage amount — everything here is an EVENT COUNT. `damageType` is " +
      "named ONLY where its own referee cleared a pre-registered bar.",
  );
  console.log();

  // The crossing: who dealt to whom, and (read column-wise) who received from
  // whom — one query answers both directions of "перетин даних".
  const heroHeroRows = await db.execute<{
    attacker: number;
    target: number;
    n: string;
  }>(sql`
    select (elem->>'attackerHeroId')::int as attacker, (elem->>'targetHeroId')::int as target, count(*) as n
    from match_replay_derived, jsonb_array_elements(damage) elem
    where match_id = ${matchId} and elem->>'attackerHeroId' is not null and elem->>'targetHeroId' is not null
    group by attacker, target
  `);
  const heroIds = [
    ...new Set(heroHeroRows.flatMap((r) => [r.attacker, r.target])),
  ].sort((a, b) => a - b);
  const countOf = new Map<string, number>();
  for (const r of heroHeroRows)
    countOf.set(`${r.attacker}|${r.target}`, Number(r.n));
  const dealtTotal = new Map<number, number>();
  const receivedTotal = new Map<number, number>();
  for (const attacker of heroIds) {
    for (const target of heroIds) {
      const n = countOf.get(`${attacker}|${target}`) ?? 0;
      dealtTotal.set(attacker, (dealtTotal.get(attacker) ?? 0) + n);
      receivedTotal.set(target, (receivedTotal.get(target) ?? 0) + n);
    }
  }
  console.log(
    `  Hero-to-hero event counts (${heroIds.length} heroes; rows = dealt-by, columns = received-by):`,
  );
  console.log(
    "    " +
      "".padEnd(18) +
      heroIds.map((h) => pad(h, 6)).join("") +
      "dealt".padStart(8),
  );
  for (const attacker of heroIds) {
    const cells = heroIds
      .map((target) => pad(countOf.get(`${attacker}|${target}`) ?? 0, 6))
      .join("");
    console.log(
      `    ${heroName(attacker).padEnd(18)}${cells}${pad(dealtTotal.get(attacker) ?? 0, 8)}`,
    );
  }
  console.log(
    "    " +
      "received:".padEnd(18) +
      heroIds.map((h) => pad(receivedTotal.get(h) ?? 0, 6)).join(""),
  );
  console.log();

  // By what means — top inflictors per hero, auto-attack (no inflictor)
  // distinguished from a named ability/item, across ALL of that hero's
  // damage output (not restricted to hero targets).
  const inflictorRows = await db.execute<{
    attacker: number;
    inflictor: string | null;
    n: string;
  }>(sql`
    select (elem->>'attackerHeroId')::int as attacker, elem->>'inflictor' as inflictor, count(*) as n
    from match_replay_derived, jsonb_array_elements(damage) elem
    where match_id = ${matchId} and elem->>'attackerHeroId' is not null
    group by attacker, inflictor
    order by attacker, n desc
  `);
  const byAttacker = new Map<number, { inflictor: string; n: number }[]>();
  for (const r of inflictorRows) {
    const list = byAttacker.get(r.attacker) ?? [];
    list.push({ inflictor: r.inflictor ?? "(auto-attack)", n: Number(r.n) });
    byAttacker.set(r.attacker, list);
  }
  console.log("  By what means (top-5 inflictors per hero, all targets):");
  for (const attacker of [...byAttacker.keys()].sort((a, b) => a - b)) {
    const top = (byAttacker.get(attacker) ?? []).slice(0, 5);
    console.log(
      `    ${heroName(attacker).padEnd(18)} ` +
        top.map((t) => `${t.inflictor} x${t.n}`).join(", "),
    );
  }
  console.log();

  // By type — named only where SPEC-0092's probe cleared a pre-registered bar.
  const typeRows = await db.execute<{ dtype: number; n: string }>(sql`
    select (elem->>'damageType')::int as dtype, count(*) as n
    from match_replay_derived, jsonb_array_elements(damage) elem
    where match_id = ${matchId} and elem->>'attackerHeroId' is not null and elem->>'targetHeroId' is not null
    group by dtype order by n desc
  `);
  console.log("  By type (hero-on-hero events only):");
  for (const r of typeRows) {
    const label =
      r.dtype === 0
        ? "NAMED pure/reflected — SPEC-0092 B3c vanish leg, PASS"
        : "unnamed — see docs/DATA-VERDICTS.md (SPEC-0092 killed its naming leg)";
    console.log(`    type ${r.dtype}: ${num(Number(r.n))} events — ${label}`);
  }
  console.log();

  // Resistance, both paths — WHY (a BKB window active on the target) and HOW
  // MUCH (the gap between claimed value and the observed HP drop). Windows
  // are built the same way SPEC-0056/0092 already proved: add→remove pairs
  // on `modifierAbility = 'item_black_king_bar'`, scoped to this match only.
  const bkbModRows = await db.execute<{
    bearer_hero_id: number | null;
    event: string;
    t: string;
    elapsed: string | null;
  }>(sql`
    select (elem->>'bearerHeroId')::int as bearer_hero_id, elem->>'event' as event,
           elem->>'timeSeconds' as t, elem->>'modifierElapsedDuration' as elapsed
    from match_replay_derived, jsonb_array_elements(modifiers) elem
    where match_id = ${matchId} and elem->>'modifierAbility' = 'item_black_king_bar'
    order by t
  `);
  const windows: { heroId: number; start: number; end: number }[] = [];
  const pendingBkb = new Map<number, { start: number }[]>();
  for (const row of bkbModRows) {
    if (row.bearer_hero_id === null) continue;
    const t = Number(row.t);
    if (row.event === "add") {
      const queue = pendingBkb.get(row.bearer_hero_id) ?? [];
      queue.push({ start: t });
      pendingBkb.set(row.bearer_hero_id, queue);
    } else if (row.event === "remove") {
      const open = pendingBkb.get(row.bearer_hero_id)?.shift();
      if (open === undefined) continue;
      const elapsed = row.elapsed === null ? undefined : Number(row.elapsed);
      windows.push({
        heroId: row.bearer_hero_id,
        start: open.start,
        end: elapsed === undefined ? t : open.start + elapsed,
      });
    }
  }
  console.log(
    `  Resistance, path 1 (WHY — modifier active): ${windows.length} BKB window(s) this match` +
      (windows.length === 0
        ? " — no bearer to test."
        : ` across ${new Set(windows.map((w) => w.heroId)).size} hero(es).`),
  );
  if (windows.length > 0) {
    const windowsByHero = new Map<number, typeof windows>();
    for (const w of windows) {
      const list = windowsByHero.get(w.heroId) ?? [];
      list.push(w);
      windowsByHero.set(w.heroId, list);
    }
    const bearerHeroIdList = sql.join(
      [...windowsByHero.keys()].map((id) => sql`${id}`),
      sql`, `,
    );
    type GapRow = {
      target_hero_id: number;
      ord: string;
      t: string;
      health: string;
      value: string;
      target_unit: string;
    };
    const gapRows = await db.execute<GapRow>(sql`
      select (elem->>'targetHeroId')::int as target_hero_id, ord::text as ord,
             elem->>'timeSeconds' as t, elem->>'health' as health,
             elem->>'value' as value, elem->>'targetUnit' as target_unit
      from match_replay_derived, jsonb_array_elements(damage) with ordinality as t(elem, ord)
      where match_id = ${matchId} and elem->>'targetHeroId' is not null
        and (elem->>'targetHeroId')::int in (${bearerHeroIdList})
      order by target_unit, ord
    `);
    const byUnit = new Map<string, GapRow[]>();
    for (const row of gapRows) {
      const list = byUnit.get(row.target_unit) ?? [];
      list.push(row);
      byUnit.set(row.target_unit, list);
    }
    const gap = new Map<
      number,
      {
        insideN: number;
        insideGap: number;
        outsideN: number;
        outsideGap: number;
      }
    >();
    for (const list of byUnit.values()) {
      for (let i = 1; i < list.length; i++) {
        const prev = list[i - 1];
        const cur = list[i];
        if (prev === undefined || cur === undefined) continue;
        const hpDelta = Number(prev.health) - Number(cur.health);
        const value = Number(cur.value);
        const gapPresent = value > hpDelta * 1.15;
        const t = Number(cur.t);
        const inWindow = (windowsByHero.get(cur.target_hero_id) ?? []).some(
          (w) => t >= w.start && t <= w.end,
        );
        const cell = gap.get(cur.target_hero_id) ?? {
          insideN: 0,
          insideGap: 0,
          outsideN: 0,
          outsideGap: 0,
        };
        if (inWindow) {
          cell.insideN++;
          if (gapPresent) cell.insideGap++;
        } else {
          cell.outsideN++;
          if (gapPresent) cell.outsideGap++;
        }
        gap.set(cur.target_hero_id, cell);
      }
    }
    console.log(
      "  Resistance, path 2 (HOW MUCH — value exceeds the observed HP drop), by bearer:",
    );
    for (const [heroId, cell] of [...gap.entries()].sort(
      (a, b) => a[0] - b[0],
    )) {
      const insideRate =
        cell.insideN === 0 ? 0 : (100 * cell.insideGap) / cell.insideN;
      const outsideRate =
        cell.outsideN === 0 ? 0 : (100 * cell.outsideGap) / cell.outsideN;
      console.log(
        `    ${heroName(heroId).padEnd(18)} inside-BKB gap-rate=${insideRate.toFixed(1)}% (n=${cell.insideN})  ` +
          `outside gap-rate=${outsideRate.toFixed(1)}% (n=${cell.outsideN})`,
      );
    }
    console.log(
      "  Per SPEC-0092 (Claim C, KILL, wrong direction on this corpus): the two " +
        "paths do NOT corroborate each other here — shown as the raw disagreement " +
        'above, never asserted as "mitigation happened".',
    );
  }
}
console.log();

process.exit(0);
