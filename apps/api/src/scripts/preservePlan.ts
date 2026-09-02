import { existsSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

import { eq, sql } from "drizzle-orm";

import { assessDataBudget, formatBytes, GIGABYTE } from "../corpus/dataBudget";
import { measureDataUsage } from "../corpus/measureDataUsage";
import { PARSER_VERSION } from "../corpus/replayParse";
import { REPLAY_WINDOW_DAYS } from "../corpus/replayPlan";
import { createDb } from "../db";
import { matchReplayDerived, matches } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";
import {
  ENTITY_ARTIFACT_BYTE_BOUND,
  entitiesArtifactPath,
} from "./replayInventory";

/**
 * ```
 * pnpm replay:preserve-plan [-- --json]
 * ```
 *
 * D-05, Task 2 (01.5-01) — prices the ONE preservation pass over the
 * in-window matches whose `.dem` was deleted before D-05 landed, BEFORE a
 * single byte of that pass moves. **Read-only, 0 vendor calls,
 * structurally**: this file opens no vendor client (no import from
 * `@dotacoach/dota-client`, no `fetch`) and holds no writer — it reads
 * `match_replay_derived` and `matches`, and `docs/generated/replay-inventory-
 * entities.json`'s byte size, and nothing else.
 *
 * The window predicate is the SAME one `pnpm replay:horizon`
 * (`replayHorizon.ts`) uses — `REPLAY_WINDOW_DAYS` from `replayPlan.ts`,
 * oldest-first by `matches.raw->>'startDateTime'` — duplicated here rather
 * than imported because `replay:horizon` is cohort-scoped and this report is
 * not, but the PREDICATE itself must never disagree between the two tools.
 *
 * The pass's own queue is matches carrying a chosen TARGET `PARSER_VERSION`'s
 * derived row — CONTEXT.md's own "matches carrying the current
 * PARSER_VERSION" figure at the moment this file was written — because those
 * are already correctly parsed and a re-download is pure preservation, no
 * reparse required. A match carrying only an OLDER version's row is reported
 * separately (`staleRows` below), never folded into the queue or either
 * gate: re-downloading it alone would not clear its staleness, so it is not
 * this pass's job.
 *
 * **The target version is NEVER the live `PARSER_VERSION` import by
 * default.** That was this file's own bug (found executing 01.5-05): a
 * later plan in the SAME phase (01.5-03, 01.5-04) bumps `PARSER_VERSION` as
 * part of ITS OWN work, which silently re-points this pre-flight at a door
 * with zero banked rows the moment it runs — reporting "0 of 0" even though
 * 114 real matches sit banked one version behind, still inside the window,
 * still exactly what this pass exists to preserve. A criterion keyed off a
 * constant this phase's own later plans mutate destroys itself. The default
 * is instead computed FROM THE DATA (`pickDefaultParserVersion` — the
 * version with the most banked rows), and an operator who wants a specific
 * door can name it explicitly with `--parser-version <version>`, which this
 * file's own regression tests exercise directly against that 2026-09-02
 * bug shape.
 *
 * Answers, and refuses (non-zero exit) if either gate fails:
 *   1. the id list, oldest first, of in-window matches carrying the TARGET
 *      `PARSER_VERSION`'s derived row — the pass's own queue, printed as a
 *      pair with its denominator (in-window / total carrying that version's
 *      row, any window state);
 *   2. the disk price against `DOTACOACH_DATA_BUDGET_GB` (gate);
 *   3. the entity-artifact headroom against `ENTITY_ARTIFACT_BYTE_BOUND`
 *      (gate) — a HALT discovered at match 60 mid-pass is 01.3-15's failure
 *      shape with a different cause;
 *   4. the wall-clock price, sequential, never parallel;
 *   5. the staleness caveat — a SEPARATE, wider count of in-window rows on
 *      an OLDER `PARSER_VERSION`, not part of the pass's queue, with its
 *      own known bias named rather than quoted clean (STATE.md, the
 *      2026-08-29 `PARSER_VERSION` bump).
 *
 * Run BEFORE the preservation pass (Wave 3 of this phase) — never before
 * 01.5-01, 01.5-03 and 01.5-04 have all landed (this plan's own
 * `must_haves.prohibitions`).
 *
 * ```
 * pnpm replay:preserve-plan -- --json --parser-version 2026-08-29.stream-column-mapping
 * ```
 *
 * `--parser-version <version>` names the door explicitly — the ONLY way to
 * get a stable target across a multi-batch pass (01.5-05 Task 2's own
 * pre-flight-before-every-batch loop): as batches land, rows migrate from
 * the old door to the new one, and an auto-picked "most populated" default
 * would eventually flip mid-pass. Omit the flag for a one-off report, where
 * the auto-picked default (the version with the most banked rows today) is
 * the reasonable answer.
 */

/**
 * `.dem.bz2` size — CLAUDE.md's `pnpm replay:acquire` block and
 * `docs/RUNBOOK.md` § step 3 both state ~56 MB/match. Restated here as a
 * PRICE MULTIPLIER only, never re-measured — this script prices a pass that
 * has not run yet, on matches nobody has re-downloaded.
 */
const BYTES_PER_MATCH = 56 * 1024 * 1024;

/**
 * Sequential transfer time per match — the RUNBOOK's own planning figure
 * (~10 min/match), restated rather than re-derived. `pnpm replay:horizon`
 * prints a NARROWER measured range (28.6-64.2 s/match, this phase's own
 * runs) for a report about matches already queued; this script deliberately
 * keeps the wider planning estimate because it is pricing a pass over
 * matches nobody has attempted yet.
 */
const MINUTES_PER_MATCH = 10;

/**
 * The entity-artifact gate fires BEFORE the bound itself. A pass that merges
 * `inWindow` more replays through `writeEntityArtifactChecked` and HALTS at
 * match 60 mid-run is 01.3-15's failure shape with a different cause — Task
 * 2's own `<action>` names this as the thing a pre-flight must refuse
 * before it starts, not discover partway through.
 */
const ENTITY_ARTIFACT_HEADROOM_FRACTION = 0.8;

export interface PreservePlanRow {
  matchId: number;
  /** Epoch seconds — `matches.raw->>'startDateTime'`. */
  startDateTime: number;
  /** `null` means a row banked before the column existed (never a re-parse trigger on its own). */
  parserVersion: string | null;
}

export interface PreservePlanReport {
  /** The door this report priced — either `--parser-version` or the auto-picked default. See `buildPreservePlan`'s own doc comment for why this is never silently the live `PARSER_VERSION` import. */
  parserVersion: string;
  /**
   * Matches carrying `parserVersion`'s derived row, any window
   * state — CONTEXT.md's own "matches carrying the current PARSER_VERSION"
   * row at the time this file was written. This, not the whole corpus, is
   * the pass's target: these are already correctly parsed, so re-downloading
   * them is pure preservation — no reparse required to make the `.dem`
   * useful.
   */
  population: number;
  /** Subset of `population` still inside the retention window — the pass's actual queue size. */
  inWindow: number;
  /** In-window match ids carrying the current `PARSER_VERSION`, oldest first — the pass's own queue. */
  matchIds: number[];
  /**
   * In-window matches carrying a derived row on an OLDER `PARSER_VERSION` —
   * a SEPARATE, wider count than `population`/`inWindow`, informational only
   * (not queued by this pass, not gated). STATE.md's own 2026-08-29 note
   * records the `PARSER_VERSION` bump as having inflated this figure by
   * re-flagging previously-healthy rows as stale.
   */
  staleRows: number;
  projectedBytes: number;
  usedBytes: number;
  budgetBytes: number;
  projectedUsedBytes: number;
  diskGateFailed: boolean;
  entityArtifactBytes: number;
  entityArtifactBound: number;
  entityGateFailed: boolean;
  projectedHours: number;
}

/**
 * The default door when the operator does not name one with
 * `--parser-version`. Two-step, in this order:
 *
 * 1. **Prefer `opts.preferredVersion` (the live `PARSER_VERSION` import) IF
 *    it carries at least one IN-WINDOW row.** This is the ordinary case —
 *    nothing has bumped the constant past the corpus yet — and keeps the
 *    tool's un-flagged behaviour unchanged for it.
 * 2. **Otherwise, fall back to the version with the most IN-WINDOW rows** —
 *    never overall population. Deliberately narrower than "most rows ever
 *    banked": this repo's corpus carries thousands of rows on ancient,
 *    long-expired parser versions (measured 2026-09-02: 426 rows on a
 *    2026-08-09 version, the single largest population in the whole table),
 *    and an overall-population default would recommend pricing a pass
 *    against a door where EVERY row already left ADR-0013's window and
 *    cannot be preserved at all. In-window population is what is actually
 *    actionable today.
 *
 * Nulls are excluded from candidacy (a row banked before the column existed
 * is never a door). A genuine tie breaks toward the lexicographically
 * GREATEST version string, since this repo's `PARSER_VERSION` values are
 * date-prefixed (`2026-09-01.message-layer`), so lexicographic order is
 * chronological order and the newer door wins a tie rather than depending
 * on `Map` iteration order.
 *
 * Deliberately data-derived, never blindly the live `PARSER_VERSION` import
 * — that was this file's own bug (found executing 01.5-05): a later plan in
 * the SAME phase bumps the constant as part of its own unrelated work,
 * which silently re-points this pre-flight at a door with zero IN-WINDOW
 * rows the moment it runs. Returns `undefined` only when no row (of any
 * version) is in-window — the caller falls back to the live constant in
 * that degenerate case, where the population is 0 regardless of which
 * string is used.
 */
export function pickDefaultParserVersion(
  rows: readonly PreservePlanRow[],
  opts?: {
    preferredVersion?: string;
    nowSeconds?: number;
    windowDays?: number;
  },
): string | undefined {
  const nowSeconds = opts?.nowSeconds ?? Math.floor(Date.now() / 1000);
  const windowDays = opts?.windowDays ?? REPLAY_WINDOW_DAYS;
  const since = nowSeconds - windowDays * 24 * 60 * 60;

  const inWindowCounts = new Map<string, number>();
  for (const row of rows) {
    if (row.parserVersion === null) continue;
    if (row.startDateTime < since) continue;
    inWindowCounts.set(
      row.parserVersion,
      (inWindowCounts.get(row.parserVersion) ?? 0) + 1,
    );
  }

  if (
    opts?.preferredVersion !== undefined &&
    (inWindowCounts.get(opts.preferredVersion) ?? 0) > 0
  ) {
    return opts.preferredVersion;
  }

  let best: string | undefined;
  let bestCount = -1;
  for (const [version, count] of inWindowCounts) {
    const isNewLeader = count > bestCount;
    const isTieBreakWinner =
      count === bestCount && best !== undefined && version > best;
    if (isNewLeader || isTieBreakWinner) {
      best = version;
      bestCount = count;
    }
  }
  return best;
}

/**
 * Pure — no Postgres, no filesystem. Every measured quantity (rows, disk
 * usage, artifact size) is INJECTED so the unit tests never touch either.
 *
 * `rows` carries EVERY match with a derived row, any `PARSER_VERSION` — ONE
 * query backs both halves of the report: the `params.parserVersion` subset
 * becomes `population`/`inWindow`/`matchIds` (the pass's queue), and the
 * in-window complement becomes `staleRows` (informational — see its own doc
 * comment). The caller chooses `params.parserVersion` — see
 * `pickDefaultParserVersion` for the recommended default; this function
 * itself takes whatever string it is given and never reads the live
 * `PARSER_VERSION` constant.
 */
export function buildPreservePlan(params: {
  rows: readonly PreservePlanRow[];
  nowSeconds: number;
  windowDays: number;
  parserVersion: string;
  usedBytes: number;
  budgetBytes: number;
  entityArtifactBytes: number;
  entityArtifactBound: number;
  bytesPerMatch?: number;
  minutesPerMatch?: number;
  headroomFraction?: number;
}): PreservePlanReport {
  const bytesPerMatch = params.bytesPerMatch ?? BYTES_PER_MATCH;
  const minutesPerMatch = params.minutesPerMatch ?? MINUTES_PER_MATCH;
  const headroomFraction =
    params.headroomFraction ?? ENTITY_ARTIFACT_HEADROOM_FRACTION;

  const since = params.nowSeconds - params.windowDays * 24 * 60 * 60;

  const currentVersionRows = params.rows.filter(
    (row) => row.parserVersion === params.parserVersion,
  );
  const population = currentVersionRows.length;

  // Oldest first (ADR-0013): the match nearest the retention edge is the one
  // a stopped run loses forever — same order `replay:horizon` prints its own
  // queue in.
  const inWindowRows = currentVersionRows
    .filter((row) => row.startDateTime >= since)
    .sort((a, b) => a.startDateTime - b.startDateTime || a.matchId - b.matchId);

  const matchIds = inWindowRows.map((row) => row.matchId);
  const inWindow = matchIds.length;

  // A SEPARATE population from `population`/`inWindow` above — every
  // in-window row on an OLDER parser version, never counted toward the
  // pass's own queue or either gate.
  const staleRows = params.rows.filter(
    (row) =>
      row.parserVersion !== params.parserVersion && row.startDateTime >= since,
  ).length;

  const projectedBytes = inWindow * bytesPerMatch;
  const projectedUsedBytes = params.usedBytes + projectedBytes;
  const diskGateFailed = projectedUsedBytes > params.budgetBytes;

  const entityGateFailed =
    params.entityArtifactBytes > params.entityArtifactBound * headroomFraction;

  const projectedHours = (inWindow * minutesPerMatch) / 60;

  return {
    parserVersion: params.parserVersion,
    population,
    inWindow,
    matchIds,
    staleRows,
    projectedBytes,
    usedBytes: params.usedBytes,
    budgetBytes: params.budgetBytes,
    projectedUsedBytes,
    diskGateFailed,
    entityArtifactBytes: params.entityArtifactBytes,
    entityArtifactBound: params.entityArtifactBound,
    entityGateFailed,
    projectedHours,
  };
}

/** `"3 of 10"` — never divides, so an empty population renders `"0 of 0"` rather than throwing. */
export function formatPair(numerator: number, denominator: number): string {
  return `${numerator.toLocaleString("en-US")} of ${denominator.toLocaleString("en-US")}`;
}

function printReport(report: PreservePlanReport): void {
  console.log(
    `preservation-pass queue — ${formatPair(report.inWindow, report.population)} matches ` +
      `carrying "${report.parserVersion}"'s derived row are still inside the ` +
      `${REPLAY_WINDOW_DAYS}-day window (ADR-0013), the same predicate \`pnpm replay:horizon\` uses.` +
      (report.parserVersion === PARSER_VERSION
        ? ""
        : ` (the live PARSER_VERSION is "${PARSER_VERSION}" — different; pass ` +
          `--parser-version ${PARSER_VERSION} explicitly if that door is what you meant to price.)`) +
      "\n",
  );
  console.log("oldest first:");
  const shown = report.matchIds.slice(0, 10);
  console.log(
    `  ${shown.join(", ")}${report.matchIds.length > shown.length ? ` … +${report.matchIds.length - shown.length} more` : ""}`,
  );

  console.log(
    `\ndisk price: ${formatBytes(report.projectedBytes)} projected (${report.inWindow} × ~56 MB) ` +
      `against ${formatBytes(report.usedBytes)} used today of ${formatBytes(report.budgetBytes)} ` +
      `(\`DOTACOACH_DATA_BUDGET_GB\`) — projected total ${formatBytes(report.projectedUsedBytes)}.` +
      (report.diskGateFailed
        ? " REFUSED — projected usage exceeds the cap; the pass would refuse partway through."
        : ""),
  );

  const entityPercent = (
    (report.entityArtifactBytes / report.entityArtifactBound) *
    100
  ).toFixed(1);
  console.log(
    `\nentity-artifact headroom: ${formatBytes(report.entityArtifactBytes)} of ` +
      `${formatBytes(report.entityArtifactBound)} bound (${entityPercent}%).` +
      (report.entityGateFailed
        ? ` REFUSED — already over the ${ENTITY_ARTIFACT_HEADROOM_FRACTION * 100}% headroom line; ` +
          `${report.inWindow} more merges through writeEntityArtifactChecked risk a HALT mid-pass ` +
          "(01.3-15's failure shape, different cause)."
        : ""),
  );

  console.log(
    `\nwall-clock price: ~${report.projectedHours.toFixed(1)} hours ` +
      `(${report.inWindow} × ~${MINUTES_PER_MATCH} min) — sequential, never parallel.`,
  );

  console.log(
    `\nstaleness (informational, not queued by this pass): ${report.staleRows.toLocaleString("en-US")} ` +
      `additional in-window rows carry a DIFFERENT parser version than "${report.parserVersion}" ` +
      `(the door this report priced) — separate from the ${report.inWindow} queued above. STATE.md ` +
      "records the 2026-08-29 PARSER_VERSION bump (2026-08-29.stream-column-mapping) as having " +
      "INFLATED this figure by re-flagging previously-healthy rows as stale — read this count with " +
      "that bias, never quote it clean.",
  );

  if (report.diskGateFailed || report.entityGateFailed) {
    console.log(
      "\n⚠ REFUSED — at least one gate failed above. Nothing was downloaded (this tool never downloads).",
    );
  }
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

/**
 * All I/O (env, Postgres, filesystem stat) lives inside `main()`, invoked
 * only under the `isMainModule` guard below — never at module load. That is
 * what lets `preservePlan.test.ts` import `buildPreservePlan`/`formatPair`
 * without opening a database connection (Task 2's own instruction: "do not
 * touch Postgres in the unit test").
 */
async function main(): Promise<number> {
  const { values } = parseArgs({
    args: process.argv.slice(2).filter((arg) => arg !== "--"),
    options: {
      json: { type: "boolean" },
      "parser-version": { type: "string" },
    },
  });
  const asJson = values.json === true;
  const explicitParserVersion = values["parser-version"];

  loadEnvFiles();
  const env = loadEnv();
  if (env.DATABASE_URL === undefined) {
    fail("DATABASE_URL is not set — the corpus and derived tables live there");
  }

  const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
  const db = createDb(env.DATABASE_URL!);

  try {
    const rows = await db
      .select({
        matchId: matchReplayDerived.matchId,
        startDateTime: sql<string>`(${matches.raw}->>'startDateTime')::bigint`,
        parserVersion: matchReplayDerived.parserVersion,
      })
      .from(matchReplayDerived)
      .innerJoin(matches, eq(matchReplayDerived.matchId, matches.matchId));

    const planRows: PreservePlanRow[] = rows.map((row) => ({
      matchId: row.matchId,
      startDateTime: Number(row.startDateTime),
      parserVersion: row.parserVersion,
    }));

    const usage = assessDataBudget(
      env.DOTACOACH_DATA_BUDGET_GB * GIGABYTE,
      await measureDataUsage(db, { repoRoot }),
    );

    const entityArtifactBytes = existsSync(entitiesArtifactPath)
      ? statSync(entitiesArtifactPath).size
      : 0;

    const nowSeconds = Math.floor(Date.now() / 1000);

    // Prefer the live PARSER_VERSION when it has in-window rows (the
    // ordinary case, unchanged behaviour); fall back to the most-populated
    // IN-WINDOW door otherwise — see pickDefaultParserVersion's own doc
    // comment for why this is never "most rows ever banked" (the 2026-09-02
    // bug this fixes) and never blindly the live constant either (that bug's
    // own root cause). Falls back to the live constant only in the truly
    // degenerate case where NO row of any version is in-window — population
    // is 0 either way there, so the choice is inert.
    const targetParserVersion =
      explicitParserVersion ??
      pickDefaultParserVersion(planRows, {
        preferredVersion: PARSER_VERSION,
        nowSeconds,
        windowDays: REPLAY_WINDOW_DAYS,
      }) ??
      PARSER_VERSION;

    const report = buildPreservePlan({
      rows: planRows,
      nowSeconds,
      windowDays: REPLAY_WINDOW_DAYS,
      parserVersion: targetParserVersion,
      usedBytes: usage.usedBytes,
      budgetBytes: usage.capBytes,
      entityArtifactBytes,
      entityArtifactBound: ENTITY_ARTIFACT_BYTE_BOUND,
    });

    if (asJson) {
      console.log(JSON.stringify(report));
    } else {
      printReport(report);
    }

    return report.diskGateFailed || report.entityGateFailed ? 1 : 0;
  } finally {
    await db.$client.end();
  }
}

const isMainModule =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMainModule) {
  const code = await main();
  process.exit(code);
}
