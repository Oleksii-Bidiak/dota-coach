import { existsSync } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

import { sql } from "drizzle-orm";

import {
  mergeCombatLogObservation,
  renderCombatLogInventory,
  renderInventoryIndex,
  type CensusDocument,
  type CombatLogInventory,
  type InventoryColumnSet,
  type InventoryLayerCounts,
  type ObservedColumn,
} from "../corpus/inventoryMerge";
import { formatCoveragePair } from "../corpus/streamManifest";
import { createDb } from "../db";
import { matchReplayDerived } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * ```
 * pnpm replay:inventory                 # re-render from accumulated state
 * pnpm replay:inventory -- --summary    # print the headline, write nothing
 * ```
 *
 * The re-render door and the summary door for LAYER 1 of the accumulating
 * replay inventory (Task 4, 01.3-10, D-01/D-02/D-05). **0 vendor calls.**
 * The accumulation itself needs no command — `createInventoryObserver`
 * below is what `replayReparseLocal.ts` and `replayAcquire.ts` fold onto
 * their own parses, so a replay walked by EITHER door contributes with no
 * second command anybody has to remember (D-10).
 *
 * `pnpm replay:inventory` re-renders `docs/generated/replay-inventory-combatlog.json`
 * from the accumulated observations ALREADY in it, against the CURRENT
 * `contract.json` § `reads` — the door that makes the `read` column follow
 * a contract change without a re-parse. It merges nothing and needs no
 * replay. **What it deliberately CANNOT refresh: `declared` travels with a
 * census**, so a manta bump is invisible here until something parses —
 * which is precisely the hole Plan 13's static CI leg is written to cover,
 * and naming it here is better than implying this re-render is complete.
 */

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, "../../../..");
const artifactPath = join(
  repoRoot,
  "docs/generated/replay-inventory-combatlog.json",
);
const indexPath = join(repoRoot, "docs/generated/replay-inventory-index.json");
const contractPath = join(repoRoot, "services/replay-parser/contract.json");

interface ContractReadsShape {
  reads?: { combatLogTypes?: string[]; wireFields?: string[] };
}

async function readContractReads(): Promise<InventoryColumnSet> {
  const contract = JSON.parse(
    await readFile(contractPath, "utf8"),
  ) as ContractReadsShape;
  return {
    types: contract.reads?.combatLogTypes ?? [],
    fields: contract.reads?.wireFields ?? [],
  };
}

async function readArtifactIfPresent(): Promise<
  CombatLogInventory | undefined
> {
  if (!existsSync(artifactPath)) return undefined;
  return JSON.parse(await readFile(artifactPath, "utf8")) as CombatLogInventory;
}

/**
 * The rendered artifact stores `declared`/`observed`/`read` PER NAME; this
 * strips it back to the bare accumulation `mergeCombatLogObservation` and
 * `renderCombatLogInventory` operate on. `declared`/`read` are recomputed
 * on every render (the merge module's own rule 4), so nothing is lost by
 * discarding them here — they are regenerated from the arguments passed to
 * `renderCombatLogInventory` immediately after.
 */
function accumulatedFromArtifact(
  artifact: CombatLogInventory | undefined,
): ObservedColumn {
  if (artifact === undefined) return { replays: [], types: {}, fields: {} };
  const types: ObservedColumn["types"] = {};
  for (const [name, entry] of Object.entries(artifact.types)) {
    if (entry.observed !== null)
      types[name] = { byBuild: entry.observed.byBuild };
  }
  const fields: ObservedColumn["fields"] = {};
  for (const [name, entry] of Object.entries(artifact.fields)) {
    if (entry.observed !== null)
      fields[name] = { byBuild: entry.observed.byBuild };
  }
  return { replays: artifact.observed.replays, types, fields };
}

/** Every declared name carried by the artifact's LAST render (D-16's own comment on what a re-render cannot refresh). */
function declaredFromArtifact(
  artifact: CombatLogInventory,
): InventoryColumnSet {
  return {
    types: Object.entries(artifact.types)
      .filter(([, entry]) => entry.declared)
      .map(([name]) => name),
    fields: Object.entries(artifact.fields)
      .filter(([, entry]) => entry.declared)
      .map(([name]) => name),
  };
}

function countsOf(rendered: CombatLogInventory): InventoryLayerCounts {
  const types = Object.values(rendered.types);
  const fields = Object.values(rendered.fields);
  return {
    declaredTypes: types.filter((e) => e.declared).length,
    observedTypes: types.filter((e) => e.observed !== null).length,
    readTypes: types.filter((e) => e.read).length,
    declaredFields: fields.filter((e) => e.declared).length,
    observedFields: fields.filter((e) => e.observed !== null).length,
    readFields: fields.filter((e) => e.read).length,
  };
}

/**
 * Written to a sibling temp path and renamed — the artifact is committed to
 * git, and an interrupted acquisition run must not leave a truncated JSON
 * where the inventory used to be.
 */
async function writeJSONAtomic(path: string, value: unknown): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const tmp = `${path}.tmp-${process.pid}`;
  await writeFile(tmp, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  await rename(tmp, path);
}

function todayUTC(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * createInventoryObserver builds the `observeCensus` callback both parse
 * call sites (`replayReparseLocal.ts`, `replayAcquire.ts`) hand to
 * `createGoReplayParser`'s fifth argument. Reads the artifact, merges,
 * renders, re-renders the index, writes both atomically.
 *
 * **Sequential parses only — no lock is taken, and none is needed.** Both
 * call sites parse one replay at a time in a plain loop; nothing in this
 * repo runs two parses concurrently against the same artifact.
 */
export function createInventoryObserver({
  today = todayUTC,
  log = () => {},
}: {
  today?: () => string;
  log?: (message: string) => void;
} = {}): (census: unknown, demPath: string) => Promise<void> {
  return async (census, demPath) => {
    const doc = census as CensusDocument;
    const existing = await readArtifactIfPresent();
    const read = await readContractReads();

    const { merged, alreadyMerged } = mergeCombatLogObservation({
      previous: accumulatedFromArtifact(existing),
      census: doc,
      observedOn: today(),
    });

    const rendered = renderCombatLogInventory({
      accumulated: merged,
      declared: { types: doc.declared.types, fields: doc.declared.fields },
      read,
      generatedOn: today(),
    });
    await writeJSONAtomic(artifactPath, rendered);
    await writeJSONAtomic(
      indexPath,
      renderInventoryIndex({ combatLog: countsOf(rendered) }, today()),
    );

    log(
      `${demPath}: build ${doc.source.gameBuild} — ` +
        (alreadyMerged ? "already in the ledger" : "newly merged"),
    );
  };
}

function summarizeBuilds(
  artifact: CombatLogInventory,
): Map<number, { replays: number; dates: string[] }> {
  const builds = new Map<number, { replays: number; dates: Set<string> }>();
  for (const entry of artifact.observed.replays) {
    const existing = builds.get(entry.gameBuild) ?? {
      replays: 0,
      dates: new Set<string>(),
    };
    existing.replays += 1;
    existing.dates.add(entry.mergedAt);
    builds.set(entry.gameBuild, existing);
  }
  const out = new Map<number, { replays: number; dates: string[] }>();
  for (const [build, value] of builds) {
    out.set(build, { replays: value.replays, dates: [...value.dates].sort() });
  }
  return out;
}

function printSummary(artifact: CombatLogInventory): void {
  const counts = countsOf(artifact);
  console.log(
    `types:  declared ${counts.declaredTypes} / observed ${counts.observedTypes} / read ${counts.readTypes}`,
  );
  console.log(
    `fields: declared ${counts.declaredFields} / observed ${counts.observedFields} / read ${counts.readFields}`,
  );
  if (counts.observedTypes === 0 && counts.observedFields === 0) {
    console.log(
      "(observed is legitimately empty — no replay has been merged into " +
        "this artifact yet; run `pnpm replay:reparse-local` or " +
        "`pnpm replay:reparse-local -- --census-only`)",
    );
  }
  const builds = summarizeBuilds(artifact);
  if (builds.size === 0) {
    console.log("builds: (none yet)");
  } else {
    console.log("builds:");
    for (const [build, { replays, dates }] of [...builds.entries()].sort(
      (a, b) => a[0] - b[0],
    )) {
      console.log(
        `  ${build}: ${replays} replay(s), merged on ${dates.join(", ")}`,
      );
    }
  }
}

async function printCoveragePair(artifact: CombatLogInventory): Promise<void> {
  loadEnvFiles();
  const env = loadEnv(process.env);
  if (env.DATABASE_URL === undefined) {
    console.log(
      "(DATABASE_URL not set — skipping the corpus contribution pair)",
    );
    return;
  }
  const db = createDb(env.DATABASE_URL);
  const [row] = await db
    .select({ population: sql<number>`count(*)::int` })
    .from(matchReplayDerived);
  const population = row?.population ?? 0;
  const banked = new Set(artifact.observed.replays.map((r) => r.replay)).size;
  console.log(
    formatCoveragePair({
      stream: "replays merged into the combat-log inventory",
      banked,
      bankedAny: banked,
      population,
    }),
  );
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    args: process.argv.slice(2).filter((arg) => arg !== "--"),
    options: { summary: { type: "boolean" } },
  });

  const artifact = await readArtifactIfPresent();

  if (values.summary === true) {
    if (artifact === undefined) {
      console.log(
        "No inventory artifact yet — run `pnpm replay:reparse-local` " +
          "(or `-- --census-only`) first.",
      );
      return;
    }
    printSummary(artifact);
    await printCoveragePair(artifact);
    return;
  }

  if (artifact === undefined) {
    console.log("No inventory artifact yet to re-render.");
    return;
  }
  const rendered = renderCombatLogInventory({
    accumulated: accumulatedFromArtifact(artifact),
    declared: declaredFromArtifact(artifact),
    read: await readContractReads(),
    generatedOn: todayUTC(),
  });
  await writeJSONAtomic(artifactPath, rendered);
  await writeJSONAtomic(
    indexPath,
    renderInventoryIndex({ combatLog: countsOf(rendered) }, todayUTC()),
  );
  console.log(
    `re-rendered ${artifactPath} against the current contract.json § reads ` +
      "(declared carries forward from the last census — a manta bump is " +
      "invisible here until something parses)",
  );
}

/**
 * `createInventoryObserver` (above) is imported by `replayReparseLocal.ts`
 * and `replayAcquire.ts` — this file is BOTH a CLI and a module. `main()`
 * therefore runs only when this file is the process entry point, never on
 * import: without this guard, importing `createInventoryObserver` would
 * also execute the CLI body (parsing THIS process's argv, printing its own
 * status lines) as a side effect of the import, which is not what either
 * caller wants.
 */
const isMainModule =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMainModule) {
  await main();
  // `printCoveragePair` may open a `postgres` client, whose connection pool
  // keeps the event loop alive; an explicit exit matches every other
  // script in this directory (replayReparseLocal.ts, replayReach.ts, ...).
  process.exit(0);
}
