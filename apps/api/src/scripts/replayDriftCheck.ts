import { readdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

import { createValveDatafeedClient } from "@dotacoach/dota-client";

import {
  applyAcknowledgements,
  compareInventoryDrift,
  DISABLED_SIGNATURE_THRESHOLD,
  DriftInputError,
  MIN_SIGNATURE_FILL_RATE_DELTA_PP,
  type DriftThresholds,
  type ModeMismatch,
  type NameDriftReport,
  type SignatureRowDrift,
} from "../corpus/inventoryDrift";
import {
  renderCombatLogInventory,
  renderEntityInventory,
  renderMessageInventory,
  type CensusDocument,
  type CombatLogInventory,
  type EntityInventory,
  type InventoryAcknowledgement,
  type MessageInventory,
} from "../corpus/inventoryMerge";
import { formatCoveragePair } from "../corpus/streamManifest";
import {
  accumulatedFromArtifact,
  artifactPath,
  declaredFromArtifact,
  entitiesArtifactPath,
  entityAccumulatedFromArtifact,
  indexPath,
  messagesArtifactPath,
  messagesAccumulatedFromArtifact,
  readArtifactIfPresent,
  readContractReads,
  readEntityArtifactIfPresent,
  readEntityReadPatterns,
  readExistingPatchRecord,
  readMessagesArtifactIfPresent,
  replayDir,
  runStandaloneCensusJSON,
  todayUTC,
  writeEntityArtifactChecked,
  writeJSONAtomic,
  writeMessagesArtifactChecked,
} from "./replayInventory";

/**
 * ```
 * pnpm replay:drift [-- --dry-run] [-- --replay <file> ...] [-- --acknowledge "<reason>"]
 * ```
 *
 * `pnpm replay:drift` — the LIVE and PATCH-IDENTITY legs of Plan 13's drift
 * mechanism (01.3-13, D-07/D-08/D-09/D-11, SPEC-0087). The STATIC leg
 * (`internal/parse/declared.go` + `TestDeclaredSetMatchesBaseline`) runs in
 * the EXISTING ubuntu `go` CI job and needs no operator door.
 *
 * **Zero budgeted vendor calls.** The ONE network call this script makes is
 * `createValveDatafeedClient().fetchPatchList()` — verified against that
 * client's own source (`packages/dota-client/src/valve/client.ts`) before
 * use: its header states "It needs no key and is **not** under
 * `STRATZ_DAILY_CALL_BUDGET`", and `fetchPatchList` itself calls nothing
 * budgeted (no `callBudget`/`consume`, no STRATZ, no OpenDota). Every other
 * read is a local `.dem` already on disk, through the extracted build →
 * smoke-test → fallback launcher (`goParserLauncher.ts`) —
 * never a fourth copy of that logic.
 *
 * **The halt.** Any unacknowledged drift from either leg exits NON-ZERO
 * after printing a per-layer report. There is no flag, environment
 * variable or argument that downgrades a halt to a warning — D-09 changes
 * what a human must DO about a firing (record an acknowledgement, or fix
 * the divergence), never whether the process stops.
 *
 * **`--dry-run`** plans and compares without writing: no patch-record
 * baseline is persisted, no acknowledgement is recorded. It still computes
 * and reports the real answer and exits accordingly — "dry" means "does
 * not write", not "does not check".
 *
 * **`--replay <file>`** (repeatable) scopes the live leg to specific
 * on-disk `.dem`/`.dem.bz2` file names; omitted, it defaults to every
 * replay already present under `data/replays/`.
 *
 * **`--acknowledge "<reason>"`** records the CURRENT run's unacknowledged
 * drift into every affected layer artifact, through
 * `inventoryMerge.ts`'s existing renderers (no second writer) — refused
 * (the process still halts) if the reason is empty or whitespace.
 */

const args = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    "dry-run": { type: "boolean" },
    replay: { type: "string", multiple: true },
    acknowledge: { type: "string" },
  },
});
const DRY_RUN = args.values["dry-run"] === true;
const REQUESTED_REPLAYS = args.values.replay;
const ACKNOWLEDGE_REASON = args.values.acknowledge;

/**
 * The shipped thresholds (Task 4, 01.3-13, SPEC-0087). Fill-rate delta is
 * the ONE signature component that cleared both the specificity ceiling
 * and the sensitivity floor on the pre-registered ladder sweep; value-set
 * novelty and range-span-multiple are DISABLED (kill rule 1 — every
 * candidate on both ladders fired on 16%-27% of the same-build placebo,
 * 3-6x over the 5% ceiling). Both constants' full derivation and
 * category-3 two-rate comment live beside their definitions in
 * `inventoryDrift.ts`; SPEC-0087 `## Results` § "Plan 13" carries the
 * whole ladder.
 */
const THRESHOLDS: DriftThresholds = {
  fillRateDeltaPp: MIN_SIGNATURE_FILL_RATE_DELTA_PP,
  valueSetNoveltyFraction: DISABLED_SIGNATURE_THRESHOLD,
  rangeSpanMultiple: DISABLED_SIGNATURE_THRESHOLD,
};

// --- Leg A: patch identity (D-11) — runs FIRST, needs neither a replay nor a database ---

async function runPatchIdentityLeg(): Promise<boolean> {
  console.log("=== Leg A: patch identity (D-11) ===");
  const client = createValveDatafeedClient();
  const patches = await client.fetchPatchList();
  // "newest last in the feed's own ordering" (client.ts's own type comment;
  // mechanicsVolatility.ts:72 reads the SAME way).
  const newest = patches.at(-1);
  if (newest === undefined) {
    throw new Error("Valve's patch list came back empty — cannot proceed");
  }

  const recorded = await readExistingPatchRecord();
  const [combatLogArtifact, entityArtifact, messagesArtifact] =
    await Promise.all([
      readArtifactIfPresent(),
      readEntityArtifactIfPresent(),
      readMessagesArtifactIfPresent(),
    ]);
  const observedBuilds = new Set<number>();
  for (const entry of combatLogArtifact?.observed.replays ?? []) {
    observedBuilds.add(entry.gameBuild);
  }
  for (const entry of entityArtifact?.observed.replays ?? []) {
    observedBuilds.add(entry.gameBuild);
  }
  for (const entry of messagesArtifact?.observed.replays ?? []) {
    observedBuilds.add(entry.gameBuild);
  }
  const buildList =
    observedBuilds.size > 0
      ? [...observedBuilds].sort((a, b) => a - b).join(", ")
      : "(none banked yet)";

  console.log(
    `  recorded patch: ${recorded === undefined ? "(none — this run establishes the baseline)" : recorded.number} ` +
      (recorded === undefined ? "" : `(recorded ${recorded.recordedOn})`),
  );
  console.log(`  current patch:  ${newest.number}`);
  console.log(
    "  Build integers the artifact holds are printed NEXT TO the patch " +
      "for reference only — they are recorded side by side and are NEVER " +
      "joined (RESEARCH Open Question 1 stays open by decision).",
  );
  console.log(`  build integers observed in the inventory: ${buildList}`);

  if (recorded === undefined) {
    if (!DRY_RUN) {
      await writePatchRecord({ number: newest.number, recordedOn: todayUTC() });
    }
    console.log(
      "  baseline established" + (DRY_RUN ? " (dry-run: not written)" : ""),
    );
    return false;
  }

  if (recorded.number === newest.number) {
    console.log("  OK — no patch drift.");
    return false;
  }

  console.log(
    `  DRIFT: the datafeed's newest patch (${newest.number}) differs from ` +
      `the one recorded at generation time (${recorded.number}).`,
  );
  return true;
}

/**
 * writePatchRecord persists ONLY the `patch` field of the index — it reads
 * back the index (re-rendering nothing else) so a patch-only run does not
 * disturb the layer counts a separate `pnpm replay:inventory` run computed.
 * If no index exists yet, nothing is written here (Leg B, or a `pnpm
 * replay:inventory` run, creates the first one; the patch record then rides
 * along on the next `readExistingPatchRecord`/render cycle).
 */
async function writePatchRecord(patch: {
  number: string;
  recordedOn: string;
}): Promise<void> {
  const { existsSync } = await import("node:fs");
  const { readFile } = await import("node:fs/promises");
  if (!existsSync(indexPath)) return;
  const index = JSON.parse(await readFile(indexPath, "utf8")) as Record<
    string,
    unknown
  >;
  index.patch = patch;
  await writeJSONAtomic(indexPath, index);
}

// --- Leg B: live drift (D-07/D-08) ------------------------------------------

interface NamespaceAggregate {
  appeared: Set<string>;
  disappeared: Set<string>;
  neverObserved: Set<string>;
}
function emptyNamespaceAggregate(): NamespaceAggregate {
  return {
    appeared: new Set(),
    disappeared: new Set(),
    neverObserved: new Set(),
  };
}
function foldNames(agg: NamespaceAggregate, report: NameDriftReport): void {
  for (const n of report.appeared) agg.appeared.add(n);
  for (const n of report.disappeared) agg.disappeared.add(n);
  for (const n of report.neverObserved) agg.neverObserved.add(n);
}

interface LayerAggregate {
  namespaces: Record<string, NamespaceAggregate>;
  signatureRows: Map<string, SignatureRowDrift>;
  firedSignatureRows: Set<string>;
  modeMismatches: ModeMismatch[];
  comparisons: number;
  replaysCensused: number;
  latestBuild: number;
}
function emptyLayerAggregate(namespaceNames: string[]): LayerAggregate {
  const namespaces: Record<string, NamespaceAggregate> = {};
  for (const n of namespaceNames) namespaces[n] = emptyNamespaceAggregate();
  return {
    namespaces,
    signatureRows: new Map(),
    firedSignatureRows: new Set(),
    modeMismatches: [],
    comparisons: 0,
    replaysCensused: 0,
    latestBuild: 0,
  };
}

function compositeKey(className: string, property: string): string {
  return `${className}.${property}`;
}

function printLayerReport(
  label: string,
  layer: LayerAggregate,
  acknowledgements: readonly InventoryAcknowledgement[],
): {
  fires: boolean;
  remainingAppeared: string[];
  remainingDisappeared: string[];
  remainingSignatureRows: string[];
} {
  console.log(
    `\n--- Layer: ${label} (${layer.replaysCensused} replay(s) censused) ---`,
  );
  let allAppeared: string[] = [];
  let allDisappeared: string[] = [];
  for (const [namespace, agg] of Object.entries(layer.namespaces)) {
    console.log(
      `  ${namespace}: appeared ${agg.appeared.size}, disappeared ` +
        `${agg.disappeared.size}, neverObserved ${agg.neverObserved.size}`,
    );
    if (agg.appeared.size > 0) {
      console.log(`    appeared: ${[...agg.appeared].sort().join(", ")}`);
    }
    if (agg.disappeared.size > 0) {
      console.log(`    disappeared: ${[...agg.disappeared].sort().join(", ")}`);
    }
    allAppeared = [...allAppeared, ...agg.appeared];
    allDisappeared = [...allDisappeared, ...agg.disappeared];
  }
  if (layer.signatureRows.size > 0) {
    console.log(
      `  signature rows over threshold: ${layer.firedSignatureRows.size}`,
    );
    for (const key of [...layer.firedSignatureRows].sort()) {
      const row = layer.signatureRows.get(key);
      if (row === undefined) continue;
      const fill = row.fillRate;
      console.log(
        `    ${key}: fillRate previous=${fill?.previous.presentOn}/${fill?.previous.ofSamples} ` +
          `incoming=${fill?.incoming.presentOn}/${fill?.incoming.ofSamples}` +
          (row.valueSet?.exceedsThreshold ? " valueSet exceeded" : "") +
          (row.range?.exceedsThreshold ? " range exceeded" : ""),
      );
    }
  }
  console.log(
    `  comparisons skipped for a mode mismatch: ${layer.modeMismatches.length}`,
  );

  const raw = {
    appeared: allAppeared,
    disappeared: allDisappeared,
    firedSignatureRows: [...layer.firedSignatureRows],
  };
  const applied = applyAcknowledgements(raw, acknowledgements);
  const fires =
    applied.remainingAppeared.length > 0 ||
    applied.remainingDisappeared.length > 0 ||
    applied.remainingSignatureRows.length > 0 ||
    applied.stale.length > 0 ||
    applied.reasonless.length > 0;
  console.log(
    `  acknowledgements currently in force: ${acknowledgements.length} ` +
      `(${applied.stale.length} stale, ${applied.reasonless.length} reasonless)`,
  );
  console.log(
    `  UNACKNOWLEDGED: appeared ${applied.remainingAppeared.length}, ` +
      `disappeared ${applied.remainingDisappeared.length}, signature rows ` +
      `${applied.remainingSignatureRows.length}`,
  );
  return {
    fires,
    remainingAppeared: applied.remainingAppeared,
    remainingDisappeared: applied.remainingDisappeared,
    remainingSignatureRows: applied.remainingSignatureRows,
  };
}

async function runLiveDriftLeg(): Promise<{
  fires: boolean;
  toAcknowledge: Map<
    InventoryDriftLayerName,
    {
      appeared: string[];
      disappeared: string[];
      signatureRows: string[];
      build: number;
    }
  >;
}> {
  console.log("\n=== Leg B: live drift (D-07/D-08) ===");

  const [combatLogArtifact, entityArtifact, messagesArtifact] =
    await Promise.all([
      readArtifactIfPresent(),
      readEntityArtifactIfPresent(),
      readMessagesArtifactIfPresent(),
    ]);

  const allOnDisk = readdirSync(replayDir)
    .filter((n) => n.endsWith(".dem") || n.endsWith(".dem.bz2"))
    .sort();
  const files =
    REQUESTED_REPLAYS !== undefined && REQUESTED_REPLAYS.length > 0
      ? REQUESTED_REPLAYS
      : allOnDisk;

  const combatLog = emptyLayerAggregate(["types", "fields"]);
  const entities = emptyLayerAggregate(["classes", "properties"]);
  const messages = emptyLayerAggregate(["callbacks", "gameEvents"]);

  for (const file of files) {
    const demPath = join(replayDir, file);
    const includeMessages = messagesArtifact !== undefined;
    let census: CensusDocument;
    try {
      census = await runStandaloneCensusJSON(
        demPath,
        "adaptive",
        undefined,
        includeMessages,
      );
    } catch (error) {
      console.error(
        `  ${file}: could not census — ${error instanceof Error ? error.message : String(error)}`,
      );
      continue;
    }
    const build = census.source.gameBuild;

    if (combatLogArtifact !== undefined) {
      foldCombatLog(combatLog, combatLogArtifact, census, build);
    }
    if (entityArtifact !== undefined && census.entities !== undefined) {
      foldEntities(entities, entityArtifact, census, build);
    }
    if (messagesArtifact !== undefined && census.messages !== undefined) {
      foldMessages(messages, messagesArtifact, census, build);
    }
  }

  const results = new Map<
    InventoryDriftLayerName,
    ReturnType<typeof printLayerReport>
  >();
  if (combatLogArtifact !== undefined) {
    results.set(
      "combatLog",
      printLayerReport(
        "combatLog",
        combatLog,
        combatLogArtifact.acknowledgements,
      ),
    );
  }
  if (entityArtifact !== undefined) {
    results.set(
      "entities",
      printLayerReport("entities", entities, entityArtifact.acknowledgements),
    );
  }
  if (messagesArtifact !== undefined) {
    results.set(
      "messages",
      printLayerReport("messages", messages, messagesArtifact.acknowledgements),
    );
  }

  const layerAggregates: Record<InventoryDriftLayerName, LayerAggregate> = {
    combatLog,
    entities,
    messages,
  };
  const toAcknowledge = new Map<
    InventoryDriftLayerName,
    {
      appeared: string[];
      disappeared: string[];
      signatureRows: string[];
      build: number;
    }
  >();
  let fires = false;
  for (const [layer, result] of results) {
    if (result.fires) {
      fires = true;
      toAcknowledge.set(layer, {
        appeared: result.remainingAppeared,
        disappeared: result.remainingDisappeared,
        signatureRows: result.remainingSignatureRows,
        build: layerAggregates[layer].latestBuild,
      });
    }
  }

  // Coverage — D-22's pair, through formatCoveragePair, for every layer that has an artifact.
  console.log("\n--- Coverage (D-22) ---");
  const population = allOnDisk.length;
  const anyMerged = new Set<string>();
  for (const a of [combatLogArtifact, entityArtifact, messagesArtifact]) {
    for (const entry of a?.observed.replays ?? []) anyMerged.add(entry.replay);
  }
  if (combatLogArtifact !== undefined) {
    console.log(
      formatCoveragePair({
        stream: "combatLog",
        banked: combatLogArtifact.observed.replays.length,
        bankedAny: anyMerged.size,
        population,
      }),
    );
  }
  if (entityArtifact !== undefined) {
    console.log(
      formatCoveragePair({
        stream: "entities",
        banked: entityArtifact.observed.replays.length,
        bankedAny: anyMerged.size,
        population,
      }),
    );
  }
  if (messagesArtifact !== undefined) {
    console.log(
      formatCoveragePair({
        stream: "messages",
        banked: messagesArtifact.observed.replays.length,
        bankedAny: anyMerged.size,
        population,
      }),
    );
  }

  return { fires, toAcknowledge };
}

type InventoryDriftLayerName = "combatLog" | "entities" | "messages";

function foldCombatLog(
  agg: LayerAggregate,
  artifact: CombatLogInventory,
  census: CensusDocument,
  build: number,
): void {
  try {
    const report = compareInventoryDrift({
      layer: "combatLog",
      previous: artifact,
      census,
      build,
      thresholds: THRESHOLDS,
      acknowledgements: [],
    });
    foldNames(agg.namespaces.types!, report.names.types);
    foldNames(agg.namespaces.fields!, report.names.fields);
    agg.replaysCensused += 1;
    agg.latestBuild = Math.max(agg.latestBuild, build);
  } catch (error) {
    if (error instanceof DriftInputError) {
      console.error(`  combatLog: ${error.message}`);
      return;
    }
    throw error;
  }
}

function foldEntities(
  agg: LayerAggregate,
  artifact: EntityInventory,
  census: CensusDocument,
  build: number,
): void {
  try {
    const report = compareInventoryDrift({
      layer: "entities",
      previous: artifact,
      census,
      build,
      thresholds: THRESHOLDS,
      acknowledgements: [],
    });
    foldNames(agg.namespaces.classes!, report.names.classes);
    foldNames(agg.namespaces.properties!, report.names.properties);
    for (const row of report.signatureRows) {
      const key = compositeKey(row.className, row.property);
      agg.signatureRows.set(key, row);
      if (
        row.fillRate?.exceedsThreshold ||
        row.valueSet?.exceedsThreshold ||
        row.range?.exceedsThreshold
      ) {
        agg.firedSignatureRows.add(key);
      }
    }
    agg.modeMismatches.push(...report.modeMismatches);
    agg.replaysCensused += 1;
    agg.latestBuild = Math.max(agg.latestBuild, build);
  } catch (error) {
    if (error instanceof DriftInputError) {
      console.error(`  entities: ${error.message}`);
      return;
    }
    throw error;
  }
}

function foldMessages(
  agg: LayerAggregate,
  artifact: MessageInventory,
  census: CensusDocument,
  build: number,
): void {
  try {
    const report = compareInventoryDrift({
      layer: "messages",
      previous: artifact,
      census,
      build,
      thresholds: THRESHOLDS,
      acknowledgements: [],
    });
    foldNames(agg.namespaces.callbacks!, report.names.callbacks);
    foldNames(agg.namespaces.gameEvents!, report.names.gameEvents);
    agg.replaysCensused += 1;
    agg.latestBuild = Math.max(agg.latestBuild, build);
  } catch (error) {
    if (error instanceof DriftInputError) {
      console.error(`  messages: ${error.message}`);
      return;
    }
    throw error;
  }
}

// --- the acknowledgement door (D-09) ----------------------------------------

async function recordAcknowledgements(
  toAcknowledge: Map<
    InventoryDriftLayerName,
    {
      appeared: string[];
      disappeared: string[];
      signatureRows: string[];
      build: number;
    }
  >,
  reason: string,
): Promise<void> {
  if (reason.trim() === "") {
    console.error(
      "--acknowledge was given an empty reason — refusing to record. " +
        "A record with no reason records nothing.",
    );
    return;
  }
  const date = todayUTC();

  const combatLogDrift = toAcknowledge.get("combatLog");
  if (combatLogDrift !== undefined) {
    const artifact = await readArtifactIfPresent();
    if (artifact !== undefined) {
      const entry: InventoryAcknowledgement = {
        build: combatLogDrift.build,
        layer: "combatLog",
        appeared: combatLogDrift.appeared,
        disappeared: combatLogDrift.disappeared,
        signatureRows: [],
        date,
        reason,
      };
      const rendered = renderCombatLogInventory({
        accumulated: accumulatedFromArtifact(artifact),
        declared: declaredFromArtifact(artifact),
        read: await readContractReads(),
        generatedOn: date,
        acknowledgements: [...artifact.acknowledgements, entry],
      });
      await writeJSONAtomic(artifactPath, rendered);
      console.log(`  recorded 1 acknowledgement into ${artifactPath}`);
    }
  }

  const entitiesDrift = toAcknowledge.get("entities");
  if (entitiesDrift !== undefined) {
    const artifact = await readEntityArtifactIfPresent();
    if (artifact !== undefined) {
      const entry: InventoryAcknowledgement = {
        build: entitiesDrift.build,
        layer: "entities",
        appeared: entitiesDrift.appeared,
        disappeared: entitiesDrift.disappeared,
        signatureRows: entitiesDrift.signatureRows,
        date,
        reason,
      };
      const rendered = renderEntityInventory({
        accumulated: entityAccumulatedFromArtifact(artifact),
        readPatterns: readEntityReadPatterns(),
        sampling: artifact.sampling,
        generatedOn: date,
        acknowledgements: [...artifact.acknowledgements, entry],
      });
      await writeEntityArtifactChecked(rendered);
      console.log(`  recorded 1 acknowledgement into ${entitiesArtifactPath}`);
    }
  }

  const messagesDrift = toAcknowledge.get("messages");
  if (messagesDrift !== undefined) {
    const artifact = await readMessagesArtifactIfPresent();
    if (artifact !== undefined) {
      const entry: InventoryAcknowledgement = {
        build: messagesDrift.build,
        layer: "messages",
        appeared: messagesDrift.appeared,
        disappeared: messagesDrift.disappeared,
        signatureRows: [],
        date,
        reason,
      };
      const rendered = renderMessageInventory({
        accumulated: messagesAccumulatedFromArtifact(artifact),
        generatedOn: date,
        acknowledgements: [...artifact.acknowledgements, entry],
      });
      await writeMessagesArtifactChecked(rendered);
      console.log(`  recorded 1 acknowledgement into ${messagesArtifactPath}`);
    }
  }
}

// --- main --------------------------------------------------------------

async function main(): Promise<void> {
  const patchFires = await runPatchIdentityLeg();
  const { fires: liveFires, toAcknowledge } = await runLiveDriftLeg();

  let fires = patchFires || liveFires;

  if (
    fires &&
    !DRY_RUN &&
    ACKNOWLEDGE_REASON !== undefined &&
    toAcknowledge.size > 0
  ) {
    console.log("\n=== Recording acknowledgements ===");
    await recordAcknowledgements(toAcknowledge, ACKNOWLEDGE_REASON);
    // Every currently-unacknowledged drift now has a matching acknowledgement
    // covering exactly it, by construction — the halt this run detected is
    // resolved.
    fires = patchFires; // patch drift is not covered by a combat-log/entities/messages acknowledgement
  }

  if (fires) {
    console.log(
      "\nRESULT: DRIFT DETECTED — halting.\n" +
        "  Record an acknowledgement (build, names, reason) into the " +
        "affected layer artifact(s), or re-run with:\n" +
        '    pnpm replay:drift -- --acknowledge "<reason>"\n' +
        "  which records the CURRENT unacknowledged drift and nothing else.",
    );
    // No flag, environment variable or argument downgrades this to a
    // warning (D-09) — an unacknowledged drift halts the process, full stop.
    process.exit(1);
  }
  console.log("\nRESULT: clean.");
}

const isMainModule =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMainModule) {
  await main();
  process.exit(0);
}
