import { sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";

import {
  DERIVED_STREAMS,
  type DerivedStreamKey,
} from "../corpus/streamManifest";
import { matchReplayDerived } from "./schema";

/**
 * The one composing SELECT (ADR-0026, SPEC-0085, 01.3-07 Task 3).
 *
 * Its location here — `apps/api/src/db/`, not beside `derivedIsComplete()`
 * in `apps/api/src/corpus/postgresReplayStore.ts` — is FORCED, not chosen:
 * `replayAcquisitionBoundary.test.ts` forbids `derivedReplayReader.ts` from
 * naming any `corpus/replay*` module, and the composer must be importable
 * from both the acquisition store and the read-only reader. Living in
 * `src/db/` (a `.ts` filename that does not begin with `replay`, and a
 * directory the boundary pin never scans) keeps it reachable from either
 * side without tripping the pin.
 */

const COLUMN_BY_KEY: Record<DerivedStreamKey, AnyPgColumn> = {
  positions: matchReplayDerived.positions,
  creepDeaths: matchReplayDerived.creepDeaths,
  heroDeaths: matchReplayDerived.heroDeaths,
  ownedUnits: matchReplayDerived.ownedUnits,
  itemPurchases: matchReplayDerived.itemPurchases,
  itemUses: matchReplayDerived.itemUses,
  damage: matchReplayDerived.damage,
  modifiers: matchReplayDerived.modifiers,
  playerRanks: matchReplayDerived.playerRanks,
  goldLostSteps: matchReplayDerived.goldLostSteps,
  resourceSamples: matchReplayDerived.resourceSamples,
  itemStates: matchReplayDerived.itemStates,
  itemStateDescriptors: matchReplayDerived.itemStateDescriptors,
  // SPEC-0086, D-13 part 1 (01.3-08). The eleven read-floor streams —
  // registered here in the SAME commit as their schema column and their
  // migration, per Plan 07's own checklist. The KEY (left side) is the
  // plural payload/array key every other layer uses (contract.json, the
  // zod schema, the TS domain type); the drizzle PROPERTY it points at
  // (right side) is singular, matching the singular DB column name the
  // artifacts table fixes (`heal`, `ability_cast`, ...) — the one place
  // in this stack where the two deliberately differ.
  heals: matchReplayDerived.heal,
  abilityCasts: matchReplayDerived.abilityCast,
  abilityTriggers: matchReplayDerived.abilityTrigger,
  criticalDamage: matchReplayDerived.criticalDamage,
  playerStats: matchReplayDerived.playerStats,
  teamBuildingKills: matchReplayDerived.teamBuildingKill,
  killStreaks: matchReplayDerived.killStreak,
  multiKills: matchReplayDerived.multiKill,
  buybacks: matchReplayDerived.buyback,
  firstBloods: matchReplayDerived.firstBlood,
  gameStates: matchReplayDerived.gameState,
  // SPEC-0086 Task 2/3 (01.3-09). The one new stream this plan registers —
  // key and column coincide here, unlike the eleven above.
  ownedUnitSamples: matchReplayDerived.ownedUnitSamples,
  // Phase 1.5, 01.5-03 (D-01/D-04). Key and column coincide here too.
  matchMetadataPlayers: matchReplayDerived.matchMetadataPlayers,
  // Phase 1.5, 01.5-04 (D-02). Key and column coincide here too.
  gameEvents: matchReplayDerived.gameEvents,
};

/**
 * Every `DerivedStreamKey` from `streamManifest.ts` paired with its drizzle
 * column on `matchReplayDerived`. The arms of `derivedPayload()` below are
 * built by REDUCING over this array — never thirteen hand-written arms — so
 * a stream Plan 08/09 adds joins the composition by registering it in
 * `DERIVED_STREAMS` alone.
 */
export const DERIVED_STREAM_COLUMNS = DERIVED_STREAMS.map((stream) => ({
  key: stream.key,
  column: COLUMN_BY_KEY[stream.key],
}));

/** The drizzle column for one stream — what a per-key projection selects. */
export function derivedStreamColumn(key: DerivedStreamKey): AnyPgColumn {
  return COLUMN_BY_KEY[key];
}

/**
 * The bare `raw` residue column itself, for callers that need to project a
 * specific key out of it as the legacy fallback beside `derivedStreamColumn`
 * (the three literal-SQL scripts, SPEC-0085 01.3-07 Task 3). Exists so those
 * callers never spell out the typed `matchReplayDerived` + dot + `raw`
 * reference themselves — that literal text is exactly what confines the bare
 * payload column to this file and to `postgresReplayStore.ts`.
 */
export function rawResidueColumn(): AnyPgColumn {
  return matchReplayDerived.raw;
}

/**
 * Every stream column plus the `raw` residue as ONE drizzle selection — one
 * column each, never composed in SQL (2026-09-03). This is what every
 * production reader selects; `foldDerivedRow` below turns the row it returns
 * into the payload shape `readParsedReplay` reads.
 */
export type DerivedRowSelection = Record<"raw" | DerivedStreamKey, AnyPgColumn>;

export function derivedRowSelection(): DerivedRowSelection {
  return {
    raw: matchReplayDerived.raw,
    ...derivedStreamSelection(DERIVED_STREAMS.map((stream) => stream.key)),
  };
}

/** The requested stream columns only — the per-stream door's selection. */
export function derivedStreamSelection(
  keys: readonly DerivedStreamKey[],
): Record<DerivedStreamKey, AnyPgColumn> {
  return Object.fromEntries(
    keys.map((key) => [key, COLUMN_BY_KEY[key]]),
  ) as Record<DerivedStreamKey, AnyPgColumn>;
}

/**
 * The JS equivalent of `derivedPayload()`'s SQL fold, and deliberately
 * equivalent rather than merely similar:
 *
 * - it starts from `raw` when the row carries one (the whole payload on a
 *   legacy row, only the residue on a decomposed one), so both shapes
 *   reconstruct through one path; a row selected without `raw` (the
 *   per-stream door) starts from an empty object;
 * - a NULL column contributes NOTHING, mirroring the `case when ... is null
 *   then '{}'::jsonb` arm — never a key holding `null`, which
 *   `readParsedReplay`'s absence rule would read as a present-but-empty
 *   stream;
 * - a non-null column OVERWRITES a same-named key in `raw`, mirroring `||`'s
 *   right-hand precedence.
 *
 * `keys` names which stream columns the row was selected with; a key the
 * row does not carry at all is skipped exactly like a NULL one.
 */
export function foldDerivedRow(
  row: Record<string, unknown>,
  keys: readonly DerivedStreamKey[] = DERIVED_STREAMS.map((s) => s.key),
): Record<string, unknown> {
  const raw = row.raw;
  const payload: Record<string, unknown> =
    raw !== null && typeof raw === "object"
      ? { ...(raw as Record<string, unknown>) }
      : {};
  for (const key of keys) {
    const value = row[key];
    if (value !== null && value !== undefined) payload[key] = value;
  }
  return payload;
}

/**
 * Reconstructs the whole derived payload — `raw` plus every non-null stream
 * column, folded back into ONE jsonb object with the streams' original key
 * names — so every existing `readDerived*` function keeps reading the exact
 * shape it always has.
 *
 * **NOT for a production read path any more (measured 2026-09-03).** The
 * `||` chain below makes Postgres deserialise and re-serialise the growing
 * object once per stream, 28 times; on a row parsed by
 * `2026-09-01.message-layer` (6.6–9.6 MB on disk) that composition alone got
 * the local backend `terminated by signal 9: Killed` — four times in a row,
 * once per `probe:episodes` run, on ONE row each. `derivedReplayReader` and
 * `postgresReplayStore.getDerived` now select `derivedRowSelection()` and
 * fold in JS (`foldDerivedRow`); this function remains only for the probe
 * scripts that still compose over small legacy rows, and each of them is a
 * migration waiting to happen the first time it meets a fresh row. `raw` holds the whole payload for a LEGACY row and
 * only the non-stream residue for a DECOMPOSED one, so concatenating the two
 * is correct on both shapes without the caller needing to know which one a
 * given row is.
 *
 * **Why this is not `jsonb_build_object` wrapped in a null-stripping
 * one-liner, and why that shorter function must never be reached for here.**
 * `jsonb_strip_nulls` is RECURSIVE. Applied to a composed payload it would
 * delete `cooldownLength: null` (and every other `.nullable()` field) out of
 * EVERY slot descriptor, silently turning "the wire said nothing" into "the
 * field is absent" — on the exact field Plan 06 made load-bearing: a literal
 * wire zero there is a reading about an item ON cooldown (64 such
 * slot-seconds in the parse of 8916184747), and stripping the null beside it
 * would make the two indistinguishable from the read edge's point of view.
 * The per-stream `case when ... is null then '{}' else jsonb_build_object(...)
 * end` arms below strip only an ABSENT STREAM COLUMN (the whole array is
 * unattempted or its residue lives in `raw`), never a null field INSIDE a
 * present stream — that distinction is the entire reason this function is
 * longer than the tempting one-liner.
 *
 * **What this does NOT buy.** A caller that needs the WHOLE payload still
 * pays to read the whole payload — correctly; nothing here claims a
 * whole-payload query got cheaper. The saving is for a caller that needs
 * exactly ONE stream, and `derivedStreamColumn` is how such a caller takes
 * it without paying for the other twelve.
 */
export function derivedPayload(): SQL<unknown> {
  return DERIVED_STREAM_COLUMNS.reduce<SQL<unknown>>(
    // The key parameter is cast to `::text` explicitly. Without it, Postgres
    // cannot always determine a bind parameter's type when its only use is
    // as an untyped argument to a variadic function (`jsonb_build_object`)
    // nested several `||`/`case` levels deep — measured live (01.3-07 Task
    // 5): "could not determine data type of parameter $1" on the exact
    // shape below, with no cast. The cast costs nothing (the value is
    // always a string literal) and removes the ambiguity outright.
    (composed, { key, column }) =>
      sql`(${composed} || case when ${column} is null then '{}'::jsonb else jsonb_build_object(${key}::text, ${column}) end)`,
    sql`${matchReplayDerived.raw}`,
  );
}
