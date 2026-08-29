import { parseArgs } from "node:util";

import { eq, sql } from "drizzle-orm";

import { HERO_NAMES } from "@dotacoach/core";

import { damageTypeName } from "../corpus/damageTypeTable";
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
 * on heroes who held a BKB in THIS match).
 *
 * **`value` renders as an AMOUNT since 01.4-11 (SPEC-0093 Claim A″)** —
 * event counts stay too, amounts never replace them. Claim A″'s
 * DETERMINISTIC fixed-damage witness (`item_dagon`'s own listed,
 * unconditional damage constant, reproduced EXACTLY on independently-known
 * zero-magic-resistance neutral targets, zero exceptions across two tiers)
 * PROVED `value` as post-mitigation damage dealt where three prior
 * statistical referees (SPEC-0092's A1/A2, SPEC-0093's A2′) could not —
 * see `docs/DATA-VERDICTS.md` for the full record. Amounts are labelled
 * **post-mitigation, as landed** everywhere they print, and the hero-to-hero
 * AMOUNTS table sits beside — never in place of — the event-count matrix.
 * `damageType` is named ONLY where its own referee cleared a pre-registered
 * bar — see the section's own printed note and `docs/DATA-VERDICTS.md`.
 *
 * **MATCH TOTALS (SPEC-0093, 01.4-10/01.4-11), added on the founder's third
 * instruction** («треба, щоб і була статистика не тільки по епізодам, а і по
 * матчу вцілому») — per-hero and per-team rollups ADDITIONAL to the
 * hero-to-hero/by-means/by-type views above, never a replacement. Damage
 * types `0` (`pure/reflected`), `1` (`physical`) and, since 01.4-11, `2`
 * (`magical`, SPEC-0093 Claim D, corrected witness — all five Dagon tiers,
 * not just the base name) are rendered by NAME; type `4` stays a bare
 * integer (D3 disqualified, MIXED evidence — nothing here settles it).
 * Amounts (post-mitigation, as landed) render alongside every count, since
 * 01.4-11's Claim A″ proof — counts stay too, for the DoT-skew reason below.
 * The section states the DoT-skew caveat next to its own COUNTS (a fact
 * about counts, unaffected by amounts now also printing), using THIS
 * match's actual inflictor breakdown rather than a generic warning. A
 * sibling caveat about AMOUNTS sits right beside it (01.4-12, SPEC-0093
 * §Correction): a kill CAPS the amount at the target's remaining health, so
 * a summed total under-states what a fixed-damage source would have dealt —
 * "damage dealt", never hero damage output or potential damage.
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
    "  `value` renders as an AMOUNT since 01.4-11 (SPEC-0093 Claim A'', " +
      "docs/DATA-VERDICTS.md) — labelled post-mitigation, as landed, " +
      "alongside every event count below, never replacing it. `damageType` " +
      "is named ONLY where its own referee cleared a pre-registered bar.",
  );
  console.log(
    "  note (01.4-12): on a kill, the amount is CAPPED at the target's " +
      "remaining health — a killing blow can never show more than the " +
      "target had left to lose, so a SUM of amounts under-states what a " +
      "fixed-damage source would have dealt against a healthier target. " +
      'Read a total here as "damage dealt", never as hero damage output ' +
      "or potential damage (SPEC-0093 §Correction, 01.4-12).",
  );
  console.log();

  // The crossing: who dealt to whom, and (read column-wise) who received from
  // whom — one query answers both directions of "перетин даних". Counts AND
  // amounts in one pass — the same GROUP BY, no extra query needed.
  const heroHeroRows = await db.execute<{
    attacker: number;
    target: number;
    n: string;
    amount: string;
  }>(sql`
    select (elem->>'attackerHeroId')::int as attacker, (elem->>'targetHeroId')::int as target,
           count(*) as n, sum((elem->>'value')::numeric) as amount
    from match_replay_derived, jsonb_array_elements(damage) elem
    where match_id = ${matchId} and elem->>'attackerHeroId' is not null and elem->>'targetHeroId' is not null
    group by attacker, target
  `);
  const heroIds = [
    ...new Set(heroHeroRows.flatMap((r) => [r.attacker, r.target])),
  ].sort((a, b) => a - b);
  const countOf = new Map<string, number>();
  const amountOf = new Map<string, number>();
  for (const r of heroHeroRows) {
    countOf.set(`${r.attacker}|${r.target}`, Number(r.n));
    amountOf.set(`${r.attacker}|${r.target}`, Number(r.amount));
  }
  const dealtTotal = new Map<number, number>();
  const receivedTotal = new Map<number, number>();
  const dealtAmountTotal = new Map<number, number>();
  const receivedAmountTotal = new Map<number, number>();
  for (const attacker of heroIds) {
    for (const target of heroIds) {
      const n = countOf.get(`${attacker}|${target}`) ?? 0;
      const amount = amountOf.get(`${attacker}|${target}`) ?? 0;
      dealtTotal.set(attacker, (dealtTotal.get(attacker) ?? 0) + n);
      receivedTotal.set(target, (receivedTotal.get(target) ?? 0) + n);
      dealtAmountTotal.set(
        attacker,
        (dealtAmountTotal.get(attacker) ?? 0) + amount,
      );
      receivedAmountTotal.set(
        target,
        (receivedAmountTotal.get(target) ?? 0) + amount,
      );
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

  console.log(
    `  Hero-to-hero AMOUNTS, post-mitigation as landed (${heroIds.length} heroes; ` +
      "rows = dealt-by, columns = received-by — same population as the count matrix above):",
  );
  console.log(
    "    " +
      "".padEnd(18) +
      heroIds.map((h) => pad(h, 8)).join("") +
      "dealt".padStart(10),
  );
  for (const attacker of heroIds) {
    const cells = heroIds
      .map((target) => pad(amountOf.get(`${attacker}|${target}`) ?? 0, 8))
      .join("");
    console.log(
      `    ${heroName(attacker).padEnd(18)}${cells}${pad(dealtAmountTotal.get(attacker) ?? 0, 10)}`,
    );
  }
  console.log(
    "    " +
      "received:".padEnd(18) +
      heroIds.map((h) => pad(receivedAmountTotal.get(h) ?? 0, 8)).join(""),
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

  // By type — named only where SPEC-0092/0093's probes cleared a pre-registered bar.
  const typeRows = await db.execute<{ dtype: number; n: string }>(sql`
    select (elem->>'damageType')::int as dtype, count(*) as n
    from match_replay_derived, jsonb_array_elements(damage) elem
    where match_id = ${matchId} and elem->>'attackerHeroId' is not null and elem->>'targetHeroId' is not null
    group by dtype order by n desc
  `);
  console.log("  By type (hero-on-hero events only):");
  for (const r of typeRows) {
    const name = damageTypeName(r.dtype);
    const label =
      name === undefined
        ? "unnamed — see docs/DATA-VERDICTS.md / apps/api/src/corpus/damageTypeTable.ts"
        : `NAMED ${name} — apps/api/src/corpus/damageTypeTable.ts`;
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

// ---- MATCH TOTALS (SPEC-0093, 01.4-10/01.4-11) ----
console.log("MATCH TOTALS");
if (damagePresenceRows[0]?.present !== true) {
  console.log(
    "  no damage stream in this row — MATCH TOTALS needs the same data DAMAGE above needs.",
  );
} else {
  console.log(
    "  Per the founder's own instruction («не тільки по епізодам, а і по матчу " +
      "вцілому») — the whole game as ONE summary, ADDITIONAL to the per-event " +
      "views above, never a replacement. Event counts AND damage amounts " +
      "(post-mitigation, as landed — proven via SPEC-0093 Claim A'', 01.4-11) " +
      "print together below; amounts never replace counts.\n",
  );

  // Dealt: every event this hero's attacks produced, ANY target (hero, creep,
  // building, illusion) — broader than the hero-on-hero-only views above.
  // Counts AND amounts in one pass.
  const dealtRows = await db.execute<{
    hero_id: number;
    team: number;
    dtype: number;
    n: string;
    amount: string;
  }>(sql`
    select (elem->>'attackerHeroId')::int as hero_id, (elem->>'attackerTeam')::int as team,
           (elem->>'damageType')::int as dtype, count(*) as n, sum((elem->>'value')::numeric) as amount
    from match_replay_derived, jsonb_array_elements(damage) elem
    where match_id = ${matchId} and elem->>'attackerHeroId' is not null
    group by hero_id, team, dtype
  `);
  // Received: every event landing on this hero, ANY source.
  const receivedRows = await db.execute<{
    hero_id: number;
    team: number;
    dtype: number;
    n: string;
    amount: string;
  }>(sql`
    select (elem->>'targetHeroId')::int as hero_id, (elem->>'targetTeam')::int as team,
           (elem->>'damageType')::int as dtype, count(*) as n, sum((elem->>'value')::numeric) as amount
    from match_replay_derived, jsonb_array_elements(damage) elem
    where match_id = ${matchId} and elem->>'targetHeroId' is not null
    group by hero_id, team, dtype
  `);

  const dealtByHero = new Map<number, number>();
  const dealtByTeam = new Map<number, number>();
  const dealtByType = new Map<number, number>();
  const dealtAmountByHero = new Map<number, number>();
  const dealtAmountByTeam = new Map<number, number>();
  const dealtAmountByType = new Map<number, number>();
  const heroTeam = new Map<number, number>();
  for (const r of dealtRows) {
    const n = Number(r.n);
    const amount = Number(r.amount);
    dealtByHero.set(r.hero_id, (dealtByHero.get(r.hero_id) ?? 0) + n);
    dealtByTeam.set(r.team, (dealtByTeam.get(r.team) ?? 0) + n);
    dealtByType.set(r.dtype, (dealtByType.get(r.dtype) ?? 0) + n);
    dealtAmountByHero.set(
      r.hero_id,
      (dealtAmountByHero.get(r.hero_id) ?? 0) + amount,
    );
    dealtAmountByTeam.set(
      r.team,
      (dealtAmountByTeam.get(r.team) ?? 0) + amount,
    );
    dealtAmountByType.set(
      r.dtype,
      (dealtAmountByType.get(r.dtype) ?? 0) + amount,
    );
    heroTeam.set(r.hero_id, r.team);
  }
  const receivedByHero = new Map<number, number>();
  const receivedByTeam = new Map<number, number>();
  const receivedByType = new Map<number, number>();
  const receivedAmountByHero = new Map<number, number>();
  const receivedAmountByTeam = new Map<number, number>();
  const receivedAmountByType = new Map<number, number>();
  for (const r of receivedRows) {
    const n = Number(r.n);
    const amount = Number(r.amount);
    receivedByHero.set(r.hero_id, (receivedByHero.get(r.hero_id) ?? 0) + n);
    receivedByTeam.set(r.team, (receivedByTeam.get(r.team) ?? 0) + n);
    receivedByType.set(r.dtype, (receivedByType.get(r.dtype) ?? 0) + n);
    receivedAmountByHero.set(
      r.hero_id,
      (receivedAmountByHero.get(r.hero_id) ?? 0) + amount,
    );
    receivedAmountByTeam.set(
      r.team,
      (receivedAmountByTeam.get(r.team) ?? 0) + amount,
    );
    receivedAmountByType.set(
      r.dtype,
      (receivedAmountByType.get(r.dtype) ?? 0) + amount,
    );
    heroTeam.set(r.hero_id, r.team);
  }

  console.log(
    "  Per hero (ANY target/source, not restricted to hero-on-hero) — " +
      "events, then amount dealt/received post-mitigation as landed:",
  );
  for (const heroId of [...heroTeam.keys()].sort((a, b) => a - b)) {
    console.log(
      `    ${heroName(heroId).padEnd(18)} dealt=${pad(dealtByHero.get(heroId) ?? 0, 7)} (${num(dealtAmountByHero.get(heroId) ?? 0)})  ` +
        `received=${pad(receivedByHero.get(heroId) ?? 0, 7)} (${num(receivedAmountByHero.get(heroId) ?? 0)})`,
    );
  }
  console.log();

  console.log(
    "  Per team (sum of that team's five heroes) — events, then amount:",
  );
  for (const team of [...new Set(heroTeam.values())].sort((a, b) => a - b)) {
    console.log(
      `    team ${team}: dealt=${num(dealtByTeam.get(team) ?? 0)} (${num(dealtAmountByTeam.get(team) ?? 0)})  ` +
        `received=${num(receivedByTeam.get(team) ?? 0)} (${num(receivedAmountByTeam.get(team) ?? 0)})`,
    );
  }
  console.log();

  console.log(
    "  By type, whole match (ANY target/source — broader than the hero-on-hero table above) " +
      "— events, then amount:",
  );
  const allTypes = [
    ...new Set([...dealtByType.keys(), ...receivedByType.keys()]),
  ].sort((a, b) => a - b);
  for (const dtype of allTypes) {
    const name = damageTypeName(dtype);
    const label = name === undefined ? "unnamed" : `NAMED ${name}`;
    console.log(
      `    type ${dtype} (${label}): dealt=${num(dealtByType.get(dtype) ?? 0)} (${num(dealtAmountByType.get(dtype) ?? 0)})  ` +
        `received=${num(receivedByType.get(dtype) ?? 0)} (${num(receivedAmountByType.get(dtype) ?? 0)})`,
    );
  }
  console.log();

  // DoT-skew caveat, grounded in THIS match's own top single-inflictor count
  // (a fresh, match-scoped query — the "By what means" tally above is scoped
  // to hero-on-hero targets only and lives inside that section's own block).
  const topInflictorRows = await db.execute<{
    attacker: number;
    inflictor: string | null;
    n: string;
  }>(sql`
    select (elem->>'attackerHeroId')::int as attacker, elem->>'inflictor' as inflictor, count(*) as n
    from match_replay_derived, jsonb_array_elements(damage) elem
    where match_id = ${matchId} and elem->>'attackerHeroId' is not null and elem->>'inflictor' is not null
    group by attacker, inflictor
    order by n desc
    limit 1
  `);
  const topInflictorOverall = topInflictorRows[0];
  console.log(
    "  Event counts are NOT a proxy for impact. A channelled/DoT ability " +
      "(pudge_rot, immolation, flame_guard, …) ticks many times per cast, " +
      "inflating its caster's count without meaning that many discrete hits " +
      "landed" +
      (topInflictorOverall === undefined
        ? "."
        : ` — in THIS match, the single largest inflictor is ${topInflictorOverall.inflictor} ` +
          `(${heroName(topInflictorOverall.attacker)}) at ${num(Number(topInflictorOverall.n))} events, ` +
          "which may be one such multi-tick source rather than that many separate hits.") +
      " This warning is about COUNTS specifically and stays true even now that " +
      "amounts also print above: a high tick count still does not mean that " +
      "many separate hits landed, though the AMOUNT beside it does sum every " +
      "tick's own post-mitigation damage correctly regardless of how many " +
      "ticks produced it.",
  );
  console.log(
    "  A sibling misreading, about AMOUNTS this time (01.4-12): on a kill, the " +
      "amount is CAPPED at the target's remaining health, so a SUM of amounts " +
      "under-states what a fixed-damage source would have dealt against a " +
      "healthier target — read a total as damage dealt, never as hero damage " +
      "output or potential damage (SPEC-0093 §Correction, 01.4-12).",
  );
}
console.log();

process.exit(0);
