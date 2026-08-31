import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { sql } from "drizzle-orm";

import type {
  DerivedDamageEvent,
  DerivedModifierEvent,
  MechanicFacts,
  MechanicSnapshot,
} from "@dotacoach/core";

import {
  readDerivedDamage,
  readDerivedModifiers,
} from "../corpus/readDerivedPlayback";
import { createDb } from "../db";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * ```
 * pnpm probe:modifier-purge
 * ```
 *
 * The rung-1 referee for the `modifierEvent.purgeAndIdentity` family
 * (01.7-05), against `docs/REPLAY-FIELD-BARS.md`'s pre-registered bar:
 * `modifier_ability`, `modifier_hidden`, `modifier_purge_ability`,
 * `modifier_purge_npc`, `modifier_purged`, `stack_count`, `target_name`,
 * `unit_status_label`. **0 vendor calls.**
 *
 * Runs FOUR independent sub-shape bars — never a single blended rate over
 * eight differently-shaped fields:
 *
 * (i) **Identity fields.** `modifier_ability`/`modifier_purge_ability`
 *     (ability/item internal names) resolve against `data/mechanics-snapshot.json`'s
 *     own name set. `modifier_purge_npc`/`target_name` (unit internal names)
 *     resolve against the corpus's OWN unit-name vocabulary — built from the
 *     DAMAGE stream's `attackerUnit`/`targetUnit`, a genuinely INDEPENDENT
 *     stream from modifierEvent (never modifierEvent's own `bearerUnit`/
 *     `sourceUnit`, which would make the `target_name` check circular — it
 *     IS `bearerUnit` by the contract's own definition).
 *
 * (ii) **Booleans.** `modifier_purged`/`modifier_hidden`, the SAME two-sided
 *      test against `modifier_purge_ability` presence — per the founder's
 *      2026-08-31 ruling, the witness-matching instrument is not refined
 *      mid-phase; `modifier_hidden` is tested against this shared witness
 *      even though it has no obvious causal link to purging, and an
 *      informational (non-gating) cross-tab against `hidden_modifier` is
 *      printed alongside it.
 *
 * (iii) **`stack_count`** — self-consistency: within one bearer×modifier
 *       episode (an ADD through its next REMOVE, or the next ADD of the same
 *       pair, whichever comes first), every STACK event's `stackCount` must
 *       be >= the episode's own ADD value.
 *
 * (iv) **`unit_status_label`** — cross-replay: for every integer value
 *      observed in >=2 replays, does its dominant co-occurring `modifier`
 *      name (the mode) agree across every replay carrying it?
 */

const BAR = 0.95;

// ------------------------------------------------------------- (i) identity

function buildDatafeedNames(all: readonly MechanicFacts[]): Set<string> {
  return new Set(all.map((f) => f.name));
}

function pct(n: number, of: number): string {
  return of === 0
    ? `${n}/0 (n/a)`
    : `${n}/${of} (${((n / of) * 100).toFixed(1)}%)`;
}

// ------------------------------------------------------- (iii) stack_count

interface StackEpisodeState {
  active: boolean;
  floor: number;
  violated: boolean;
  sawStack: boolean;
}

function newStackState(): StackEpisodeState {
  return { active: false, floor: 0, violated: false, sawStack: false };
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
const datafeedNames = buildDatafeedNames(allFacts);

console.log("# modifierEvent.purgeAndIdentity — rung 1, 0 vendor calls\n");
console.log(
  `data/mechanics-snapshot.json — patch **${snapshot.patch}**, taken ${snapshot.takenAt} ` +
    `(${allFacts.length} abilities+items, ${datafeedNames.size} distinct names).\n`,
);

const db = createDb(env.DATABASE_URL);

try {
  const matchIdRows = await db.execute<{ match_id: string }>(
    sql`select match_id::text from match_replay_derived
        where (modifiers is not null or jsonb_exists(raw, 'modifiers'))
        order by match_id`,
  );

  // -------------------------------------------------------- pass 1: corpus
  // unit-name vocabulary, from the DAMAGE stream only (an independent
  // stream from modifierEvent) — global across the whole corpus, since a
  // unit's internal name is a game constant, not a per-match fact. A
  // SEPARATE pass from the modifierEvent read below, on purpose: retaining
  // every match's modifierEvent array in memory at once OOM'd on this
  // corpus (9.9M rows) — each pass here reads, folds into small aggregate
  // state, and discards one match's rows before moving to the next.
  const damageStreamUnitNames = new Set<string>();

  for (const row of matchIdRows) {
    const matchId = Number(row.match_id);
    const payloadRows = await db.execute<{ dmg: unknown }>(
      sql`select coalesce(damage, raw -> 'damage') as dmg
          from match_replay_derived where match_id = ${matchId}`,
    );
    let damageEvents: DerivedDamageEvent[] | undefined;
    try {
      damageEvents = readDerivedDamage(
        { damage: payloadRows[0]?.dmg },
        matchId,
      );
    } catch {
      damageEvents = undefined;
    }
    for (const d of damageEvents ?? []) {
      damageStreamUnitNames.add(d.attackerUnit);
      damageStreamUnitNames.add(d.targetUnit);
    }
  }

  console.log(
    `${damageStreamUnitNames.size} distinct unit names observed on the ` +
      "DAMAGE stream across the corpus (the independent cross-check pool " +
      "for target_name/modifier_purge_npc).\n",
  );

  // ---------------------------------------------------------- pass 2: main

  const abilityFields = ["modifierAbility", "modifierPurgeAbility"] as const;

  const identityTally: Record<string, { nonEmpty: number; resolved: number }> =
    {
      modifier_ability: { nonEmpty: 0, resolved: 0 },
      modifier_purge_ability: { nonEmpty: 0, resolved: 0 },
      modifier_purge_npc: { nonEmpty: 0, resolved: 0 },
      target_name: { nonEmpty: 0, resolved: 0 },
    };

  let purgedTrueOnWitness = 0;
  let purgedWitnessRows = 0;
  let purgedFalseOnComplement = 0;
  let purgedComplementRows = 0;
  let hiddenTrueOnWitness = 0;
  let hiddenWitnessRows = 0;
  let hiddenFalseOnComplement = 0;
  let hiddenComplementRows = 0;
  let bothDefined = 0;
  let bothAgree = 0;

  let episodesWithStack = 0;
  let episodesMonotone = 0;

  function closeEpisode(state: StackEpisodeState): void {
    if (state.active && state.sawStack) {
      episodesWithStack += 1;
      if (!state.violated) episodesMonotone += 1;
    }
    state.active = false;
    state.floor = 0;
    state.violated = false;
    state.sawStack = false;
  }

  // label -> matchId -> dominant modifier — the only cross-match state kept
  // for (iv), and it is small (a handful of distinct label integers, one
  // string per match that carries each).
  const dominantByLabel = new Map<number, Map<number, string>>();

  let matchesRead = 0;
  let matchesWithLabel = 0;
  let totalRows = 0;

  for (const row of matchIdRows) {
    const matchId = Number(row.match_id);
    const payloadRows = await db.execute<{ mods: unknown }>(
      sql`select coalesce(modifiers, raw -> 'modifiers') as mods
          from match_replay_derived where match_id = ${matchId}`,
    );
    let events: DerivedModifierEvent[] | undefined;
    try {
      events = readDerivedModifiers(
        { modifiers: payloadRows[0]?.mods },
        matchId,
      );
    } catch {
      continue;
    }
    if (events === undefined) continue;
    matchesRead += 1;
    totalRows += events.length;

    // (i) identity + (ii) booleans, one pass over this match's rows.
    for (const event of events) {
      for (const field of abilityFields) {
        const value = event[field];
        if (value === undefined || value.trim() === "") continue;
        const key =
          field === "modifierAbility"
            ? "modifier_ability"
            : "modifier_purge_ability";
        identityTally[key]!.nonEmpty += 1;
        if (datafeedNames.has(value)) identityTally[key]!.resolved += 1;
      }
      const npcValue = event.modifierPurgeNpc;
      if (npcValue !== undefined && npcValue.trim() !== "") {
        identityTally.modifier_purge_npc!.nonEmpty += 1;
        if (damageStreamUnitNames.has(npcValue)) {
          identityTally.modifier_purge_npc!.resolved += 1;
        }
      }
      // target_name === bearerUnit, always present (a required field).
      identityTally.target_name!.nonEmpty += 1;
      if (damageStreamUnitNames.has(event.bearerUnit)) {
        identityTally.target_name!.resolved += 1;
      }

      const hasPurgeAbility =
        event.modifierPurgeAbility !== undefined &&
        event.modifierPurgeAbility.trim() !== "";
      if (hasPurgeAbility) {
        if (event.modifierPurged !== undefined) {
          purgedWitnessRows += 1;
          if (event.modifierPurged === true) purgedTrueOnWitness += 1;
        }
        if (event.modifierHidden !== undefined) {
          hiddenWitnessRows += 1;
          if (event.modifierHidden === true) hiddenTrueOnWitness += 1;
        }
      } else {
        if (event.modifierPurged !== undefined) {
          purgedComplementRows += 1;
          if (event.modifierPurged === false) purgedFalseOnComplement += 1;
        }
        if (event.modifierHidden !== undefined) {
          hiddenComplementRows += 1;
          if (event.modifierHidden === false) hiddenFalseOnComplement += 1;
        }
      }
      if (
        event.hiddenModifier !== undefined &&
        event.modifierHidden !== undefined
      ) {
        bothDefined += 1;
        if (event.hiddenModifier === event.modifierHidden) bothAgree += 1;
      }
    }

    // (iii) stack_count — episodes grouped WITHIN this match only.
    const byGroup = new Map<string, DerivedModifierEvent[]>();
    for (const event of events) {
      const key = `${event.bearerUnit}::${event.modifier}`;
      const list = byGroup.get(key) ?? [];
      list.push(event);
      byGroup.set(key, list);
    }
    for (const group of byGroup.values()) {
      group.sort((a, b) => a.timeSeconds - b.timeSeconds);
      const state = newStackState();
      for (const event of group) {
        if (event.event === "add") {
          closeEpisode(state);
          state.active = true;
          state.floor = event.stackCount;
        } else if (event.event === "stack") {
          if (!state.active) continue; // no preceding ADD observed — skip
          state.sawStack = true;
          if (event.stackCount < state.floor) {
            state.violated = true;
          } else {
            state.floor = event.stackCount;
          }
        } else if (event.event === "remove") {
          closeEpisode(state);
        }
      }
      closeEpisode(state); // flush the trailing episode at match end
    }

    // (iv) unit_status_label — this match's own dominant modifier per label.
    const byLabel = new Map<number, Map<string, number>>();
    for (const event of events) {
      if (event.unitStatusLabel === undefined) continue;
      const byModifier = byLabel.get(event.unitStatusLabel) ?? new Map();
      byModifier.set(event.modifier, (byModifier.get(event.modifier) ?? 0) + 1);
      byLabel.set(event.unitStatusLabel, byModifier);
    }
    if (byLabel.size > 0) {
      matchesWithLabel += 1;
      for (const [label, byModifier] of byLabel) {
        let best: string | undefined;
        let bestCount = -1;
        for (const [modifier, count] of byModifier) {
          if (count > bestCount) {
            best = modifier;
            bestCount = count;
          }
        }
        if (best === undefined) continue;
        const perLabel = dominantByLabel.get(label) ?? new Map();
        perLabel.set(matchId, best);
        dominantByLabel.set(label, perLabel);
      }
    }
    // `events`, `byGroup` and `byLabel` fall out of scope here — nothing
    // from this match is retained beyond the small aggregate tallies above.
  }

  console.log(
    `${matchesRead} matches read, ${totalRows} modifierEvent rows examined ` +
      "(0 vendor calls).\n",
  );

  // -------------------------------------------------------- (i) identity

  console.log("## (i) Identity fields\n");
  const identityVerdicts: Record<string, boolean> = {};
  for (const [field, tally] of Object.entries(identityTally)) {
    const rate = tally.nonEmpty === 0 ? 0 : tally.resolved / tally.nonEmpty;
    const pass = tally.nonEmpty > 0 && rate >= BAR;
    identityVerdicts[field] = pass;
    console.log(
      `- **${field}**: ${pct(tally.resolved, tally.nonEmpty)} resolve — ${pass ? "PASS" : "FAIL"}`,
    );
  }
  console.log("");

  // -------------------------------------------------------- (ii) booleans

  console.log(
    "## (ii) Booleans — two-sided against modifier_purge_ability presence\n",
  );
  const purgedTrueRate =
    purgedWitnessRows === 0 ? 0 : purgedTrueOnWitness / purgedWitnessRows;
  const purgedFalseRate =
    purgedComplementRows === 0
      ? 0
      : purgedFalseOnComplement / purgedComplementRows;
  const purgedPass =
    purgedWitnessRows > 0 &&
    purgedComplementRows > 0 &&
    purgedTrueRate >= BAR &&
    purgedFalseRate >= BAR;
  console.log(
    `- **modifier_purged**: TRUE on witness ${pct(purgedTrueOnWitness, purgedWitnessRows)}, ` +
      `FALSE on complement ${pct(purgedFalseOnComplement, purgedComplementRows)} — ` +
      `${purgedPass ? "PASS" : "FAIL"}`,
  );

  const hiddenTrueRate =
    hiddenWitnessRows === 0 ? 0 : hiddenTrueOnWitness / hiddenWitnessRows;
  const hiddenFalseRate =
    hiddenComplementRows === 0
      ? 0
      : hiddenFalseOnComplement / hiddenComplementRows;
  const hiddenPass =
    hiddenWitnessRows > 0 &&
    hiddenComplementRows > 0 &&
    hiddenTrueRate >= BAR &&
    hiddenFalseRate >= BAR;
  console.log(
    `- **modifier_hidden**: TRUE on witness ${pct(hiddenTrueOnWitness, hiddenWitnessRows)}, ` +
      `FALSE on complement ${pct(hiddenFalseOnComplement, hiddenComplementRows)} — ` +
      `${hiddenPass ? "PASS" : "FAIL"} (against the modifier_purge_ability witness, per the ` +
      "pre-registered bar — not expected to relate causally to purging)",
  );
  console.log(
    `  INFORMATIONAL (non-gating): modifier_hidden vs hidden_modifier agree on ` +
      `${pct(bothAgree, bothDefined)} of rows where both are defined.\n`,
  );

  // -------------------------------------------------------- (iii) stack_count

  console.log("## (iii) stack_count — episode monotonicity\n");
  const stackPass =
    episodesWithStack > 0 && episodesMonotone / episodesWithStack >= BAR;
  console.log(
    `${pct(episodesMonotone, episodesWithStack)} of bearer×modifier episodes ` +
      `carrying >=1 STACK event are monotone throughout — ${stackPass ? "PASS" : "FAIL"}\n`,
  );

  // ------------------------------------------------- (iv) unit_status_label

  console.log("## (iv) unit_status_label — cross-replay stability\n");
  let multiReplayLabels = 0;
  let disagreeingLabels = 0;
  for (const [, perLabel] of dominantByLabel) {
    if (perLabel.size < 2) continue;
    multiReplayLabels += 1;
    const dominants = new Set(perLabel.values());
    if (dominants.size > 1) disagreeingLabels += 1;
  }

  console.log(
    `${matchesWithLabel} replays carry unit_status_label. ${pct(disagreeingLabels, multiReplayLabels)} ` +
      "of integer values observed in >=2 replays DISAGREE on their dominant co-occurring " +
      "modifier name across replays.\n",
  );
  const labelStable =
    multiReplayLabels > 0 && disagreeingLabels / multiReplayLabels < 0.5;
  console.log(
    labelStable
      ? "Majority AGREEMENT — leans toward a stable, nameable mapping (not yet a bar-cleared verdict)."
      : "Majority DISAGREEMENT — CONFIRMS the contract's own replay-local-index hypothesis; " +
          "banked as a RESULT, not a failure to route around.",
  );
  console.log("");

  console.log("## Verdicts\n");
  console.log(
    `modifier_ability: ${identityVerdicts.modifier_ability ? "PASS (measured)" : "undecidable"}`,
  );
  console.log(
    `modifier_purge_ability: ${identityVerdicts.modifier_purge_ability ? "PASS (measured)" : "undecidable"}`,
  );
  console.log(
    `modifier_purge_npc: ${identityVerdicts.modifier_purge_npc ? "PASS (measured)" : "undecidable"}`,
  );
  console.log(
    `target_name: ${identityVerdicts.target_name ? "PASS (measured)" : "undecidable"}`,
  );
  console.log(
    `modifier_purged: ${purgedPass ? "PASS (measured)" : "undecidable"}`,
  );
  console.log(
    `modifier_hidden: ${hiddenPass ? "PASS (measured)" : "undecidable"}`,
  );
  console.log(`stack_count: ${stackPass ? "PASS (measured)" : "undecidable"}`);
  console.log(
    `unit_status_label: undecidable (cross-replay disagreement rate above; a stable mapping ` +
      "or a confirmed replay-local index both count as a named result, never a bar PASS by construction)",
  );

  process.exit(0);
} finally {
  await db.$client.end();
}
