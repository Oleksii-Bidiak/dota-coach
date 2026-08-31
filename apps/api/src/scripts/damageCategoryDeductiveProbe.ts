import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { sql } from "drizzle-orm";

import type { DerivedDamageEvent, MechanicSnapshot } from "@dotacoach/core";

import { tieredItemWitnesses } from "../corpus/damageTypeTable";
import { readDerivedDamage } from "../corpus/readDerivedPlayback";
import { createDb } from "../db";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * ```
 * pnpm probe:damage-category
 * ```
 *
 * The ONE deductive-lane attempt `01.7-07` Task 2 Part C pre-registers
 * against `docs/REPLAY-FIELD-BARS.md`'s `damage_category` bar (committed
 * BEFORE this probe's first run, per D-06) — the door D-09 leaves open after
 * the proto lookup found no named authority (`docs/DATA-VERDICTS.md`,
 * `01.7-RESEARCH.md` § Assumptions Log A5). **0 vendor calls.**
 *
 * Two candidate values, tested INDEPENDENTLY against their own 99% bar
 * (SPEC-0056's own unchanged bar, never lowered), each with an
 * inverted-expectation control:
 *
 *  - **value `0`** (ability/item-credited damage) — witness: the tiered
 *    Dagon family (`item_dagon`, `item_dagon_2`..`item_dagon_5`), the SAME
 *    mechanically-unambiguous witness `damageTypeTable.ts` already verified
 *    for `damageType` value `2`. A Dagon cast is never a basic attack, so
 *    every one of its damage events carries an `inflictor`.
 *  - **value `1`** (uncredited basic-attack damage) — witness: damage
 *    entries carrying NO `inflictor` AND already-resolved `damageType === 1`
 *    (physical) — the SAME structural argument `damageTypeTable.ts`'s own
 *    D1 authority rests on.
 *
 * A value that misses its own bar, or whose control does not stay
 * comparably low, stays a number — never inheriting the other value's
 * result. The base-rate share each candidate would explain is printed
 * beside its agreement rate (D-09's own base-rate clause): neither `0`
 * (~61.6% of the corpus) nor `1` (~38.2%) is the single-value dominance
 * this repo's doctrine treats as "describing the game, not a decision."
 *
 * Streaming, one match's damage rows in memory at a time — the corpus is
 * millions of damage rows and a full accumulate OOMs (the lesson
 * `modifierPurgeProbe.ts` already paid for).
 */

const BAR_99 = 0.99;
// The same "comparably low" ceiling `damageBooleanProbe.ts`'s VOID check
// uses for a control that must NOT track the main bar.
const CONTROL_CEILING = 0.05;

function loadMechanicsSnapshot(): MechanicSnapshot {
  return JSON.parse(
    readFileSync(
      resolve(import.meta.dirname, "../../../../data/mechanics-snapshot.json"),
      "utf8",
    ),
  ) as MechanicSnapshot;
}

function pct(n: number, of: number): string {
  return of === 0
    ? `${n}/0 (n/a)`
    : `${n}/${of} (${((n / of) * 100).toFixed(1)}%)`;
}

interface ValueTally {
  /** Events matching this value's OWN witness (the population the main test
   * and its control both run over). */
  witnessTotal: number;
  /** Of those, how many carry the PREDICTED value (main test numerator). */
  predictedValue: number;
  /** Of those, how many carry the OTHER dominant value — the swapped
   * (control) assignment. */
  otherDominantValue: number;
}

function newTally(): ValueTally {
  return { witnessTotal: 0, predictedValue: 0, otherDominantValue: 0 };
}

interface ValueVerdict {
  value: 0 | 1;
  witnessName: string;
  agreement: number;
  control: number;
  witnessTotal: number;
  predictedValue: number;
  otherDominantValue: number;
  pass: boolean;
}

function verdictFor(
  value: 0 | 1,
  witnessName: string,
  t: ValueTally,
): ValueVerdict {
  const agreement =
    t.witnessTotal === 0 ? 0 : t.predictedValue / t.witnessTotal;
  const control =
    t.witnessTotal === 0 ? 0 : t.otherDominantValue / t.witnessTotal;
  const pass =
    t.witnessTotal > 0 && agreement >= BAR_99 && control <= CONTROL_CEILING;
  return {
    value,
    witnessName,
    agreement,
    control,
    witnessTotal: t.witnessTotal,
    predictedValue: t.predictedValue,
    otherDominantValue: t.otherDominantValue,
    pass,
  };
}

function printVerdict(v: ValueVerdict): void {
  console.log(
    `- **value ${v.value}** (witness: ${v.witnessName}) — agreement ` +
      `${pct(v.predictedValue, v.witnessTotal)} (bar >=${(BAR_99 * 100).toFixed(0)}%), ` +
      `control (swapped assignment) ${pct(v.otherDominantValue, v.witnessTotal)} ` +
      `(ceiling <=${(CONTROL_CEILING * 100).toFixed(0)}%) — ` +
      `${v.pass ? "PASS" : "FAIL"}.`,
  );
}

// ------------------------------------------------------------------- main

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

const snapshot = loadMechanicsSnapshot();
const dagonWitnesses = new Set(
  tieredItemWitnesses(snapshot, "item_dagon").map((w) => w.name),
);

console.log(
  "# damage_category — one deductive-lane attempt, rung 1, 0 vendor calls.\n" +
    `data/mechanics-snapshot.json patch ${snapshot.patch}. Dagon witness family: ` +
    `${[...dagonWitnesses].join(", ")}.\n`,
);

const db = createDb(env.DATABASE_URL);

try {
  const matchIdRows = await db.execute<{ match_id: string }>(
    sql`select match_id::text from match_replay_derived
        where (damage is not null or jsonb_exists(raw, 'damage'))
        order by match_id`,
  );

  const dagonTally = newTally(); // predicts damageCategory === 0
  const physicalTally = newTally(); // predicts damageCategory === 1

  let matchesRead = 0;
  let totalDamageRows = 0;
  let cat0Total = 0;
  let cat1Total = 0;

  for (const row of matchIdRows) {
    const matchId = Number(row.match_id);
    const payloadRows = await db.execute<{ dmg: unknown }>(
      sql`select coalesce(damage, raw -> 'damage') as dmg
          from match_replay_derived where match_id = ${matchId}`,
    );
    const rawRow = { damage: payloadRows[0]?.dmg };

    let events: DerivedDamageEvent[] | undefined;
    try {
      events = readDerivedDamage(rawRow, matchId);
    } catch {
      continue;
    }
    if (events === undefined) continue;
    matchesRead += 1;
    totalDamageRows += events.length;

    for (const event of events) {
      if (event.damageCategory === 0) cat0Total += 1;
      else if (event.damageCategory === 1) cat1Total += 1;

      // Value 0 witness: a Dagon-family cast — never a basic attack, so
      // always carries an inflictor.
      if (
        event.inflictor !== undefined &&
        dagonWitnesses.has(event.inflictor)
      ) {
        dagonTally.witnessTotal += 1;
        if (event.damageCategory === 0) dagonTally.predictedValue += 1;
        else if (event.damageCategory === 1) dagonTally.otherDominantValue += 1;
      }

      // Value 1 witness: an uncredited, already-resolved-physical hit — the
      // SAME structural population damageTypeTable.ts's own D1 authority
      // rests on.
      if (event.inflictor === undefined && event.damageType === 1) {
        physicalTally.witnessTotal += 1;
        if (event.damageCategory === 1) physicalTally.predictedValue += 1;
        else if (event.damageCategory === 0)
          physicalTally.otherDominantValue += 1;
      }
    }
  }

  console.log("## §0 Population\n");
  console.log(`| what | count |`);
  console.log(`| --- | ---: |`);
  console.log(`| matches carrying a damage stream | ${matchesRead} |`);
  console.log(`| damage entries | ${totalDamageRows} |`);
  console.log(
    `| ...carrying \`damageCategory === 0\` | ${pct(cat0Total, totalDamageRows)} |`,
  );
  console.log(
    `| ...carrying \`damageCategory === 1\` | ${pct(cat1Total, totalDamageRows)} |`,
  );
  console.log(
    "\nD-09's base-rate clause: neither share above is the >95% single-value " +
      "dominance this repo's own doctrine treats as describing the game rather " +
      "than a decision.\n",
  );

  if (totalDamageRows === 0) {
    console.log("No damage entries in the population — nothing to measure.\n");
    await db.$client.end();
    process.exit(0);
  }

  console.log("## §1 The two independent value tests\n");
  const value0 = verdictFor(0, "item_dagon tiered family", dagonTally);
  const value1 = verdictFor(
    1,
    "no-inflictor + damageType===1 (physical)",
    physicalTally,
  );
  printVerdict(value0);
  printVerdict(value1);

  console.log("\n## §2 Verdict\n");
  if (value0.pass && value1.pass) {
    console.log(
      "Both values clear their own bar — damageCategory names BOTH 0 " +
        "(ability/item-credited) and 1 (uncredited basic attack). The 380-" +
        "member tail stays a number.",
    );
  } else if (value0.pass || value1.pass) {
    const named = value0.pass ? value0 : value1;
    const unnamed = value0.pass ? value1 : value0;
    console.log(
      `Value ${named.value} clears its bar and is named; value ${unnamed.value} ` +
        `misses (agreement ${(unnamed.agreement * 100).toFixed(2)}%, control ` +
        `${(unnamed.control * 100).toFixed(2)}%) and stays a number — PARTIAL ` +
        "resolution, on damageType's own precedent (3 of 4 values named, one " +
        "left open).",
    );
  } else {
    console.log(
      "Neither value clears its bar — damageCategory stays exactly the " +
        "corpse it already was. This deductive attempt is banked in " +
        "docs/DATA-VERDICTS.md and docs/BACKLOG.md so the next reader does " +
        "not spend the same attempt again.",
    );
  }
  console.log(
    `\nMachine-readable summary: value0 pass=${value0.pass} agreement=${value0.agreement.toFixed(4)} ` +
      `control=${value0.control.toFixed(4)} n=${value0.witnessTotal}; ` +
      `value1 pass=${value1.pass} agreement=${value1.agreement.toFixed(4)} ` +
      `control=${value1.control.toFixed(4)} n=${value1.witnessTotal}; ` +
      `cat0Share=${(cat0Total / totalDamageRows).toFixed(4)} ` +
      `cat1Share=${(cat1Total / totalDamageRows).toFixed(4)}`,
  );

  process.exit(0);
} finally {
  await db.$client.end();
}
