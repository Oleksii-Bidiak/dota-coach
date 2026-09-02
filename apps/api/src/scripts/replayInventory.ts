import { existsSync, readdirSync, readFileSync } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

import { sql } from "drizzle-orm";

import { extractEntityPropertyLiterals } from "../corpus/entityReadSet";
import { spawnGoParser } from "../corpus/goParserLauncher";
import {
  ENTITY_VALUES_FILE,
  currentFullSignatureClasses,
  mergeCombatLogObservation,
  mergeEntityObservation,
  mergeMessageObservation,
  messageCountsOf,
  projectEntityNames,
  renderCombatLogInventory,
  renderEntityInventory,
  renderInventoryIndex,
  renderMessageInventory,
  type CensusDocument,
  type CombatLogInventory,
  type EntityInventory,
  type EntityInventoryLayerCounts,
  type EntityObservedColumn,
  type EntityPropertyBuildObservation,
  type InventoryColumnSet,
  type InventoryIndex,
  type InventoryLayerCounts,
  type MessageInventory,
  type MessageObservedColumn,
  type ObservedColumn,
  type PatchRecord,
} from "../corpus/inventoryMerge";
import { formatCoveragePair } from "../corpus/streamManifest";
import { createDb } from "../db";
import { matchReplayDerived } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * ```
 * pnpm replay:inventory                     # re-render from accumulated state
 * pnpm replay:inventory -- --summary        # print the headline, write nothing
 * pnpm replay:inventory -- --measure-sampling
 * ```
 *
 * The re-render door and the summary door for LAYERS 1 and 2 of the
 * accumulating replay inventory (Task 4, 01.3-10/11, D-01/D-02/D-03/D-05).
 * **0 vendor calls.** The accumulation itself needs no command —
 * `createInventoryObserver` below is what `replayReparseLocal.ts` and
 * `replayAcquire.ts` fold onto their own parses, so a replay walked by
 * EITHER door contributes to BOTH layers with no second command anybody
 * has to remember (D-10).
 *
 * `pnpm replay:inventory` re-renders both artifacts from the accumulated
 * observations ALREADY in them, against the CURRENT `contract.json` §
 * `reads` (layer 1) and the CURRENT parser source (layer 2) — the door that
 * makes the `read` column follow a source change without a re-parse. It
 * merges nothing and needs no replay. **What it deliberately CANNOT
 * refresh: `declared` travels with a census** (layer 1) and `sampling`
 * travels with the exhaustive reference run (layer 2), so a manta bump or a
 * fresh sampling measurement is invisible here until something re-parses or
 * `--measure-sampling` runs — which is precisely the hole Plan 13's static
 * CI leg is written to cover for layer 1, and naming it here is better than
 * implying this re-render is complete.
 *
 * **`--measure-sampling` (Task 4, 01.3-11, D-03).** The ONE place the
 * sampling-step measurement is taken: first the instrument control
 * (an ADAPTIVE census over the probe replay, which must reproduce the ten
 * hero classes and twenty combat-log types already known, or the run is
 * VOID per SPEC-0087 § Verification protocol item 6), then the EXHAUSTIVE
 * reference run over the SAME replay — millions of `Map()` calls, a
 * MEASUREMENT mode, never a routine one. Writes the measured `sampling`
 * block into the entities artifact and re-renders it from whatever is
 * already accumulated; every ordinary parse afterward (via
 * `createInventoryObserver`) carries that block forward UNCHANGED. Run this
 * BEFORE `pnpm replay:reparse-local -- --census-only` on a fresh entities
 * artifact — the observer skips entity accumulation entirely until a
 * `sampling` block exists to carry forward (see `createInventoryObserver`).
 */

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, "../../../..");
export const artifactPath = join(
  repoRoot,
  "docs/generated/replay-inventory-combatlog.json",
);
export const entitiesArtifactPath = join(
  repoRoot,
  "docs/generated/replay-inventory-entities.json",
);
/**
 * ADR-0030: the entity layer's FULL accumulator — every per-property value
 * statistic, rewritten by every merged replay — lives here, under `data/`
 * and out of git. `entitiesArtifactPath` above is its NAMES projection
 * (`projectEntityNames`), the only half that is committed.
 */
export const entitiesValuesPath = join(repoRoot, ENTITY_VALUES_FILE);
export const messagesArtifactPath = join(
  repoRoot,
  "docs/generated/replay-inventory-messages.json",
);
export const indexPath = join(
  repoRoot,
  "docs/generated/replay-inventory-index.json",
);
const contractPath = join(repoRoot, "services/replay-parser/contract.json");
export const parserDir = join(repoRoot, "services/replay-parser");
const parseSourceDir = join(parserDir, "internal/parse");
export const replayDir = join(repoRoot, "data/replays");

/**
 * The probe replay — `source.replay` of the current dump, and the same one
 * SPEC-0087 § Verification protocol item 6's instrument control names (ten
 * hero classes, twenty observed combat-log types). Reused for BOTH the
 * instrument control and the exhaustive reference run: "ONE replay" per the
 * plan text, and this is the already-established choice.
 */
const PROBE_REPLAY = "8916184747.dem.bz2";

/** The ten hero classes and twenty combat-log types the instrument control must reproduce (SPEC-0087 § Verification protocol item 6). */
const EXPECTED_PROBE_HERO_CLASSES = 10;
const EXPECTED_PROBE_COMBATLOG_TYPES = 20;

/**
 * 01.3-11 Task 4's own halt bound: a generated file that doubles the
 * repository on every reparse is a cost this phase states rather than
 * discovers. Raised from 6 MB to 60 MB by 01.7-04 (D-23) to match the
 * entity census widening's own pre-registered artifact ceiling
 * (docs/REPLAY-FIELD-BARS.md § The entity census widening (D-23)) — the
 * widening is a PERMANENT change to what this artifact carries, so every
 * ordinary `replay:reparse-local`/`replay:acquire` parse after it lands
 * must keep writing successfully against the NEW bound, not halt on the
 * old one the very next time this function runs.
 */
export const ENTITY_ARTIFACT_BYTE_BOUND = 60 * 1024 * 1024;

interface ContractReadsShape {
  reads?: { combatLogTypes?: string[]; wireFields?: string[] };
}

export async function readContractReads(): Promise<InventoryColumnSet> {
  const contract = JSON.parse(
    await readFile(contractPath, "utf8"),
  ) as ContractReadsShape;
  return {
    types: contract.reads?.combatLogTypes ?? [],
    fields: contract.reads?.wireFields ?? [],
  };
}

/**
 * D-11's patch record — CARRIED THROUGH on every re-render the same way
 * `acknowledgements` is (rule 4-style: not this module's to compute, only
 * to preserve). Without this, an ordinary `pnpm replay:inventory` re-render
 * — triggered by `--measure-sampling`, `--emit-messages`, or a plain
 * re-render — would silently DROP the patch-identity leg's own recorded
 * baseline the next time it ran, since `renderInventoryIndex` builds a
 * fresh index object from scratch on every call.
 */
export async function readExistingPatchRecord(): Promise<
  PatchRecord | undefined
> {
  if (!existsSync(indexPath)) return undefined;
  const index = JSON.parse(await readFile(indexPath, "utf8")) as InventoryIndex;
  return index.patch;
}

/**
 * D-11's `patch` sibling for `mantaVersion` — CARRIED THROUGH the same way,
 * for the same reason: a caller that renders the index without running a
 * fresh census this invocation (e.g. `entityCensusWiden.ts --reindex-only`,
 * or a tiered run where every tier was already `full`) must not silently
 * drop the `mantaVersion` row the previous render established.
 * `mantaVersion` is a build-time pin (`services/replay-parser/go.mod`'s
 * `github.com/dotabuff/manta` version) reflected into `declared.manta` by
 * whichever census last actually ran, so "carry through the last render"
 * and "read the pin fresh off a new census" agree by construction — this
 * helper exists only for the render that ran no census at all.
 *
 * Bug this fixes (01.7-04 continuation): `entityCensusWiden.ts`'s first
 * shipped version passed a literal `undefined` for `mantaVersion` on every
 * final index write, silently dropping the row — the SAME defect
 * `createInventoryObserver` above was already fixed for (see its comment,
 * 01.3-15 Task 3), reintroduced fresh in a new call site instead of reusing
 * this carry-through.
 */
export async function readExistingMantaVersion(): Promise<string | undefined> {
  if (!existsSync(indexPath)) return undefined;
  const index = JSON.parse(await readFile(indexPath, "utf8")) as InventoryIndex;
  return index.mantaVersion;
}

export async function readArtifactIfPresent(): Promise<
  CombatLogInventory | undefined
> {
  if (!existsSync(artifactPath)) return undefined;
  const parsed = JSON.parse(
    await readFile(artifactPath, "utf8"),
  ) as CombatLogInventory;
  // Bug fix (Rule 1, Plan 13, 01.3-13): a file rendered before Task 2 added
  // `acknowledgements` carries no such key at all — normalize to `[]` at
  // the read boundary rather than let every caller crash on
  // `undefined is not iterable`.
  parsed.acknowledgements ??= [];
  return parsed;
}

/**
 * The rendered artifact stores `declared`/`observed`/`read` PER NAME; this
 * strips it back to the bare accumulation `mergeCombatLogObservation` and
 * `renderCombatLogInventory` operate on. `declared`/`read` are recomputed
 * on every render (the merge module's own rule 4), so nothing is lost by
 * discarding them here — they are regenerated from the arguments passed to
 * `renderCombatLogInventory` immediately after.
 */
export function accumulatedFromArtifact(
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
export function declaredFromArtifact(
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

// --- LAYER 2: entities (Task 4, 01.3-11, D-01/D-03) ------------------------

/**
 * The accumulated entity state a merge or a re-render starts from. Prefers
 * the full accumulator under `data/` (ADR-0030); falls back to the committed
 * names projection when no accumulator exists yet — a fresh clone, or the
 * one-time migration — so no NAME is ever lost, only per-property statistics
 * that then re-accumulate from the next parse onward.
 */
export async function readEntityArtifactIfPresent(): Promise<
  EntityInventory | undefined
> {
  const source = existsSync(entitiesValuesPath)
    ? entitiesValuesPath
    : existsSync(entitiesArtifactPath)
      ? entitiesArtifactPath
      : undefined;
  if (source === undefined) return undefined;
  const parsed = JSON.parse(await readFile(source, "utf8")) as EntityInventory;
  // See readArtifactIfPresent's own comment (Rule 1, Plan 13, 01.3-13).
  parsed.acknowledgements ??= [];
  return parsed;
}

/**
 * Strips the rendered artifact's PER-ROW `declared`/`read` back to the bare
 * accumulation `mergeEntityObservation`/`renderEntityInventory` operate on
 * — the entity-layer analogue of `accumulatedFromArtifact` above.
 * `namesOnly`-scope properties round-trip with only the fields the last
 * render kept (presentOn/ofSamples/signatureMode) — by design (D-04): this
 * layer never intended to accumulate a full value-set history for engine
 * plumbing, so nothing is lost that the artifact ever claimed to hold.
 */
export function entityAccumulatedFromArtifact(
  artifact: EntityInventory | undefined,
): EntityObservedColumn {
  if (artifact === undefined) return { replays: [], classes: {} };
  const classes: EntityObservedColumn["classes"] = {};
  for (const [className, classEntry] of Object.entries(artifact.classes)) {
    const properties: Record<
      string,
      { byBuild: EntityPropertyBuildObservation[] }
    > = {};
    for (const [propName, propEntry] of Object.entries(classEntry.properties)) {
      if (propEntry.observed !== null) {
        properties[propName] = { byBuild: propEntry.observed.byBuild };
      }
    }
    // A `namesOnly` class's `properties` map is EMPTY by design (the
    // size-gate deviation in `renderEntityInventory` — see its own
    // comment); `propertyNames` is where those names actually live. Seed
    // an EMPTY `byBuild` entry for every name not already covered above so
    // the NAME survives the next merge (rule 3, never-erasing) even though
    // its per-replay counts do not round-trip for a `namesOnly` class —
    // this module never renders those counts anyway. Without this seed, a
    // property observed only on an EARLIER replay and not on the CURRENT
    // one would silently drop out of `propertyNames` on the next render.
    for (const propName of classEntry.propertyNames) {
      properties[propName] ??= { byBuild: [] };
    }
    classes[className] = {
      byBuild: classEntry.observed?.byBuild ?? [],
      properties,
    };
  }
  return { replays: artifact.observed.replays, classes };
}

/**
 * `extractEntityPropertyLiterals` (Task 3, 01.3-11) over every non-test Go
 * source under `internal/parse` — the I/O half of the `read` column: the
 * matcher itself stays pure, this is the caller reading the files it scans.
 * Re-read on every render rather than cached, so the `read` column follows
 * a source change without a re-parse (the same "recomputed, never merged"
 * rule layer 1's `declared`/`read` already follow).
 */
export function readEntityReadPatterns(): string[] {
  const files = readdirSync(parseSourceDir).filter(
    (name) => name.endsWith(".go") && !name.endsWith("_test.go"),
  );
  const all = new Set<string>();
  for (const file of files) {
    const source = readFileSync(join(parseSourceDir, file), "utf8");
    for (const literal of extractEntityPropertyLiterals(source)) {
      all.add(literal);
    }
  }
  return [...all].sort();
}

export function entityCountsOf(
  rendered: EntityInventory,
): EntityInventoryLayerCounts {
  let pairs = 0;
  let readPairs = 0;
  let fullSignatureClasses = 0;
  const distinctPropertyNames = new Set<string>();
  for (const cls of Object.values(rendered.classes)) {
    if (cls.signatureScope === "full") fullSignatureClasses += 1;
    for (const name of cls.propertyNames) {
      distinctPropertyNames.add(name);
    }
    for (const prop of Object.values(cls.properties)) {
      pairs += 1;
      if (prop.read) readPairs += 1;
    }
  }
  return {
    declared: rendered.declared,
    classes: Object.keys(rendered.classes).length,
    fullSignatureClasses,
    distinctPropertyNames: distinctPropertyNames.size,
    pairs,
    readPairs,
    keyUnion: rendered.sampling.keyUnion,
  };
}

/**
 * Two writes from one render (ADR-0030). The FULL accumulator goes under
 * `data/` first, ungated — an acquisition pass never waits on a
 * documentation artifact (ADR-0029 D5.1). Then its NAMES projection is
 * written to the committed path, to a sibling temp file and renamed like
 * `writeJSONAtomic` below, with the SIZE GATE only that committed file
 * carries (Task 4, 01.3-11): a HALT, not a note. The projection measured
 * ~5 MB against the 60 MB bound on the day of the split, so the gate binds
 * only if the NAME layer itself outgrows what a reader can parse whole —
 * which is the one thing it was ever meant to protect.
 */
export async function writeEntityArtifactChecked(
  rendered: EntityInventory,
): Promise<void> {
  await writeJSONAtomic(entitiesValuesPath, rendered);

  const projected = projectEntityNames(rendered);
  const json = `${JSON.stringify(projected, null, 2)}\n`;
  const bytes = Buffer.byteLength(json, "utf8");
  if (bytes > ENTITY_ARTIFACT_BYTE_BOUND) {
    throw new Error(
      `HALT: ${entitiesArtifactPath} would be ${bytes.toLocaleString("en-US")} ` +
        `bytes, over the ${ENTITY_ARTIFACT_BYTE_BOUND.toLocaleString("en-US")}-byte ` +
        "bound. Two levers, not taken by this run: narrow signatureScope " +
        "further, or lower censusValueSetCap. Not written.",
    );
  }
  await mkdir(dirname(entitiesArtifactPath), { recursive: true });
  const tmp = `${entitiesArtifactPath}.tmp-${process.pid}`;
  await writeFile(tmp, json, "utf8");
  await rename(tmp, entitiesArtifactPath);
}

// --- LAYER 3: messages (Task 2, 01.3-12, D-01/D-02/D-04) ------------------

/**
 * The pre-registered budget this plan's own "Two decisions taken here"
 * section states: the emitted file may not exceed 2 MB before a sampling
 * cap (`messageSampleFirstN`) is introduced. Measured on the probe replay
 * (Task 2, 01.3-12): a single-replay pass renders to well under this bound
 * (~200 KB for the raw per-replay census section; the accumulated,
 * rendered artifact is smaller still, since it carries one row per
 * CALLBACK rather than per occurrence) — no cap was needed and none is
 * introduced.
 */
const MESSAGES_ARTIFACT_BYTE_BOUND = 2 * 1024 * 1024;

export async function readMessagesArtifactIfPresent(): Promise<
  MessageInventory | undefined
> {
  if (!existsSync(messagesArtifactPath)) return undefined;
  const parsed = JSON.parse(
    await readFile(messagesArtifactPath, "utf8"),
  ) as MessageInventory;
  // See readArtifactIfPresent's own comment (Rule 1, Plan 13, 01.3-13).
  parsed.acknowledgements ??= [];
  return parsed;
}

/**
 * Strips the rendered artifact's PER-ROW `declared`/`read` back to the bare
 * accumulation `mergeMessageObservation`/`renderMessageInventory` operate
 * on — layer 3's analogue of `accumulatedFromArtifact`/
 * `entityAccumulatedFromArtifact` above.
 */
export function messagesAccumulatedFromArtifact(
  artifact: MessageInventory | undefined,
): MessageObservedColumn {
  if (artifact === undefined) {
    return {
      replays: [],
      manta: "",
      gameEventsRead: [],
      callbacks: {},
      gameEvents: {},
    };
  }
  const callbacks: MessageObservedColumn["callbacks"] = {};
  for (const [callback, entry] of Object.entries(artifact.messages)) {
    callbacks[callback] = {
      message: entry.message,
      enum: entry.enum,
      family: entry.family,
      domain: entry.domain,
      read: entry.read,
      declared: entry.declared,
      byBuild: entry.observed?.byBuild ?? [],
      fields: entry.fields,
    };
  }
  const gameEvents: MessageObservedColumn["gameEvents"] = {};
  for (const [name, entry] of Object.entries(
    artifact.gameEvents.declared.events,
  )) {
    gameEvents[name] = {
      eventId: entry.eventId,
      keys: entry.keys,
      byBuild: artifact.gameEvents.observed[name]?.byBuild ?? [],
    };
  }
  return {
    replays: artifact.observed.replays,
    manta: artifact.manta,
    gameEventsRead: artifact.gameEvents.read,
    callbacks,
    gameEvents,
  };
}

/**
 * Written to a sibling temp path and renamed, with the SAME halt-not-note
 * size gate the entities artifact carries (`writeEntityArtifactChecked`),
 * at the budget this plan's own "Two decisions taken here" section states
 * (`MESSAGES_ARTIFACT_BYTE_BOUND`).
 */
export async function writeMessagesArtifactChecked(
  rendered: MessageInventory,
): Promise<void> {
  const json = `${JSON.stringify(rendered, null, 2)}\n`;
  const bytes = Buffer.byteLength(json, "utf8");
  if (bytes > MESSAGES_ARTIFACT_BYTE_BOUND) {
    throw new Error(
      `HALT: ${messagesArtifactPath} would be ${bytes.toLocaleString("en-US")} ` +
        `bytes, over the ${MESSAGES_ARTIFACT_BYTE_BOUND.toLocaleString("en-US")}-byte ` +
        "bound. Introduce messageSampleFirstN (messagecensus.go) and " +
        "re-measure. Not written.",
    );
  }
  await mkdir(dirname(messagesArtifactPath), { recursive: true });
  const tmp = `${messagesArtifactPath}.tmp-${process.pid}`;
  await writeFile(tmp, json, "utf8");
  await rename(tmp, messagesArtifactPath);
}

/**
 * `pnpm replay:inventory -- --emit-messages` (Task 2, 01.3-12) — the ONE
 * place layer 3 is emitted, mirroring `--measure-sampling`'s own shape: a
 * single standalone `--census-json --census-messages` pass over the probe
 * replay (or `--replay <file>` for a different on-disk replay), merged
 * into whatever the artifact already accumulates, rendered, written. The
 * budget check (wall clock with/without the flag, and the emitted file's
 * size) is printed so the SUMMARY can quote it rather than assume it.
 */
async function emitMessages(replayName: string): Promise<void> {
  const demPath = join(replayDir, replayName);

  const withoutStart = Date.now();
  await runStandaloneCensusJSON(demPath, "adaptive");
  const withoutMs = Date.now() - withoutStart;

  const withStart = Date.now();
  const census = await runStandaloneCensusJSON(
    demPath,
    "adaptive",
    undefined,
    true,
  );
  const withMs = Date.now() - withStart;

  if (census.messages === undefined) {
    throw new Error(
      "census carries no messages section — was the binary built before " +
        "Task 2 (01.3-12)?",
    );
  }
  console.log(
    `budget: without --census-messages ${withoutMs}ms, with it ${withMs}ms ` +
      `(${(withMs / Math.max(withoutMs, 1)).toFixed(2)}x)`,
  );

  const existing = await readMessagesArtifactIfPresent();
  const { merged, alreadyMerged } = mergeMessageObservation({
    previous: messagesAccumulatedFromArtifact(existing),
    census,
    observedOn: todayUTC(),
  });
  const rendered = renderMessageInventory({
    accumulated: merged,
    generatedOn: todayUTC(),
  });
  await writeMessagesArtifactChecked(rendered);
  const bytes = Buffer.byteLength(
    `${JSON.stringify(rendered, null, 2)}\n`,
    "utf8",
  );
  console.log(
    `wrote ${messagesArtifactPath} (${bytes.toLocaleString("en-US")} bytes, ` +
      `${MESSAGES_ARTIFACT_BYTE_BOUND.toLocaleString("en-US")}-byte bound) — ` +
      (alreadyMerged ? "already in the ledger" : "newly merged"),
  );

  const counts = messageCountsOf(rendered);
  console.log(
    `messages: ${counts.declaredCallbacks} declared callbacks (` +
      `${counts.declaredMessageTypes} distinct types), ${counts.observedCallbacks} ` +
      `observed, ${counts.readCallbacks} read; domain ${counts.domain} / engine ` +
      `${counts.engine}; gameEvents declared ${counts.gameEvents.declared} / ` +
      `observed ${counts.gameEvents.observed} / read ${counts.gameEvents.read}`,
  );

  const [combatLogArtifact, entityArtifact] = await Promise.all([
    readArtifactIfPresent(),
    readEntityArtifactIfPresent(),
  ]);
  const summaries: Parameters<typeof renderInventoryIndex>[0] = {
    messages: counts,
  };
  if (combatLogArtifact !== undefined)
    summaries.combatLog = countsOf(combatLogArtifact);
  if (entityArtifact !== undefined)
    summaries.entities = entityCountsOf(entityArtifact);
  await writeJSONAtomic(
    indexPath,
    renderInventoryIndex(
      summaries,
      todayUTC(),
      rendered.manta,
      await readExistingPatchRecord(),
    ),
  );
}

/**
 * Spawns the parser in STANDALONE `--census-json` mode (never the folded
 * `--census-out` pass, which always runs the shipped default `adaptive` —
 * `positions.go`'s own note) — the only door to an `exhaustive` census, and
 * also used for the instrument-control `adaptive` run so both come from the
 * SAME code path `replaySchemaDump.ts` already uses (parsed before writing,
 * so a truncated or non-JSON stdout fails here rather than landing as a
 * corrupt artifact). `focus`, when given, is `--census-focus=<substring>`
 * (Task 4, 01.3-11, D-03) — scopes ENTITY COLLECTION itself, not only what
 * a text census prints. `includeMessages` (Task 2, 01.3-12, D-04) passes
 * `--census-messages` — layer 3, opt-in, OFF by default (`undefined`
 * behaves exactly as before this parameter existed).
 */
export function runStandaloneCensusJSON(
  demPath: string,
  mode: "adaptive" | "exhaustive",
  focus?: string,
  includeMessages?: boolean,
): Promise<CensusDocument> {
  return new Promise((resolve, reject) => {
    const args = [demPath, "--census-json", `--census-key-union=${mode}`];
    if (focus !== undefined) args.push(`--census-focus=${focus}`);
    if (includeMessages === true) args.push("--census-messages");
    const child = spawnGoParser(parserDir, args);
    let stdout = "";
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      stdout += chunk;
    });
    let stderr = "";
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk: string) => {
      stderr += chunk;
    });
    child.on("close", (code) => {
      if (code !== 0) {
        reject(
          new Error(
            `replay-parser --census-json --census-key-union=${mode} exited ` +
              `${code ?? "unknown"}: ${stderr.trim()}`,
          ),
        );
        return;
      }
      if (stderr.trim() !== "") {
        // printSamplingReport's stderr text half — an operator reading the
        // run live, not an error; passed through rather than swallowed.
        console.error(stderr.trim());
      }
      try {
        resolve(JSON.parse(stdout) as CensusDocument);
      } catch (error) {
        reject(
          new Error(
            `could not parse --census-key-union=${mode} output as JSON: ` +
              `${error instanceof Error ? error.message : String(error)}`,
          ),
        );
      }
    });
  });
}

/**
 * The exhaustive reference run's own scope (Task 4, 01.3-11, D-03) — the
 * fallback `CensusJSON`'s doc comment names, MEASURED necessary rather than
 * assumed: an UNSCOPED exhaustive pass over the probe replay (426 classes,
 * `Map()` on every update of every entity) did not finish inside multiple
 * hours of wall clock on the development machine, which is well past any
 * reasonable operator's patience for a routine generation step. Scoped to
 * the hero classes — "where the 272-versus-19 number lives" (the plan's own
 * words) — the SAME run completes in minutes. This is not a downgrade of
 * the measurement: the three key-union counts this scope produces are
 * exactly comparable to each other (nested by construction, same pass), and
 * `sampling.scope` in the artifact states plainly that they describe the
 * hero classes, never the whole replay — a scoped number is never quoted as
 * a whole-replay one.
 */
const EXHAUSTIVE_RUN_FOCUS = "CDOTA_Unit_Hero_";

/**
 * `--measure-sampling` (Task 4, 01.3-11, D-03) — the ONE place the
 * sampling-step measurement is taken. See the module doc comment for the
 * three-step order this function performs, in order: instrument control,
 * exhaustive reference run, write + re-render.
 */
async function measureSampling(): Promise<void> {
  const demPath = join(replayDir, PROBE_REPLAY);

  console.log(
    `instrument control: adaptive census over the probe replay (${PROBE_REPLAY}, unscoped)...`,
  );
  const adaptive = await runStandaloneCensusJSON(demPath, "adaptive");
  const heroClasses = Object.keys(adaptive.entities ?? {}).filter((name) =>
    name.startsWith("CDOTA_Unit_Hero_"),
  );
  const combatLogTypes = Object.keys(adaptive.combatLog);
  if (
    heroClasses.length !== EXPECTED_PROBE_HERO_CLASSES ||
    combatLogTypes.length !== EXPECTED_PROBE_COMBATLOG_TYPES
  ) {
    // SPEC-0087 § Verification protocol item 6: any run that reports on the
    // absent must first reproduce the present, or the run is VOID and
    // reports nothing about the sampling gap.
    throw new Error(
      "instrument control FAILED — the run is VOID (SPEC-0087 § " +
        "Verification protocol item 6): expected " +
        `${EXPECTED_PROBE_HERO_CLASSES} hero classes / ` +
        `${EXPECTED_PROBE_COMBATLOG_TYPES} combat-log types, observed ` +
        `${heroClasses.length} / ${combatLogTypes.length} on ${PROBE_REPLAY}.`,
    );
  }
  console.log(
    `instrument control OK: ${heroClasses.length} hero classes, ` +
      `${combatLogTypes.length} combat-log types reproduced.`,
  );

  console.log(
    `exhaustive reference run over the probe replay, scoped to ` +
      `"${EXHAUSTIVE_RUN_FOCUS}" — a MEASUREMENT mode (Map() on every ` +
      "update of every matching entity); an UNSCOPED pass over all 426 " +
      "classes did not finish within multiple hours and is not attempted " +
      "here...",
  );
  const exhaustive = await runStandaloneCensusJSON(
    demPath,
    "exhaustive",
    EXHAUSTIVE_RUN_FOCUS,
  );
  if (exhaustive.sampling === undefined) {
    throw new Error(
      "exhaustive census carries no sampling block — was the binary built " +
        "before Task 2 (01.3-11)?",
    );
  }
  console.log(
    `exhaustive run: keyUnion=${JSON.stringify(exhaustive.sampling.keyUnion)} ` +
      `elapsed=${exhaustive.sampling.elapsedSeconds}s scope=${exhaustive.sampling.scope}`,
  );

  const existing = await readEntityArtifactIfPresent();
  const rendered = renderEntityInventory({
    accumulated: entityAccumulatedFromArtifact(existing),
    readPatterns: readEntityReadPatterns(),
    sampling: exhaustive.sampling,
    generatedOn: todayUTC(),
    extraFullSignatureClasses: currentFullSignatureClasses(existing),
  });
  await writeEntityArtifactChecked(rendered);
  const combatLogArtifact = await readArtifactIfPresent();
  await writeJSONAtomic(
    indexPath,
    renderInventoryIndex(
      combatLogArtifact === undefined
        ? { entities: entityCountsOf(rendered) }
        : {
            combatLog: countsOf(combatLogArtifact),
            entities: entityCountsOf(rendered),
          },
      todayUTC(),
      undefined,
      await readExistingPatchRecord(),
    ),
  );
  console.log(
    `wrote ${entitiesArtifactPath} (${JSON.stringify(entityCountsOf(rendered))}) with the measured sampling block`,
  );
}

export function countsOf(rendered: CombatLogInventory): InventoryLayerCounts {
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
export async function writeJSONAtomic(
  path: string,
  value: unknown,
): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const tmp = `${path}.tmp-${process.pid}`;
  await writeFile(tmp, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  await rename(tmp, path);
}

export function todayUTC(): string {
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

    // Task 4, 01.3-11, D-01/D-03/D-10: every replay this observer sees also
    // feeds LAYER 2. Skipped only when no entities artifact exists yet —
    // this observer's census is ALWAYS the adaptive folded pass
    // (`positions.go`'s own note: it "always runs the shipped default"),
    // never exhaustive, so it can never MEASURE the `sampling` block layer
    // 2 requires; that block is written once by `--measure-sampling` and
    // every ordinary merge afterward carries it forward untouched. Running
    // `--measure-sampling` before the first `--census-only` pass on a fresh
    // artifact is therefore the required order, not a suggestion — see the
    // module doc comment.
    let entityRendered: EntityInventory | undefined;
    const existingEntities = await readEntityArtifactIfPresent();
    if (existingEntities !== undefined) {
      const { merged: entityMerged, alreadyMerged: entityAlreadyMerged } =
        mergeEntityObservation({
          previous: entityAccumulatedFromArtifact(existingEntities),
          census: doc,
          observedOn: today(),
        });
      entityRendered = renderEntityInventory({
        accumulated: entityMerged,
        readPatterns: readEntityReadPatterns(),
        sampling: existingEntities.sampling,
        generatedOn: today(),
        extraFullSignatureClasses:
          currentFullSignatureClasses(existingEntities),
      });
      await writeEntityArtifactChecked(entityRendered);
      log(
        `${demPath}: entities — ` +
          (entityAlreadyMerged ? "already in the ledger" : "newly merged"),
      );
    }

    // D-01/D-02/D-04, fixed 01.3-15 Task 3: this observer runs on EVERY
    // `replay:reparse-local` pass (the weekly operator routine per
    // docs/RUNBOOK.md § 1c), and `renderInventoryIndex` treats an OMITTED
    // layer key as "not yet emitted" — so leaving `messages` out here, as
    // this call did before this fix, silently WIPED the messages row from
    // the index on every ordinary re-parse even though
    // `replay-inventory-messages.json` itself stayed completely intact.
    // Read it the same way `emitMessages`'s own writer already does (above)
    // so a layer this observer does not itself produce still survives the
    // index it writes.
    const messagesArtifact = await readMessagesArtifactIfPresent();
    const indexSummaries: Parameters<typeof renderInventoryIndex>[0] = {
      combatLog: countsOf(rendered),
    };
    if (entityRendered !== undefined) {
      indexSummaries.entities = entityCountsOf(entityRendered);
    }
    if (messagesArtifact !== undefined) {
      indexSummaries.messages = messageCountsOf(messagesArtifact);
    }

    await writeJSONAtomic(
      indexPath,
      renderInventoryIndex(
        indexSummaries,
        today(),
        // Same fix, same root cause: this call passed a literal `undefined`
        // for the manta version too, dropping it from the index on every
        // ordinary re-parse. `doc.declared.manta` is the census this very
        // observation came from, so it is the version its own row is about.
        doc.declared.manta,
        await readExistingPatchRecord(),
      ),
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

function printEntitySummary(artifact: EntityInventory): void {
  const counts = entityCountsOf(artifact);
  console.log(
    `entities: classes ${counts.classes} (${counts.fullSignatureClasses} full-signature) / ` +
      `pairs ${counts.pairs} / read ${counts.readPairs}`,
  );
  console.log(
    `entities sampling: censusSampleEvery=${artifact.sampling.censusSampleEvery} ` +
      `keyUnion=${JSON.stringify(artifact.sampling.keyUnion)} scope=${artifact.sampling.scope}`,
  );
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    args: process.argv.slice(2).filter((arg) => arg !== "--"),
    options: {
      summary: { type: "boolean" },
      "measure-sampling": { type: "boolean" },
      "emit-messages": { type: "boolean" },
      replay: { type: "string" },
    },
  });

  if (values["measure-sampling"] === true) {
    await measureSampling();
    return;
  }

  if (values["emit-messages"] === true) {
    await emitMessages(values.replay ?? PROBE_REPLAY);
    return;
  }

  const artifact = await readArtifactIfPresent();
  const entityArtifact = await readEntityArtifactIfPresent();
  const messagesArtifact = await readMessagesArtifactIfPresent();

  if (values.summary === true) {
    if (
      artifact === undefined &&
      entityArtifact === undefined &&
      messagesArtifact === undefined
    ) {
      console.log(
        "No inventory artifact yet — run `pnpm replay:reparse-local` " +
          "(or `-- --census-only`) first.",
      );
      return;
    }
    if (artifact !== undefined) {
      printSummary(artifact);
      await printCoveragePair(artifact);
    }
    if (entityArtifact !== undefined) {
      printEntitySummary(entityArtifact);
    } else {
      console.log(
        "entities: no artifact yet — run `pnpm replay:inventory -- " +
          "--measure-sampling` then `pnpm replay:reparse-local -- --census-only`",
      );
    }
    if (messagesArtifact !== undefined) {
      const counts = messageCountsOf(messagesArtifact);
      console.log(
        `messages: declared ${counts.declaredCallbacks} / observed ` +
          `${counts.observedCallbacks} / read ${counts.readCallbacks}; ` +
          `gameEvents declared ${counts.gameEvents.declared} / observed ` +
          `${counts.gameEvents.observed} / read ${counts.gameEvents.read}`,
      );
    } else {
      console.log(
        "messages: no artifact yet — run `pnpm replay:inventory -- --emit-messages`",
      );
    }
    return;
  }

  if (
    artifact === undefined &&
    entityArtifact === undefined &&
    messagesArtifact === undefined
  ) {
    console.log("No inventory artifact yet to re-render.");
    return;
  }

  let rendered: CombatLogInventory | undefined;
  if (artifact !== undefined) {
    rendered = renderCombatLogInventory({
      accumulated: accumulatedFromArtifact(artifact),
      declared: declaredFromArtifact(artifact),
      read: await readContractReads(),
      generatedOn: todayUTC(),
    });
    await writeJSONAtomic(artifactPath, rendered);
    console.log(
      `re-rendered ${artifactPath} against the current contract.json § reads ` +
        "(declared carries forward from the last census — a manta bump is " +
        "invisible here until something parses)",
    );
  }

  let entityRendered: EntityInventory | undefined;
  if (entityArtifact !== undefined) {
    entityRendered = renderEntityInventory({
      accumulated: entityAccumulatedFromArtifact(entityArtifact),
      readPatterns: readEntityReadPatterns(),
      sampling: entityArtifact.sampling,
      generatedOn: todayUTC(),
      extraFullSignatureClasses: currentFullSignatureClasses(entityArtifact),
    });
    await writeEntityArtifactChecked(entityRendered);
    console.log(
      `re-rendered ${entitiesArtifactPath} against the current parser source ` +
        "(declared/sampling carry forward from the last census — a manta " +
        "bump or a fresh --measure-sampling run is invisible here)",
    );
  }

  let messagesRendered: MessageInventory | undefined;
  if (messagesArtifact !== undefined) {
    messagesRendered = renderMessageInventory({
      accumulated: messagesAccumulatedFromArtifact(messagesArtifact),
      generatedOn: todayUTC(),
    });
    await writeMessagesArtifactChecked(messagesRendered);
    console.log(
      `re-rendered ${messagesArtifactPath} (declared/family/domain/read carry ` +
        "forward from the last --emit-messages census)",
    );
  }

  const summaries: Parameters<typeof renderInventoryIndex>[0] = {};
  if (rendered !== undefined) summaries.combatLog = countsOf(rendered);
  if (entityRendered !== undefined)
    summaries.entities = entityCountsOf(entityRendered);
  if (messagesRendered !== undefined)
    summaries.messages = messageCountsOf(messagesRendered);
  await writeJSONAtomic(
    indexPath,
    renderInventoryIndex(
      summaries,
      todayUTC(),
      messagesRendered?.manta,
      await readExistingPatchRecord(),
    ),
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
