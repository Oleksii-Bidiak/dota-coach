import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { eq } from "drizzle-orm";

import { mapStratzMatch } from "@dotacoach/dota-client";
import {
  summariseEffectMatrix,
  type AbilityMatrix,
  type DerivedModifierEvent,
} from "@dotacoach/core";

import { createPostgresVendorCache } from "../cache/postgresVendorCache";
import { readDerivedModifiers } from "../corpus/readDerivedPlayback";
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
 * pnpm effect-matrix:coverage
 * pnpm effect-matrix:coverage -- --match <matchId>
 * pnpm effect-matrix:coverage -- --match <matchId> --out <path>
 * ```
 *
 * Phase 7.1, `07.1-06` Task 1 — the GENERATED measurement `07.1-06-PLAN.md`'s
 * checkpoint puts in front of the founder, beside the live «Ефекти» screen.
 * `.claude/rules/documentation.md` § Journals is the rule this file exists to
 * honour: the eight ROADMAP criteria in `.planning/ROADMAP.md` § Phase 7.1
 * were measured once, by hand, on 2026-09-04, and restating that reading here
 * from memory would be exactly the "memory of a measurement" the rule warns
 * ages silently and then gets cited as current. This script re-derives every
 * number through the SHIPPED code path — `summariseEffectMatrix`
 * (`@dotacoach/core`), the same finder `effectsService.ts` calls for the
 * live `/effects` route — over the SAME banked `modifiers` stream, on the
 * SAME match, and writes the result to `docs/generated/`, naming the command,
 * the match, the parser version of the row it read, and the date.
 *
 * **0 vendor calls, structurally** — this module opens no vendor client, no
 * downloader and no call budget, so it cannot spend one: it reads the
 * `matches` vendor CACHE (already banked jsonb, mapped locally by
 * `mapStratzMatch`) and `match_replay_derived`'s own `modifiers` column,
 * exactly as `damageSummary.ts`/`replayStreams.ts`/`matchRecordLedger.ts`
 * already do. The contract is the import list above, not this sentence.
 *
 * **Never the full composed payload.** Like `replayStreams.ts` (see its own
 * module comment), this selects exactly the three columns it needs
 * (`parser_version`, `stream_manifest`, `modifiers`) rather than
 * `getDerived()`'s whole-row `||`-concatenation, which OOM-killed the local
 * Postgres container on a fully-banked row (STATE.md, 2026-08-29).
 *
 * **Pairs, never percentages.** Every figure below is a `{ banked,
 * population }`-shaped pair (or the ability×hero grid's own `{ rows,
 * heroColumns, cellsNonEmpty, cellsTotal }`), per
 * `.claude/rules/analysis-quality.md`'s "coverage prints as a pair, never a
 * bare percentage". No division happens anywhere in this file.
 *
 * **Every figure carries the 2026-09-04 ROADMAP reading beside it, and a
 * `moved` flag.** `ROADMAP_BASELINE` below is that frozen reading, transcribed
 * once from `.planning/ROADMAP.md` § Phase 7.1 criteria 1, 2, 3, 5, 6, 7 — it
 * is not re-derived, on purpose: it is the OLD number this run compares
 * against, and overwriting it silently is the exact failure D-06/D-08's own
 * "silence hides a moved number" reasoning warns against. A `moved: true`
 * is not a bug in this script; it is the whole point of running it.
 *
 * **Criterion 7's figure (self-cast `motionControllerModifier` events) is
 * NOT read off `summariseControlDurations`.** That function (Phase 7.1
 * `07.1-05`, D-09) EXCLUDES a self-cast before it ever reaches its own
 * `entries` array — by design, that is the fix — which means it has no
 * counter left that could report how many were excluded. This script counts
 * directly off the raw `modifiers` stream instead, replicating
 * `disableKind`'s own "motion" reading (`motionControllerModifier === true`)
 * on `add` events whose bearer is a rostered hero, and separately counting
 * the subset where `sourceHeroId === bearerHeroId` — the exact condition
 * `controlDurations.ts`'s own self-cast exclusion tests against. See
 * `computeSelfCastMotionController` below.
 *
 * **If the database refuses the connection**, the artifact is written anyway
 * — every figure recorded as unmeasured (`null`), carrying the refusal
 * message and the exact command that retries it. An artifact that simply
 * fails to exist gates the next reader with nothing to run; one that exists
 * and says "unmeasured, retry with X" gates them with an instruction.
 *
 * **Re-check command**, restated here rather than only in this file's own
 * history: run this script again. There is no second command — the artifact
 * IS the re-check.
 *
 * **`composition` (07.1-06.1 Task 1) sits BESIDE `figures`, never inside
 * it.** `figures` stays the frozen criteria-versus-baseline comparison and
 * gains no member here. The founder's ruling of 2026-09-05 rewords the two
 * coverage sentences to say what the `unnamed`/`noSource` holes ARE, and a
 * class statement over a generated distribution is the only honest way to
 * write that — `.planning/STATE.md`'s own hand-written breakdown of the 996
 * unnamed entries does not reconcile (four named modifiers sum to 970, the
 * stated 26-count remainder lists 28 parts), which is what a hand-copied
 * enumeration does within a day of being written. `computeUnnamedComposition`
 * and `computeNoSourceComposition` below replicate `summariseEffectMatrix`'s
 * own four-way classification order (illusion, then unnamed, then no-source,
 * then cell) so each composition sums to the SAME numerator the finder
 * already reports — asserted by this script's own verify command, never
 * trusted by inspection. Both are `null` whenever `figures` itself is
 * unmeasured, on `UNMEASURED_COMPOSITION`'s own terms.
 *
 * **`sourceDimension` (07.1-06.2 Task 1) sits BESIDE `figures` and
 * `composition`, never inside either — the same rule, extended.** The reshape
 * that names the caster (criterion C-2) turns `matrix.rows` from one row per
 * ability into one row per (ability, caster) pair; `computeGrid` collapses
 * back to abilities so `figures.grid` keeps measuring exactly what the
 * ROADMAP baseline measured, and `sourceDimension` is the NEW field that
 * states the payload cost of the reshape as counts a reader can check —
 * never a percentage, never restated by hand. `null` on every non-`ok`
 * status, matching `composition`'s own behaviour.
 */

/** The exemplar match `07.1-06-PLAN.md`'s checkpoint is walked against. */
const EXEMPLAR_MATCH_ID = 8978267656;

/** The full ability×hero grid — Criterion 1. */
interface GridFigure {
  rows: number;
  heroColumns: number;
  cellsNonEmpty: number;
  cellsTotal: number;
}

/** The self/ally/enemy split, with the no-hero-source remainder — Criterion 2. */
interface CasterRelationFigure {
  self: number;
  ally: number;
  enemy: number;
  noHeroSource: number;
  population: number;
}

/** A single `{ banked, population }` pair — the shape every other criterion below shares. */
interface BankedFigure {
  banked: number;
  population: number;
}

/** Criterion 7's own shape — a `{ selfApplied, total }` pair over `motionControllerModifier` `add` events. */
interface SelfCastFigure {
  selfApplied: number;
  total: number;
}

/**
 * `.planning/ROADMAP.md` § Phase 7.1, "every number measured on match
 * `8978267656`, 2026-09-04" — transcribed once, verbatim, and never
 * recomputed by this file. This is the OLD reading every run compares
 * today's figures against; see the module comment for why it must not move.
 */
const ROADMAP_BASELINE: {
  measuredOn: string;
  grid: GridFigure;
  casterRelation: CasterRelationFigure;
  typedFlag: BankedFigure;
  illusion: BankedFigure;
  unnamedAbility: BankedFigure;
  selfCastMotionController: SelfCastFigure;
} = {
  measuredOn: "2026-09-04",
  // Criterion 1: "105 abilities × 10 heroes, 443 of 1,050 cells non-empty (42.2%)".
  grid: { rows: 105, heroColumns: 10, cellsNonEmpty: 443, cellsTotal: 1050 },
  // Criterion 2: "self 1,931, ally 964, enemy 1,689, no hero source 879 of 5,463".
  casterRelation: {
    self: 1931,
    ally: 964,
    enemy: 1689,
    noHeroSource: 879,
    population: 5463,
  },
  // Criterion 3: "Only 865 of 5,463 (15.8%) hero-bearer adds carry a direction-pure typed flag".
  typedFlag: { banked: 865, population: 5463 },
  // Criterion 5: "853 of 5,463 adds (15.6%) land on an illusion".
  illusion: { banked: 853, population: 5463 },
  // Criterion 6: "1,318 of 5,463 adds (24.1%) carry no modifierAbility".
  unnamedAbility: { banked: 1318, population: 5463 },
  // Criterion 7: "80 of 173 motionControllerModifier events are self-applied".
  selfCastMotionController: { selfApplied: 80, total: 173 },
};

/** A measured figure, its frozen ROADMAP baseline, and whether the two disagree. `measured: null` means this run could not reach a number at all. */
interface ComparedFigure<T> {
  measured: T | null;
  roadmap: T;
  /** `null` only alongside `measured: null` — there is nothing to compare. */
  moved: boolean | null;
}

function compare<T extends object>(
  measured: T | null,
  roadmap: T,
): ComparedFigure<T> {
  if (measured === null) return { measured: null, roadmap, moved: null };
  const moved = (Object.keys(roadmap) as (keyof T)[]).some(
    (key) => measured[key] !== roadmap[key],
  );
  return { measured, roadmap, moved };
}

/**
 * Criterion 1's grid: every (ability, hero) pair on the full rectangle, and
 * how many of them carry ANY event at all — self, ally or enemy alike. This
 * is deliberately the Valve-shape reading (one cell per ability×hero,
 * regardless of which of the three relation blocks holds its data), matching
 * how the ROADMAP's own 443/1,050 figure counts a "cell".
 *
 * **Collapses by `abilityKey` before counting (07.1-06.2 Task 1).**
 * `matrix.rows` is now one row per (ability, CASTER) pair (criterion C-2 —
 * the record now names who applied an effect, not only who bore it), so two
 * heroes applying the same ability are two rows. This figure must keep
 * measuring ABILITIES, matching the ROADMAP's own baseline, which is why the
 * collapse below is explicit: it unions the bearer keys across every row
 * sharing an `abilityKey` (i.e. across every caster of that ability, across
 * all three relation blocks) before counting distinct abilities as `rows`
 * and distinct (ability, bearer) pairs as `cellsNonEmpty`. This is the exact
 * reconstruction of what a SINGLE pre-reshape row would have reported for
 * that ability — a bearer's cell existed there the moment ANY caster
 * contributed to it, which is what the union recovers.
 */
function computeGrid(matrix: AbilityMatrix): GridFigure {
  const bearersByAbility = new Map<string, Set<string>>();
  for (const row of matrix.rows) {
    const bearers = bearersByAbility.get(row.abilityKey) ?? new Set<string>();
    for (const block of [row.cells.self, row.cells.ally, row.cells.enemy]) {
      for (const bearerKey of Object.keys(block)) {
        bearers.add(bearerKey);
      }
    }
    bearersByAbility.set(row.abilityKey, bearers);
  }

  let cellsNonEmpty = 0;
  for (const bearers of bearersByAbility.values()) {
    cellsNonEmpty += bearers.size;
  }
  const rows = bearersByAbility.size;
  return {
    rows,
    heroColumns: matrix.heroIds.length,
    cellsNonEmpty,
    cellsTotal: rows * matrix.heroIds.length,
  };
}

/**
 * Criterion 2's self/ally/enemy split, summed across every row and hero
 * column — `AbilityMatrix` itself carries no top-level relation counter (only
 * the per-cell `count`), so this sums what the finder already classified
 * rather than reclassifying anything.
 *
 * **Invariant under 07.1-06.2 Task 1's row reshape — deliberately left
 * alone.** Summing every row's per-cell `count` gives the same total whether
 * those cells live in one row per ability or one row per (ability, caster)
 * pair: splitting a row never drops or duplicates a cell, it only regroups
 * which row a cell lives on. Do not "fix" this the way {@link computeGrid}
 * needed fixing — this function's own output was never wrong.
 */
function computeCasterRelation(matrix: AbilityMatrix): CasterRelationFigure {
  let self = 0;
  let ally = 0;
  let enemy = 0;
  for (const row of matrix.rows) {
    for (const heroId of matrix.heroIds) {
      const key = String(heroId);
      self += row.cells.self[key]?.count ?? 0;
      ally += row.cells.ally[key]?.count ?? 0;
      enemy += row.cells.enemy[key]?.count ?? 0;
    }
  }
  return {
    self,
    ally,
    enemy,
    noHeroSource: matrix.noSource.banked,
    population: matrix.population,
  };
}

/**
 * Criterion 7 — see the module comment for why this is a direct count over
 * the raw stream rather than a read of `summariseControlDurations`'s output.
 * Scoped to `add` events whose bearer is a rostered hero, matching exactly
 * the scope `disableKind`/`controlDurations.ts` already apply before
 * classifying a "motion" disable — never all three event kinds, which would
 * double-count a paired `remove` carrying the same flag.
 */
function computeSelfCastMotionController(
  modifiers: readonly {
    event: string;
    bearerHeroId?: number;
    sourceHeroId?: number;
    motionControllerModifier?: boolean;
  }[],
  heroIds: readonly number[],
): SelfCastFigure {
  const roster = new Set(heroIds);
  let total = 0;
  let selfApplied = 0;
  for (const event of modifiers) {
    if (event.event !== "add") continue;
    if (event.motionControllerModifier !== true) continue;
    if (event.bearerHeroId === undefined || !roster.has(event.bearerHeroId))
      continue;
    total += 1;
    if (event.sourceHeroId === event.bearerHeroId) selfApplied += 1;
  }
  return { selfApplied, total };
}

/** Valve's own wire team id for wild-neutral camps — the value STATE.md's 2026-09-05 measurement pins every `noSource` add's `sourceTeam` to on match `8978267656`. Never a player's own team, which is exactly what `playerTeamSource` below checks against. */
const WILD_NEUTRAL_TEAM = 4;

/** One distinct string with its occurrence count — the shared entry shape every `topCounts` distribution returns before a caller names its own field. */
interface NamedCount {
  name: string;
  count: number;
}

/** `topCounts`'s own return shape — top ten by count descending (name ascending on a tie), the summed remainder, and how many distinct names existed before truncation. Counting only: no division anywhere in this file. */
interface TopCountsResult {
  top: readonly NamedCount[];
  otherCount: number;
  distinct: number;
}

/**
 * The one shared truncate-and-remainder helper every composition below
 * calls, rather than writing the same sort-slice-sum four times. Reused
 * for the PRIMARY distribution of each hole (whose remainder is exposed as
 * that composition's own `otherCount`, asserted by this script's verify
 * command to reconcile with the hole's numerator) and again for each hole's
 * `topSourceUnits` — the same algorithm, on the same shape, whether or not
 * the caller chooses to expose its own remainder.
 */
function topCounts(values: readonly string[]): TopCountsResult {
  const counts = new Map<string, number>();
  for (const value of values) {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  const sorted = [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort(
      (a, b) =>
        b.count - a.count || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
    );
  const top = sorted.slice(0, 10);
  const otherCount = sorted
    .slice(10)
    .reduce((total, entry) => total + entry.count, 0);
  return { top, otherCount, distinct: sorted.length };
}

/**
 * `sourceDimension` (07.1-06.2 Task 1) — the payload consequence of naming
 * the caster: how many (ability, caster) rows the reshape produced, how that
 * compares to the ability×bearer rectangle {@link computeGrid} still
 * measures, and how many abilities have more than one caster at all. Sits
 * BESIDE `figures` and `composition`, following `composition`'s own
 * precedent (07.1-06 module comment): `figures` stays the frozen
 * criteria-versus-baseline comparison and gains no member here — this is a
 * NEW field, not a moved one — and `composition` is specifically the shape
 * of the two coverage HOLES, not the row shape of what DID classify.
 *
 * No division anywhere — plain integer counts and a top-ten-plus-remainder
 * distribution, on the SAME shared {@link topCounts} helper the two
 * compositions already use, fed one `abilityKey` string per ROW so each
 * count IS that ability's own caster count.
 */
interface SourceDimensionFigure {
  distinctAbilities: number;
  abilitySourceRows: number;
  abilityBearerPairs: number;
  abilitySourceBearerCells: number;
  abilitiesWithMultipleSources: number;
  /** How many abilities have how many casters — top ten by caster count descending, the rest summed into `otherCount`. Sums to `abilitySourceRows`. */
  sourceCountDistribution: {
    top: readonly { abilityKey: string; sourceCount: number }[];
    otherCount: number;
  };
}

function computeSourceDimension(matrix: AbilityMatrix): SourceDimensionFigure {
  // Reuses computeGrid's own ability-collapsed cellsNonEmpty as
  // `abilityBearerPairs` — the two figures must agree by construction, never
  // by two independent passes that could drift.
  const grid = computeGrid(matrix);
  // Fed one abilityKey PER ROW — one row is one caster after the reshape, so
  // each name's count here IS that ability's own distinct-caster count.
  const distribution = topCounts(matrix.rows.map((row) => row.abilityKey));

  let abilitySourceBearerCells = 0;
  const castersByAbility = new Map<string, Set<number>>();
  for (const row of matrix.rows) {
    // A given (bearer, caster) pair has exactly ONE structural relation
    // (`casterRelation` is a pure function of hero ids/teams), so a bearer
    // key never appears in more than one of a row's three blocks — summing
    // the three block sizes double-counts nothing.
    abilitySourceBearerCells +=
      Object.keys(row.cells.self).length +
      Object.keys(row.cells.ally).length +
      Object.keys(row.cells.enemy).length;
    const casters = castersByAbility.get(row.abilityKey) ?? new Set<number>();
    casters.add(row.sourceHeroId);
    castersByAbility.set(row.abilityKey, casters);
  }
  let abilitiesWithMultipleSources = 0;
  for (const casters of castersByAbility.values()) {
    if (casters.size > 1) abilitiesWithMultipleSources += 1;
  }

  return {
    distinctAbilities: distribution.distinct,
    abilitySourceRows: matrix.rows.length,
    abilityBearerPairs: grid.cellsNonEmpty,
    abilitySourceBearerCells,
    abilitiesWithMultipleSources,
    sourceCountDistribution: {
      top: distribution.top.map(({ name, count }) => ({
        abilityKey: name,
        sourceCount: count,
      })),
      otherCount: distribution.otherCount,
    },
  };
}

/** The composition of the `unnamed` hole (`modifierAbility === undefined`) — Task 1's reason to exist: a distribution to check the reworded coverage sentence's class claim against, instead of a memory of one. */
interface UnnamedComposition {
  topModifiers: readonly { modifier: string; count: number }[];
  otherCount: number;
  distinctModifiers: number;
  auraModifier: BankedFigure;
  topSourceUnits: readonly { sourceUnit: string; count: number }[];
}

/** The composition of the `noSource` hole (named ability, but no rostered `sourceHeroId`). */
interface NoSourceComposition {
  topAbilities: readonly { modifierAbility: string; count: number }[];
  otherCount: number;
  topSourceUnits: readonly { sourceUnit: string; count: number }[];
  sourceTeams: readonly { sourceTeam: number; count: number }[];
  sourceHeroIdAbsent: BankedFigure;
  playerTeamSource: number;
}

const UNMEASURED_COMPOSITION: { unnamed: null; noSource: null } = {
  unnamed: null,
  noSource: null,
};

/**
 * Scoped EXACTLY the way `summariseEffectMatrix` scopes its own
 * classification before it reaches the `unnamed` branch: `event === "add"`
 * only, `bearerHeroId` present and on the roster, illusions removed first.
 * Getting this scope wrong is how a composition stops summing to the
 * numerator it claims to explain — this script's own verify command asserts
 * the sum rather than trusting it.
 */
function unnamedSubset(
  modifiers: readonly DerivedModifierEvent[],
  roster: ReadonlySet<number>,
): DerivedModifierEvent[] {
  return modifiers.filter(
    (event) =>
      event.event === "add" &&
      event.bearerHeroId !== undefined &&
      roster.has(event.bearerHeroId) &&
      event.bearerIsIllusion !== true &&
      event.modifierAbility === undefined,
  );
}

/** Same scoping discipline as {@link unnamedSubset}, one branch further — a named `modifierAbility` whose `sourceHeroId` is absent or off-roster. */
function noSourceSubset(
  modifiers: readonly DerivedModifierEvent[],
  roster: ReadonlySet<number>,
): DerivedModifierEvent[] {
  return modifiers.filter(
    (event) =>
      event.event === "add" &&
      event.bearerHeroId !== undefined &&
      roster.has(event.bearerHeroId) &&
      event.bearerIsIllusion !== true &&
      event.modifierAbility !== undefined &&
      (event.sourceHeroId === undefined || !roster.has(event.sourceHeroId)),
  );
}

/**
 * `computeUnnamedComposition` — see the module comment. Reports raw wire
 * `modifier`/`sourceUnit` strings, never an invented unit taxonomy: there is
 * no unit-kind field on {@link DerivedModifierEvent}, and naming the CLASS a
 * distribution belongs to is the reader's job, on screen, over a distribution
 * he can check — `.claude/rules/analysis-quality.md`'s field-meaning rule.
 */
function computeUnnamedComposition(
  modifiers: readonly DerivedModifierEvent[],
  heroIds: readonly number[],
): UnnamedComposition {
  const roster = new Set(heroIds);
  const subset = unnamedSubset(modifiers, roster);
  const modifierCounts = topCounts(subset.map((event) => event.modifier));
  const sourceUnitCounts = topCounts(subset.map((event) => event.sourceUnit));
  const auraBanked = subset.filter(
    (event) => event.auraModifier === true,
  ).length;
  return {
    topModifiers: modifierCounts.top.map(({ name, count }) => ({
      modifier: name,
      count,
    })),
    otherCount: modifierCounts.otherCount,
    distinctModifiers: modifierCounts.distinct,
    auraModifier: { banked: auraBanked, population: subset.length },
    topSourceUnits: sourceUnitCounts.top.map(({ name, count }) => ({
      sourceUnit: name,
      count,
    })),
  };
}

/**
 * `computeNoSourceComposition` — see the module comment. `playerTeamSource`
 * is the field that keeps the deferred dominated/summoned-unit attribution
 * work honest (`.planning/STATE.md`'s founder ruling, item 4): it is emitted
 * every run, so the deferral announces itself the day it stops being zero,
 * rather than sitting as a claim in a document nobody re-checks.
 */
function computeNoSourceComposition(
  modifiers: readonly DerivedModifierEvent[],
  heroIds: readonly number[],
): NoSourceComposition {
  const roster = new Set(heroIds);
  const subset = noSourceSubset(modifiers, roster);
  const abilityCounts = topCounts(
    subset.map((event) => event.modifierAbility as string),
  );
  const sourceUnitCounts = topCounts(subset.map((event) => event.sourceUnit));
  const teamCounts = new Map<number, number>();
  for (const event of subset) {
    teamCounts.set(
      event.sourceTeam,
      (teamCounts.get(event.sourceTeam) ?? 0) + 1,
    );
  }
  const sourceTeams = [...teamCounts.entries()]
    .map(([sourceTeam, count]) => ({ sourceTeam, count }))
    .sort((a, b) => b.count - a.count || a.sourceTeam - b.sourceTeam);
  const sourceHeroIdAbsentBanked = subset.filter(
    (event) => event.sourceHeroId === undefined,
  ).length;
  const playerTeamSource = subset.filter(
    (event) => event.sourceTeam !== WILD_NEUTRAL_TEAM,
  ).length;
  return {
    topAbilities: abilityCounts.top.map(({ name, count }) => ({
      modifierAbility: name,
      count,
    })),
    otherCount: abilityCounts.otherCount,
    topSourceUnits: sourceUnitCounts.top.map(({ name, count }) => ({
      sourceUnit: name,
      count,
    })),
    sourceTeams,
    sourceHeroIdAbsent: {
      banked: sourceHeroIdAbsentBanked,
      population: subset.length,
    },
    playerTeamSource,
  };
}

/** `matchRecordLedger.ts`'s own helper, restated here — a third real duplication has not appeared yet to justify sharing it. */
function isConnectionRefused(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const code = (error as { code?: unknown }).code;
  if (code === "ECONNREFUSED") return true;
  const message = (error as { message?: unknown }).message;
  return typeof message === "string" && message.includes("ECONNREFUSED");
}

/** `replayStreams.ts`'s own helper, restated here for the same reason. `null` in the column becomes the manifest-attempted-but-empty array, or `undefined` when the row predates this stream entirely. */
function presentOrUndefined(
  key: DerivedStreamKey,
  column: unknown,
  manifest: StreamManifest | undefined,
): unknown {
  if (Array.isArray(column)) return column;
  return manifest?.streams.includes(key) ? [] : undefined;
}

type CoverageStatus =
  | "ok"
  | "db-unreachable"
  | "no-match"
  | "no-derived-row"
  | "no-modifier-stream";

interface CoverageArtifact {
  $comment: string;
  command: string;
  match: number;
  measuredAt: string;
  status: CoverageStatus;
  /** Present only when `status !== "ok"` — the human-readable reason, never invented. */
  note: string | null;
  /** Present only when `status === "db-unreachable"`. */
  refusal: { reason: string; retryCommand: string } | null;
  parserVersion: string | null;
  isCurrentParser: boolean | null;
  figures: {
    grid: ComparedFigure<GridFigure>;
    casterRelation: ComparedFigure<CasterRelationFigure>;
    typedFlag: ComparedFigure<BankedFigure>;
    illusion: ComparedFigure<BankedFigure>;
    unnamedAbility: ComparedFigure<BankedFigure>;
    selfCastMotionController: ComparedFigure<SelfCastFigure>;
  };
  /** Beside `figures`, never inside it — see the module comment. `null` on every non-`ok` status, on {@link UNMEASURED_COMPOSITION}'s own terms. */
  composition: {
    unnamed: UnnamedComposition | null;
    noSource: NoSourceComposition | null;
  };
  /** Beside `figures` and `composition`, never inside either — see {@link SourceDimensionFigure}'s own doc comment. `null` on every non-`ok` status, matching `composition`'s own behaviour. */
  sourceDimension: SourceDimensionFigure | null;
}

const UNMEASURED_FIGURES: CoverageArtifact["figures"] = {
  grid: compare(null, ROADMAP_BASELINE.grid),
  casterRelation: compare(null, ROADMAP_BASELINE.casterRelation),
  typedFlag: compare(null, ROADMAP_BASELINE.typedFlag),
  illusion: compare(null, ROADMAP_BASELINE.illusion),
  unnamedAbility: compare(null, ROADMAP_BASELINE.unnamedAbility),
  selfCastMotionController: compare(
    null,
    ROADMAP_BASELINE.selfCastMotionController,
  ),
};

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

async function main(): Promise<number> {
  const { values } = parseArgs({
    args: process.argv.slice(2).filter((arg) => arg !== "--"),
    options: {
      match: { type: "string" },
      out: { type: "string" },
    },
  });

  const matchId = Number(values.match ?? EXEMPLAR_MATCH_ID);
  if (!Number.isSafeInteger(matchId) || matchId <= 0) {
    fail("usage: pnpm effect-matrix:coverage -- --match <matchId>");
  }

  const command = `pnpm effect-matrix:coverage -- --match ${matchId}`;
  const here = dirname(fileURLToPath(import.meta.url));
  const repoRoot = join(here, "../../../..");
  const outPath =
    values.out !== undefined
      ? resolve(process.cwd(), values.out)
      : join(
          repoRoot,
          "docs/generated",
          `effect-matrix-coverage-${matchId}.json`,
        );

  const writeArtifact = (
    partial: Omit<
      CoverageArtifact,
      "$comment" | "command" | "match" | "measuredAt"
    >,
  ): void => {
    const artifact: CoverageArtifact = {
      $comment:
        "Generated by `pnpm effect-matrix:coverage -- --match <matchId>` — " +
        "see apps/api/src/scripts/effectMatrixCoverage.ts. Do not hand-edit.",
      command,
      match: matchId,
      measuredAt: new Date().toISOString(),
      ...partial,
    };
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, `${JSON.stringify(artifact, null, 2)}\n`);
    console.log(`wrote ${outPath} (status: ${artifact.status})`);
  };

  loadEnvFiles();
  const env = loadEnv(process.env);
  if (env.DATABASE_URL === undefined) {
    const retryCommand = command;
    writeArtifact({
      status: "db-unreachable",
      note: "DATABASE_URL is not set — the banked rows live there.",
      refusal: { reason: "DATABASE_URL is not set", retryCommand },
      parserVersion: null,
      isCurrentParser: null,
      figures: UNMEASURED_FIGURES,
      composition: UNMEASURED_COMPOSITION,
      sourceDimension: null,
    });
    return 0;
  }

  const db = createDb(env.DATABASE_URL);
  try {
    const cache = createPostgresVendorCache(db);
    const cached = await cache.getMatch(matchId);
    if (cached === undefined || cached === null) {
      writeArtifact({
        status: "no-match",
        note: `match ${matchId} is not in the vendor cache.`,
        refusal: null,
        parserVersion: null,
        isCurrentParser: null,
        figures: UNMEASURED_FIGURES,
        composition: UNMEASURED_COMPOSITION,
        sourceDimension: null,
      });
      return 0;
    }
    const match = mapStratzMatch(cached);
    const heroIds = match.players.map((player) => player.heroId);

    // One lean, per-column select — never the full-row `derivedPayload()`
    // join. See the module comment above for why.
    const rows = await db
      .select({
        parserVersion: matchReplayDerived.parserVersion,
        streamManifest: matchReplayDerived.streamManifest,
        modifiers: matchReplayDerived.modifiers,
      })
      .from(matchReplayDerived)
      .where(eq(matchReplayDerived.matchId, matchId))
      .limit(1);
    const row = rows[0];
    if (row === undefined) {
      writeArtifact({
        status: "no-derived-row",
        note: `match ${matchId} has no derived replay row.`,
        refusal: null,
        parserVersion: null,
        isCurrentParser: null,
        figures: UNMEASURED_FIGURES,
        composition: UNMEASURED_COMPOSITION,
        sourceDimension: null,
      });
      return 0;
    }

    const manifest = readStreamManifest(row.streamManifest);
    const modifiers = readDerivedModifiers(
      { modifiers: presentOrUndefined("modifiers", row.modifiers, manifest) },
      matchId,
    );
    if (modifiers === undefined) {
      writeArtifact({
        status: "no-modifier-stream",
        note:
          `match ${matchId} carries no modifiers stream on this row. ` +
          "If its .dem is still on disk, pnpm replay:reparse-local fixes that.",
        refusal: null,
        parserVersion: row.parserVersion,
        isCurrentParser: row.parserVersion === PARSER_VERSION,
        figures: UNMEASURED_FIGURES,
        composition: UNMEASURED_COMPOSITION,
        sourceDimension: null,
      });
      return 0;
    }

    // No window — this run answers for the WHOLE match, matching the
    // ROADMAP baseline's own scope (criterion 8's window slider is a
    // separate, orthogonal reading, verified live in Task 2/3, not here).
    const matrix = summariseEffectMatrix(modifiers, heroIds);

    writeArtifact({
      status: "ok",
      note: null,
      refusal: null,
      parserVersion: row.parserVersion,
      isCurrentParser: row.parserVersion === PARSER_VERSION,
      figures: {
        grid: compare(computeGrid(matrix), ROADMAP_BASELINE.grid),
        casterRelation: compare(
          computeCasterRelation(matrix),
          ROADMAP_BASELINE.casterRelation,
        ),
        typedFlag: compare(
          {
            banked: matrix.typedFlag.banked,
            population: matrix.typedFlag.population,
          },
          ROADMAP_BASELINE.typedFlag,
        ),
        illusion: compare(
          {
            banked: matrix.illusion.banked,
            population: matrix.illusion.population,
          },
          ROADMAP_BASELINE.illusion,
        ),
        unnamedAbility: compare(
          {
            banked: matrix.unnamed.banked,
            population: matrix.unnamed.population,
          },
          ROADMAP_BASELINE.unnamedAbility,
        ),
        selfCastMotionController: compare(
          computeSelfCastMotionController(modifiers, heroIds),
          ROADMAP_BASELINE.selfCastMotionController,
        ),
      },
      composition: {
        unnamed: computeUnnamedComposition(modifiers, heroIds),
        noSource: computeNoSourceComposition(modifiers, heroIds),
      },
      sourceDimension: computeSourceDimension(matrix),
    });
    return 0;
  } catch (error) {
    if (isConnectionRefused(error)) {
      writeArtifact({
        status: "db-unreachable",
        note: `Postgres refused the connection at ${env.DATABASE_URL}.`,
        refusal: {
          reason: error instanceof Error ? error.message : String(error),
          retryCommand: "docker compose up -d postgres && " + command,
        },
        parserVersion: null,
        isCurrentParser: null,
        figures: UNMEASURED_FIGURES,
        composition: UNMEASURED_COMPOSITION,
        sourceDimension: null,
      });
      return 0;
    }
    throw error;
  } finally {
    await db.$client.end();
  }
}

const code = await main();
process.exit(code);
