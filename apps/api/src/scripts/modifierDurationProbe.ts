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
import { loadEnv, loadEnvFiles } from "../env";

/**
 * ```
 * pnpm probe:modifier-durations
 * ```
 *
 * The rung-2 referee for the `modifierEvent.durations` family (01.7-05),
 * against `docs/REPLAY-FIELD-BARS.md`'s pre-registered bar: `modifier_duration`,
 * `modifier_elapsed_duration`, `modifier_purged_duration`, `stun_duration`,
 * `slow_duration`. **0 vendor calls** — reads banked `modifierEvent` rows and
 * `data/mechanics-snapshot.json`, nothing else.
 *
 * **The method (D-05 rung 2).** A CLOSED witness list is every ability/item in
 * the datafeed carrying at least one `specialValues` key whose name contains
 * `duration` (excluding the handful of `*_pct`/`*_percent` outliers, which are
 * scale factors, not lengths). A witness's own duration values are the UNION
 * across every one of its duration-named keys, flattened — this probe does
 * not try to guess WHICH specific key is "the" duration for a given field; it
 * asks whether the banked value agrees with ANY level the witness's own
 * duration-shaped data states.
 *
 * A `modifierEvent` row's `modifier` string is matched to a witness via
 * Dota's own `modifier_<ability_or_item_name>[_suffix]` naming convention,
 * read as a LONGEST-TOKEN-PREFIX match (an efficient, exact reading of the
 * same substring-matching instrument 01.7-01 established — never a
 * linear scan of every witness per row, which would not finish on this
 * witness list's size).
 *
 * `modifier_duration`/`stun_duration`/`slow_duration` claim to be the FULL
 * declared length and are tested for exact-level agreement (within
 * `TOLERANCE` seconds of SOME level). `modifier_elapsed_duration`/
 * `modifier_purged_duration` are PARTIAL lengths by definition (how long a
 * modifier actually ran, or how much remained when purged) and are tested
 * instead for `<= the witness's own highest listed level + TOLERANCE`.
 *
 * `-1` is excluded from both the numerator and denominator of every field's
 * agreement rate and reported on its own, per the contract's flagged anomaly
 * on `modifier_duration`/`slow_duration` — checked uniformly across all five
 * fields here so an unexpected `-1` on a sibling field is never silently
 * absorbed into an agreement rate either.
 *
 * The control: the identical test re-run with every witness's own duration
 * values reassigned to a DIFFERENT witness (a fixed rotation of the sorted
 * name list, so no witness maps to itself). If the shuffled assignment
 * clears the same bar the real assignment does, that field's result is VOID
 * — the test would be measuring the general shape of the duration-value
 * distribution, not the name-to-ability mapping.
 */

const TOLERANCE = 0.05;
const BAR = 0.95;

type DurationField =
  | "modifierDuration"
  | "modifierElapsedDuration"
  | "modifierPurgedDuration"
  | "stunDuration"
  | "slowDuration";

const FIELD_NAME: Record<DurationField, string> = {
  modifierDuration: "modifier_duration",
  modifierElapsedDuration: "modifier_elapsed_duration",
  modifierPurgedDuration: "modifier_purged_duration",
  stunDuration: "stun_duration",
  slowDuration: "slow_duration",
};

const FIELD_ORDER: DurationField[] = [
  "modifierDuration",
  "modifierElapsedDuration",
  "modifierPurgedDuration",
  "stunDuration",
  "slowDuration",
];

/** Full-declared-length fields: exact-level agreement. The two PARTIAL
 * fields (elapsed/purged) are tested for <= max instead — see module doc. */
const FULL_LENGTH_FIELDS = new Set<DurationField>([
  "modifierDuration",
  "stunDuration",
  "slowDuration",
]);

const PCT_LIKE = /pct|percent/i;
const DURATION_KEY = /duration/i;

function buildDurationWitnesses(
  all: readonly MechanicFacts[],
): Map<string, number[]> {
  const map = new Map<string, number[]>();
  for (const facts of all) {
    const values: number[] = [];
    for (const [key, arr] of Object.entries(facts.specialValues)) {
      if (!DURATION_KEY.test(key)) continue;
      if (PCT_LIKE.test(key)) continue;
      for (const v of arr) values.push(v);
    }
    if (values.length > 0) map.set(facts.name, values);
  }
  return map;
}

/** A fixed rotation by half the (sorted) witness list's length, so no
 * witness maps to its own values — the shuffled-assignment control. */
function buildShuffledWitnesses(
  witnesses: Map<string, number[]>,
): Map<string, number[]> {
  const names = [...witnesses.keys()].sort();
  const n = names.length;
  const offset = Math.max(1, Math.floor(n / 2));
  const shuffled = new Map<string, number[]>();
  for (let i = 0; i < n; i++) {
    const from = names[i];
    const to = names[(i + offset) % n];
    if (from === undefined || to === undefined) continue;
    const values = witnesses.get(to);
    if (values !== undefined) shuffled.set(from, values);
  }
  return shuffled;
}

/** Longest-token-prefix match of `modifier_<name>[_suffix]` against a
 * witness map — see module doc for why this is the efficient equivalent of
 * 01.7-01's substring instrument rather than a new one. */
function matchWitness(
  modifier: string,
  witnesses: Map<string, number[]>,
): string | undefined {
  const stripped = modifier.startsWith("modifier_")
    ? modifier.slice("modifier_".length)
    : modifier;
  const tokens = stripped.split("_");
  for (let k = tokens.length; k >= 1; k--) {
    const candidate = tokens.slice(0, k).join("_");
    if (witnesses.has(candidate)) return candidate;
  }
  return undefined;
}

function agrees(
  field: DurationField,
  value: number,
  witnessValues: number[],
): boolean {
  if (FULL_LENGTH_FIELDS.has(field)) {
    return witnessValues.some((v) => Math.abs(v - value) <= TOLERANCE);
  }
  const max = Math.max(...witnessValues);
  return value <= max + TOLERANCE;
}

function pct(n: number, of: number): string {
  return of === 0
    ? `${n}/0 (n/a)`
    : `${n}/${of} (${((n / of) * 100).toFixed(1)}%)`;
}

interface FieldTally {
  /** Rows with a witness match and the field defined — BEFORE -1 exclusion. */
  matchedRows: number;
  negOne: number;
  /** matchedRows - negOne — the agreement numerator's own denominator. */
  agreeDenominator: number;
  agree: number;
  shuffledAgree: number;
  negOneByModifier: Map<string, number>;
  negOneByEvent: Map<string, number>;
}

function emptyTally(): FieldTally {
  return {
    matchedRows: 0,
    negOne: 0,
    agreeDenominator: 0,
    agree: 0,
    shuffledAgree: 0,
    negOneByModifier: new Map(),
    negOneByEvent: new Map(),
  };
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

const witnesses = buildDurationWitnesses(allFacts);
const shuffledWitnesses = buildShuffledWitnesses(witnesses);

console.log("# modifierEvent.durations — rung 2, 0 vendor calls\n");
console.log(
  `data/mechanics-snapshot.json — patch **${snapshot.patch}**, taken ${snapshot.takenAt} ` +
    `(${allFacts.length} abilities+items; ${witnesses.size} carry >=1 duration-named ` +
    "specialValues key and form the witness list).\n",
);

const db = createDb(env.DATABASE_URL);

try {
  const tallies: Record<DurationField, FieldTally> = {
    modifierDuration: emptyTally(),
    modifierElapsedDuration: emptyTally(),
    modifierPurgedDuration: emptyTally(),
    stunDuration: emptyTally(),
    slowDuration: emptyTally(),
  };

  const matchIdRows = await db.execute<{ match_id: string }>(
    sql`select match_id::text from match_replay_derived
        where (modifiers is not null or jsonb_exists(raw, 'modifiers'))
        order by match_id`,
  );

  let matchesRead = 0;
  let totalRows = 0;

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
      totalRows += 1;
      const matched = matchWitness(event.modifier, witnesses);
      if (matched === undefined) continue;
      const witnessValues = witnesses.get(matched);
      const shuffledValues = shuffledWitnesses.get(matched);
      if (witnessValues === undefined || shuffledValues === undefined) continue;

      for (const field of FIELD_ORDER) {
        const value = event[field];
        if (value === undefined) continue;
        const tally = tallies[field];
        tally.matchedRows += 1;
        if (value === -1) {
          tally.negOne += 1;
          tally.negOneByModifier.set(
            event.modifier,
            (tally.negOneByModifier.get(event.modifier) ?? 0) + 1,
          );
          tally.negOneByEvent.set(
            event.event,
            (tally.negOneByEvent.get(event.event) ?? 0) + 1,
          );
          continue;
        }
        tally.agreeDenominator += 1;
        if (agrees(field, value, witnessValues)) tally.agree += 1;
        if (agrees(field, value, shuffledValues)) tally.shuffledAgree += 1;
      }
    }
  }

  console.log(
    `${matchesRead} matches read, ${totalRows} modifierEvent rows examined ` +
      "(0 vendor calls).\n",
  );

  console.log("## Per-field agreement (95% bar, tolerance +/-0.05s)\n");
  const verdicts: {
    field: DurationField;
    pass: boolean;
    controlFailed: boolean;
  }[] = [];

  for (const field of FIELD_ORDER) {
    const tally = tallies[field];
    const agreeRate =
      tally.agreeDenominator === 0 ? 0 : tally.agree / tally.agreeDenominator;
    const shuffledRate =
      tally.agreeDenominator === 0
        ? 0
        : tally.shuffledAgree / tally.agreeDenominator;
    const controlFailed = tally.agreeDenominator > 0 && shuffledRate >= BAR;
    const pass =
      tally.agreeDenominator > 0 && agreeRate >= BAR && !controlFailed;
    verdicts.push({ field, pass, controlFailed });

    console.log(
      `- **${FIELD_NAME[field]}** (patch ${snapshot.patch}): matched rows ` +
        `${tally.matchedRows}, -1 share ${pct(tally.negOne, tally.matchedRows)}, ` +
        `agreement ${pct(tally.agree, tally.agreeDenominator)} — ` +
        `${pass ? "PASS" : "FAIL"}`,
    );
    console.log(
      `  CONTROL (${FIELD_NAME[field]}, shuffled assignment): ` +
        `${pct(tally.shuffledAgree, tally.agreeDenominator)} — ` +
        `${controlFailed ? "CONTROL FAILED — field result VOID" : "discriminates (stays below the bar)"}`,
    );
    if (tally.negOne > 0) {
      const topModifiers = [...tally.negOneByModifier.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([name, n]) => `${name}×${n}`)
        .join(", ");
      const byEvent = [...tally.negOneByEvent.entries()]
        .map(([event, n]) => `${event}=${n}`)
        .join(", ");
      console.log(
        `  -1 co-occurs with (OBSERVATION, not a decoded meaning): ` +
          `top modifiers ${topModifiers}; by event ${byEvent}`,
      );
    }
  }
  console.log("");

  console.log("## Verdicts\n");
  for (const v of verdicts) {
    console.log(
      `${FIELD_NAME[v.field]}: ${v.pass ? "PASS (measured)" : "undecidable"}`,
    );
  }

  process.exit(0);
} finally {
  await db.$client.end();
}
