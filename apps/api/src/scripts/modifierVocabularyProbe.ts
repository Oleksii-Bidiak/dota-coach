import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { sql } from "drizzle-orm";

import type {
  DerivedModifierEvent,
  MechanicFacts,
  MechanicSnapshot,
} from "@dotacoach/core";

import { readDerivedModifiers } from "../corpus/readDerivedPlayback";
import { createDb } from "../db";
import { matchReplayDerived } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * ```
 * pnpm probe:modifier-vocabulary
 * ```
 *
 * The tracer probe for Phase 1.7 (01.7-01) — the FIRST rung-1 referee run
 * against `docs/REPLAY-FIELD-BARS.md`'s pre-registered two-sided bar for the
 * `modifierEvent.stateBooleans` family: `armor_debuff_modifier`,
 * `aura_modifier`, `hidden_modifier`, `invisibility_modifier`,
 * `motion_controller_modifier`, `no_physical_damage_modifier`,
 * `root_modifier`, `silence_modifier`. **0 vendor calls** — reads banked
 * `modifierEvent` rows and `data/mechanics-snapshot.json`, nothing else.
 *
 * **The method (D-05 rung 1).** For each state, build a CLOSED witness list
 * of ability/item internal names from the datafeed's own `specialValues`
 * keys or `desc` tooltip text — never from memory, never from a hand-typed
 * guess. A `modifierEvent` ADD row is "on" a witness list when its `modifier`
 * string contains a witness name (Dota's own convention: a modifier class is
 * named `modifier_<ability_or_item_name>[_<suffix>]`). The boolean then
 * either agrees with the witness list or it does not, on real banked rows.
 *
 * **What is deliberately NOT used.** `behavior`, `immunity` and
 * `dispellable` are raw `DOTA_ABILITY_BEHAVIOR`/immunity/dispel bitfields
 * that `packages/core/src/mechanics/types.ts` explicitly declines to decode
 * ("a wrong decode would put an invented mechanic into user-facing
 * content") — the ONE exception this repo has ever verified is the
 * `behavior` bit2∨bit3 "activatable" decode (SPEC-0066), which has no
 * bearing on any of these eight states. Building a witness list from an
 * undecoded bit would be exactly the kind of guess D-05/D-06 exist to
 * forbid, so every witness list here is built from NAMED datafeed fields
 * only (`specialValues` keys, `desc` text).
 *
 * **`hidden_modifier` has no witness list.** Nothing in the datafeed names
 * which abilities are "hidden from the in-game UI" — that is a client
 * rendering fact, not a game mechanic `data/mechanics-snapshot.json` could
 * ever state. Per `docs/REPLAY-FIELD-BARS.md`'s own rule, a state whose
 * witness list cannot be built from the datafeed goes straight to
 * `undecidable` — no query is even run for it.
 */

interface WitnessResult {
  /** ability/item internal names, e.g. `bane_fiends_grip`. */
  names: ReadonlySet<string>;
  /** name -> why it was included, for the printed table. */
  reasonByName: ReadonlyMap<string, string>;
}

function bySpecialValueSubstring(
  all: readonly MechanicFacts[],
  substring: string,
): WitnessResult {
  const reasonByName = new Map<string, string>();
  for (const facts of all) {
    const matchedKeys = Object.keys(facts.specialValues).filter((key) =>
      key.toLowerCase().includes(substring),
    );
    if (matchedKeys.length > 0) {
      reasonByName.set(facts.name, `specialValues: ${matchedKeys.join(", ")}`);
    }
  }
  return { names: new Set(reasonByName.keys()), reasonByName };
}

function byDescPattern(
  all: readonly MechanicFacts[],
  pattern: RegExp,
  label: string,
): WitnessResult {
  const reasonByName = new Map<string, string>();
  for (const facts of all) {
    if (pattern.test(facts.desc))
      reasonByName.set(facts.name, `desc matches ${label}`);
  }
  return { names: new Set(reasonByName.keys()), reasonByName };
}

const UNBUILDABLE: WitnessResult = {
  names: new Set(),
  reasonByName: new Map(),
};

type StateKey =
  | "root"
  | "silence"
  | "invisibility"
  | "aura"
  | "armorDebuff"
  | "noPhysicalDamage"
  | "motionController"
  | "hidden";

/** Print order and pairing — every state names its counterpart for the
 * two-sided bar (D-05/D-06), except `hidden`, which has no witness list. */
const STATE_ORDER: StateKey[] = [
  "root",
  "silence",
  "invisibility",
  "aura",
  "armorDebuff",
  "noPhysicalDamage",
  "motionController",
  "hidden",
];

const BOOLEAN_KEY: Record<StateKey, keyof DerivedModifierEvent> = {
  root: "rootModifier",
  silence: "silenceModifier",
  invisibility: "invisibilityModifier",
  aura: "auraModifier",
  armorDebuff: "armorDebuffModifier",
  noPhysicalDamage: "noPhysicalDamageModifier",
  motionController: "motionControllerModifier",
  hidden: "hiddenModifier",
};

const FIELD_NAME: Record<StateKey, string> = {
  root: "root_modifier",
  silence: "silence_modifier",
  invisibility: "invisibility_modifier",
  aura: "aura_modifier",
  armorDebuff: "armor_debuff_modifier",
  noPhysicalDamage: "no_physical_damage_modifier",
  motionController: "motion_controller_modifier",
  hidden: "hidden_modifier",
};

/** The mutually exclusive counterpart every state's two-sided bar is tested
 * against — `undefined` when the state has no witness list of its own. */
const COUNTER: Record<StateKey, StateKey | undefined> = {
  root: "silence",
  silence: "root",
  invisibility: "aura",
  aura: "invisibility",
  armorDebuff: "noPhysicalDamage",
  noPhysicalDamage: "armorDebuff",
  motionController: "silence",
  hidden: undefined,
};

function buildWitnesses(
  all: readonly MechanicFacts[],
): Record<StateKey, WitnessResult> {
  return {
    root: bySpecialValueSubstring(all, "root"),
    silence: bySpecialValueSubstring(all, "silence"),
    invisibility: bySpecialValueSubstring(all, "invis"),
    aura: bySpecialValueSubstring(all, "aura"),
    armorDebuff: byDescPattern(
      all,
      /reduc\w* (their |target'?s? |enem\w* )?armor/i,
      "armor-reduction text",
    ),
    noPhysicalDamage: byDescPattern(all, /disarm/i, "disarm text"),
    motionController: byDescPattern(
      all,
      /\bhex\b|cyclone|\btoss\b|\bleash/i,
      "hex/cyclone/toss/leash text",
    ),
    // `hidden` deliberately has no witness list — see the module doc comment.
    hidden: UNBUILDABLE,
  };
}

/** Does this ADD event's `modifier` string sit on the witness list — Dota's
 * own `modifier_<ability_or_item_name>` naming convention, checked as a
 * substring so a suffixed modifier (`modifier_x_aura`) still matches `x`. */
function onWitnessList(modifier: string, witnesses: WitnessResult): boolean {
  for (const name of witnesses.names) {
    if (modifier.includes(name)) return true;
  }
  return false;
}

const BAR_THRESHOLD = 0.95;

interface Tally {
  rows: number;
  trueCounts: Record<StateKey, number>;
}

function emptyTally(): Tally {
  return {
    rows: 0,
    trueCounts: {
      root: 0,
      silence: 0,
      invisibility: 0,
      aura: 0,
      armorDebuff: 0,
      noPhysicalDamage: 0,
      motionController: 0,
      hidden: 0,
    },
  };
}

function pct(n: number, of: number): string {
  return of === 0
    ? `${n}/0 (n/a)`
    : `${n}/${of} (${((n / of) * 100).toFixed(1)}%)`;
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

const witnesses = buildWitnesses(allFacts);

console.log("# modifierEvent.stateBooleans — rung 1, 0 vendor calls\n");
console.log(
  `data/mechanics-snapshot.json — patch **${snapshot.patch}**, taken ${snapshot.takenAt} ` +
    `(${allFacts.length} abilities+items).\n`,
);

console.log("## Witness lists\n");
for (const state of STATE_ORDER) {
  const w = witnesses[state];
  console.log(
    `- **${FIELD_NAME[state]}**: ${w.names.size} witness${w.names.size === 1 ? "" : "es"}` +
      (w.names.size === 0
        ? " — NO WITNESS LIST BUILDABLE FROM THE DATAFEED"
        : ""),
  );
  if (w.names.size > 0) {
    console.log(`  ${[...w.names].sort().join(", ")}`);
  }
}
console.log("");

const db = createDb(env.DATABASE_URL);

interface Verdict {
  state: StateKey;
  rowsOwn: number;
  trueOwn: number;
  rowsCounter: number;
  falseCounter: number;
  pass: boolean;
  undecidableReason?: string;
}

try {
  // Per-state cross-tabulation: for every state's own witness rows, how
  // often is EVERY boolean true (not just its own) — the off-diagonal cells
  // feed both the two-sided bar and the discriminating swapped-witness
  // control below, from the SAME pass over the data.
  const byWitness: Record<StateKey, Tally> = {
    root: emptyTally(),
    silence: emptyTally(),
    invisibility: emptyTally(),
    aura: emptyTally(),
    armorDebuff: emptyTally(),
    noPhysicalDamage: emptyTally(),
    motionController: emptyTally(),
    hidden: emptyTally(),
  };

  const matchIdRows = await db.execute<{ match_id: string }>(
    sql`select match_id::text from match_replay_derived
        where (modifiers is not null or jsonb_exists(raw, 'modifiers'))
        order by match_id`,
  );

  let matchesRead = 0;
  let totalAddEvents = 0;

  // Sequential, one match at a time — never a bulk select of every row's
  // modifiers array at once, which is exactly the shape that OOM'd an
  // earlier probe over this same table's `raw` column.
  for (const row of matchIdRows) {
    const matchId = Number(row.match_id);
    const payloadRows = await db.execute<{ mods: unknown }>(
      sql`select coalesce(modifiers, raw -> 'modifiers') as mods
          from match_replay_derived where match_id = ${matchId}`,
    );
    const raw = { modifiers: payloadRows[0]?.mods };
    let events: DerivedModifierEvent[] | undefined;
    try {
      events = readDerivedModifiers(raw, matchId);
    } catch {
      continue; // a shape error on one row degrades the run by one match, never aborts
    }
    if (events === undefined) continue;
    matchesRead += 1;

    for (const event of events) {
      if (event.event !== "add") continue;
      totalAddEvents += 1;
      for (const state of STATE_ORDER) {
        if (state === "hidden") continue; // no witness list — never queried
        if (!onWitnessList(event.modifier, witnesses[state])) continue;
        const tally = byWitness[state];
        tally.rows += 1;
        for (const inner of STATE_ORDER) {
          if (event[BOOLEAN_KEY[inner]] === true) tally.trueCounts[inner] += 1;
        }
      }
    }
  }

  console.log(
    `${matchesRead} matches read, ${totalAddEvents} ADD events examined ` +
      "(0 vendor calls).\n",
  );

  console.log(
    "## Per-boolean bar (95% true on own witnesses, 95% false on counter's)\n",
  );
  const verdicts: Verdict[] = [];
  for (const state of STATE_ORDER) {
    if (state === "hidden") {
      console.log(
        `- **${FIELD_NAME[state]}** vs (no counter — no witness list): ` +
          `TRUE on own ${pct(0, 0)}, FALSE on counter ${pct(0, 0)} ` +
          "— UNDECIDABLE (no witness list could be built from " +
          "data/mechanics-snapshot.json for this state)",
      );
      verdicts.push({
        state,
        rowsOwn: 0,
        trueOwn: 0,
        rowsCounter: 0,
        falseCounter: 0,
        pass: false,
        undecidableReason: "no witness list buildable from the datafeed",
      });
      continue;
    }
    const counter = COUNTER[state];
    if (counter === undefined)
      throw new Error(`unreachable: ${state} has no counter`);
    const own = byWitness[state];
    const counterTally = byWitness[counter];
    const rowsOwn = own.rows;
    const trueOwn = own.trueCounts[state];
    const rowsCounter = counterTally.rows;
    const trueOnCounter = counterTally.trueCounts[state];
    const falseCounter = rowsCounter - trueOnCounter;
    const pctTrueOwn = rowsOwn === 0 ? 0 : trueOwn / rowsOwn;
    const pctFalseCounter = rowsCounter === 0 ? 0 : falseCounter / rowsCounter;
    const pass =
      rowsOwn > 0 &&
      rowsCounter > 0 &&
      pctTrueOwn >= BAR_THRESHOLD &&
      pctFalseCounter >= BAR_THRESHOLD;
    console.log(
      `- **${FIELD_NAME[state]}** vs \`${FIELD_NAME[counter]}\` witnesses: ` +
        `TRUE on own ${pct(trueOwn, rowsOwn)}, FALSE on counter ${pct(falseCounter, rowsCounter)} ` +
        `— ${pass ? "PASS" : "FAIL"} (bar ${(BAR_THRESHOLD * 100).toFixed(0)}%/${(BAR_THRESHOLD * 100).toFixed(0)}%)`,
    );
    verdicts.push({
      state,
      rowsOwn,
      trueOwn,
      rowsCounter,
      falseCounter,
      pass,
      undecidableReason: pass
        ? undefined
        : rowsOwn === 0 || rowsCounter === 0
          ? "one side of the bar has no rows"
          : "missed the 95%/95% bar",
    });
  }
  console.log("");

  console.log("## CONTROL — swapped-witness check (must stay LOW)\n");
  const pairsPrinted = new Set<StateKey>();
  let controlFailed = false;
  for (const state of STATE_ORDER) {
    const counter = COUNTER[state];
    if (counter === undefined || pairsPrinted.has(counter)) continue;
    pairsPrinted.add(state);
    // Off-diagonal cell: THIS state's own boolean, measured on the COUNTER's
    // witnesses — the same cell that feeds the FALSE-half of the bar above,
    // restated here as an explicit discriminability check.
    const counterTally = byWitness[counter];
    const rowsOnCounter = counterTally.rows;
    const trueOnCounter = counterTally.trueCounts[state];
    const swappedRate = rowsOnCounter === 0 ? 0 : trueOnCounter / rowsOnCounter;
    const failed = rowsOnCounter > 0 && swappedRate >= BAR_THRESHOLD;
    if (failed) controlFailed = true;
    console.log(
      `CONTROL (${FIELD_NAME[state]} vs ${FIELD_NAME[counter]}): ` +
        `${FIELD_NAME[state]} true-rate on ${FIELD_NAME[counter]}'s witnesses = ` +
        `${pct(trueOnCounter, rowsOnCounter)} — ${failed ? "CONTROL FAILED" : "discriminates (stays low)"}`,
    );
  }
  console.log("");

  if (controlFailed) {
    console.log("CONTROL FAILED — family result VOID\n");
    process.exit(1);
  }

  console.log("## Verdicts\n");
  for (const v of verdicts) {
    console.log(
      `${FIELD_NAME[v.state]}: ${v.pass ? "PASS (measured)" : `undecidable (${v.undecidableReason})`}`,
    );
  }

  process.exit(0);
} finally {
  await db.$client.end();
}
