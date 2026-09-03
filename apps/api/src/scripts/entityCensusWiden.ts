import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

import { familiesOf } from "../corpus/entityFamilyCollapse";
import { spawnGoParser } from "../corpus/goParserLauncher";
import {
  currentFullSignatureClasses,
  mergeEntityObservation,
  messageCountsOf,
  renderEntityInventory,
  renderInventoryIndex,
  type CensusDocument,
  type EntityInventory,
} from "../corpus/inventoryMerge";
import {
  ENTITY_ARTIFACT_BYTE_BOUND,
  countsOf,
  entitiesArtifactPath,
  entityAccumulatedFromArtifact,
  entityCountsOf,
  indexPath,
  parserDir,
  readArtifactIfPresent,
  readEntityArtifactIfPresent,
  readEntityReadPatterns,
  readExistingMantaVersion,
  readExistingPatchRecord,
  readMessagesArtifactIfPresent,
  replayDir,
  runStandaloneCensusJSON,
  todayUTC,
  writeEntityArtifactChecked,
  writeJSONAtomic,
} from "./replayInventory";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, "../../../..");
const ledgerPath = join(repoRoot, "docs/archive/registries/REPLAY-FIELD-BARS.md");

/**
 * ```
 * pnpm replay:census-widen                  # run every tier, in order, until a ceiling is hit
 * pnpm replay:census-widen -- --tier T1     # run exactly one tier
 * pnpm replay:census-widen -- --dry-run     # print the plan, 0 parse cost
 * ```
 *
 * D-23's widening (01.7-04) — the entity census re-run this file's own
 * plan pre-registers in `docs/REPLAY-FIELD-BARS.md` § "The entity census
 * widening (D-23)" BEFORE this script's first real run ever happens. This
 * runs the FOUR named tiers (T1..T4) under a per-tier 45-minute and
 * whole-task 4-hour wall-clock ceiling, and a 60 MB artifact-byte ceiling
 * (`ENTITY_ARTIFACT_BYTE_BOUND`), catching `docs/generated/replay-inventory-entities.json`'s
 * `signatureScope: "full"` population up from twelve classes toward the
 * 1,013 the corpus already names.
 *
 * **The census re-run never changes `censusMatches`'s default branch**
 * (`services/replay-parser/internal/parse/census.go`) — every ordinary
 * `replay:acquire`/`replay:reparse-local` parse costs exactly what it costs
 * today. Widening happens by calling the census repeatedly with a NEW,
 * purely ADDITIVE `focus` value: a `"list:"`-prefixed, comma-separated EXACT
 * class-name list (`censusMatches`'s new alternate branch), never a prefix.
 *
 * **Why each tier targets a DIFFERENT, not-yet-merged on-disk replay.**
 * `mergeEntityObservation` is idempotent BY REPLAY IDENTITY (Rule 2 of its
 * own six merge rules) — re-merging the SAME replay a second time
 * (T2's `focus` after T1 already merged it) would silently no-op and
 * contribute nothing, however different T2's `focus` is from T1's. Each
 * tier is therefore assigned its OWN not-yet-merged `.dem` from
 * `data/replays/` — which also directly serves 01.7-04 Task 3's Half A
 * (catching the entities layer's replay population up), since every tier
 * that completes adds one more replay to `observed.replays`.
 *
 * **0 vendor calls, by construction** — no vendor-client package import, no
 * outbound HTTP call helper, asserted by this file's own `<verify>` grep
 * (which greps this file for those two literal patterns; spelling either
 * one out in THIS sentence would trip its own check, so this comment
 * deliberately does not — found 01.7-04 continuation session, when the
 * grep counted this doc comment's own prior wording as a hit).
 */

/** SPEC-0087 § Verification protocol item 6's own probe replay and counts — copied from `measureSampling`'s discipline (`replayInventory.ts`), not imported, since neither is exported there. */
const PROBE_REPLAY = "8916184747.dem.bz2";
const EXPECTED_PROBE_HERO_CLASSES = 10;
const EXPECTED_PROBE_COMBATLOG_TYPES = 20;

/** The ledger's own pre-registered ceilings (docs/REPLAY-FIELD-BARS.md § "The entity census widening (D-23)"). */
const PER_TIER_BUDGET_MS = 45 * 60 * 1000;
const WHOLE_TASK_BUDGET_MS = 4 * 60 * 60 * 1000;

interface Tier {
  name: "T1" | "T2" | "T3" | "T4";
  label: string;
  classes: string[];
}

/**
 * Classifies every currently-`namesOnly` class into its tier, by PREFIX,
 * mechanically — never hand-typed — against whatever the artifact ALREADY
 * names. Matches the pre-registered ledger counts (72/63/331/535) exactly
 * on the live artifact as of this plan's own commit; if the artifact grows
 * a new class before this script next runs, the counts printed here are
 * the ones that count, not the ledger's snapshot.
 */
function computeTiers(existing: EntityInventory): Tier[] {
  const namesOnly = Object.entries(existing.classes)
    .filter(([, entry]) => entry.signatureScope === "namesOnly")
    .map(([name]) => name)
    .sort();

  const t1 = namesOnly.filter((c) => c.startsWith("CDOTA_Unit_"));
  const t3 = namesOnly.filter((c) => c.startsWith("CDOTA_Item"));
  const t4 = namesOnly.filter((c) => c.startsWith("CDOTA_Ability"));
  const t2 = namesOnly.filter(
    (c) => !t1.includes(c) && !t3.includes(c) && !t4.includes(c),
  );

  return [
    {
      name: "T1",
      label:
        "CDOTA_Unit_* (couriers, creeps, wards, summons, other-hero classes)",
      classes: t1,
    },
    {
      name: "T2",
      label: "CDOTA_BaseNPC*/CDOTA_NPC* + engine/spawner singletons",
      classes: t2,
    },
    { name: "T3", label: "CDOTA_Item*", classes: t3 },
    { name: "T4", label: "CDOTA_Ability*", classes: t4 },
  ];
}

/** Every class name this run should refuse to widen a second time — already `full` before this invocation started. */
function alreadyFullSet(existing: EntityInventory): Set<string> {
  return new Set(currentFullSignatureClasses(existing));
}

/** The property NAMES that carry a real per-property row (i.e. this class's `signatureScope` is `full`) — the depth this widening exists to grow. */
function fullScopeRawNames(inv: EntityInventory): Set<string> {
  const names = new Set<string>();
  for (const cls of Object.values(inv.classes)) {
    if (cls.signatureScope !== "full") continue;
    for (const name of Object.keys(cls.properties)) names.add(name);
  }
  return names;
}

function renderedBytes(inv: EntityInventory): number {
  return Buffer.byteLength(`${JSON.stringify(inv, null, 2)}\n`, "utf8");
}

/**
 * `runStandaloneCensusJSON`'s own spawn logic, WITH a wall-clock timeout
 * that kills the child rather than waiting forever — the per-tier budget's
 * enforcement mechanism. A timeout resolves `{ timedOut: true }` rather
 * than rejecting; a genuine parser failure still rejects.
 */
function runScopedCensusWithTimeout(
  demPath: string,
  focus: string,
  timeoutMs: number,
): Promise<{
  census: CensusDocument | undefined;
  timedOut: boolean;
  elapsedMs: number;
}> {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const args = [
      demPath,
      "--census-json",
      "--census-key-union=exhaustive",
      `--census-focus=${focus}`,
    ];
    const child = spawnGoParser(parserDir, args);
    let stdout = "";
    let stderr = "";
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      child.kill();
      resolve({
        census: undefined,
        timedOut: true,
        elapsedMs: Date.now() - start,
      });
    }, timeoutMs);

    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk: string) => {
      stderr += chunk;
    });
    child.on("close", (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      const elapsedMs = Date.now() - start;
      if (code !== 0) {
        reject(
          new Error(
            `replay-parser --census-json --census-key-union=exhaustive exited ` +
              `${code ?? "unknown"}: ${stderr.trim()}`,
          ),
        );
        return;
      }
      try {
        resolve({
          census: JSON.parse(stdout) as CensusDocument,
          timedOut: false,
          elapsedMs,
        });
      } catch (error) {
        reject(
          new Error(
            `could not parse scoped exhaustive census output as JSON: ` +
              `${error instanceof Error ? error.message : String(error)}`,
          ),
        );
      }
    });
  });
}

async function instrumentControl(): Promise<void> {
  const demPath = join(replayDir, PROBE_REPLAY);
  if (!existsSync(demPath)) {
    throw new Error(
      `instrument control FAILED — the probe replay ${PROBE_REPLAY} is not ` +
        "on disk. The run is VOID (SPEC-0087 § Verification protocol item 6).",
    );
  }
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
      `${combatLogTypes.length} combat-log types reproduced — widening a ` +
      "drifted instrument would be worse than not widening at all.",
  );
}

/** Every `.dem.bz2` on disk NOT already merged into `existing.observed.replays`, sorted — one per tier, so no two tiers hit the idempotency-by-replay-identity guard against each other. */
function unmergedReplaysOnDisk(existing: EntityInventory): string[] {
  const merged = new Set(existing.observed.replays.map((r) => r.replay));
  return readdirSync(replayDir)
    .filter((f) => f.endsWith(".dem.bz2") && !merged.has(f))
    .sort();
}

function printDryRun(tiers: Tier[], only?: string): void {
  for (const tier of tiers) {
    if (only !== undefined && tier.name !== only) continue;
    console.log(
      `${tier.name} (${tier.label}): ${tier.classes.length} classes, 0 parse cost (--dry-run)`,
    );
    console.log(`  sample: ${tier.classes.slice(0, 5).join(", ")}`);
  }
}

/**
 * The final-index write, extracted so it has exactly one call site (the
 * previous version had this inline at the bottom of `main`, hand-built its
 * own `indexSummaries`, and passed a literal `undefined` for
 * `mantaVersion` — silently dropping BOTH the `messages` layer row and the
 * `mantaVersion` row from `docs/generated/replay-inventory-index.json` on
 * every run, discovered 01.7-04 continuation session when a widened
 * artifact reached disk and broke `replayInventoryIndex.test.ts`). Reused
 * by `--reindex-only`, which repairs an index without spending any tier's
 * census budget.
 *
 * `lastCensusManta` is the freshest `declared.manta` this invocation
 * actually observed (from a tier's own successful census); when no tier
 * ran (a `--reindex-only` repair, or every tier already `full`/skipped),
 * `readExistingMantaVersion` carries the PRIOR render's value through —
 * the same discipline `readExistingPatchRecord` already uses for `patch`.
 */
async function writeFinalIndex(
  entities: EntityInventory,
  lastCensusManta: string | undefined,
): Promise<void> {
  const combatLogArtifact = await readArtifactIfPresent();
  const messagesArtifact = await readMessagesArtifactIfPresent();
  const mantaVersion = lastCensusManta ?? (await readExistingMantaVersion());

  const indexSummaries: Parameters<typeof renderInventoryIndex>[0] = {
    entities: entityCountsOf(entities),
  };
  if (combatLogArtifact !== undefined) {
    indexSummaries.combatLog = countsOf(combatLogArtifact);
  }
  if (messagesArtifact !== undefined) {
    indexSummaries.messages = messageCountsOf(messagesArtifact);
  }

  await writeJSONAtomic(
    indexPath,
    renderInventoryIndex(
      indexSummaries,
      todayUTC(),
      mantaVersion,
      await readExistingPatchRecord(),
    ),
  );
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    args: process.argv.slice(2).filter((arg) => arg !== "--"),
    options: {
      tier: { type: "string" },
      "dry-run": { type: "boolean" },
      "reindex-only": { type: "boolean" },
    },
  });

  const existingAtStart = await readEntityArtifactIfPresent();
  if (existingAtStart === undefined) {
    throw new Error(
      "no entities artifact yet — run `pnpm replay:inventory -- " +
        "--measure-sampling` then `pnpm replay:reparse-local -- --census-only` first.",
    );
  }

  if (values["reindex-only"] === true) {
    // No census, no instrument control, no tier budget spent — repairs
    // `docs/generated/replay-inventory-index.json` from whatever the three
    // layer artifacts already on disk carry, and carries `mantaVersion`
    // through from the prior render (no fresh census ran this invocation).
    await writeFinalIndex(existingAtStart, undefined);
    console.log(
      `${indexPath} re-rendered from the on-disk layer artifacts — no census run (--reindex-only).`,
    );
    return;
  }

  const tiers = computeTiers(existingAtStart);
  console.log(
    "tier plan (measured against the live artifact, not the ledger's " +
      "snapshot): " +
      tiers.map((t) => `${t.name}=${t.classes.length}`).join(", "),
  );

  if (values["dry-run"] === true) {
    printDryRun(tiers, values.tier);
    return;
  }

  const tiersToRun =
    values.tier !== undefined
      ? tiers.filter((t) => t.name === values.tier)
      : tiers;
  if (tiersToRun.length === 0) {
    throw new Error(`--tier ${values.tier ?? ""} did not match T1..T4`);
  }

  try {
    await instrumentControl();
  } catch (error) {
    // The instrument control could not even START — a stricter failure than
    // a budget ceiling, and D-07's own discipline still applies: never
    // silently dropped, always a recorded RESULT. Every tier is unreached.
    recordInfrastructureStop(
      error instanceof Error ? error.message : String(error),
      tiersToRun,
    );
    return;
  }

  const replays = unmergedReplaysOnDisk(existingAtStart);
  console.log(
    `${replays.length} not-yet-merged replay(s) on disk available for ` +
      `tiering: ${replays.join(", ") || "(none)"}`,
  );

  const taskStart = Date.now();
  let current = existingAtStart;
  const alreadyFull = alreadyFullSet(existingAtStart);
  let replayIndex = 0;
  // The freshest `declared.manta` any tier's census actually returned this
  // run — `undefined` until the first tier completes. Fed to
  // `writeFinalIndex` below; `undefined` there falls back to the prior
  // render's own value via `readExistingMantaVersion`.
  let lastCensusManta: string | undefined;

  for (const tier of tiersToRun) {
    const wholeElapsed = Date.now() - taskStart;
    const wholeRemaining = WHOLE_TASK_BUDGET_MS - wholeElapsed;
    console.log(
      `\n=== ${tier.name} (${tier.label}): ${tier.classes.length} classes attempted ===`,
    );

    if (wholeRemaining <= 0) {
      recordStop(
        tier,
        "whole-task 4h ceiling",
        `${(wholeElapsed / 1000).toFixed(2)}s elapsed`,
        tiersToRun.slice(tiersToRun.indexOf(tier)),
      );
      break;
    }

    const replay = replays[replayIndex];
    if (replay === undefined) {
      recordStop(
        tier,
        "no unmerged replay available",
        `${replayIndex} replay(s) already assigned, ${replays.length} on disk`,
        tiersToRun.slice(tiersToRun.indexOf(tier)),
      );
      break;
    }
    replayIndex += 1;

    // Every class already full (the closed twelve, or a prior tier this
    // same invocation just widened) is excluded from THIS tier's attempted
    // list — it already carries a full signature and re-attempting it here
    // would double-count "classes attempted".
    const attempted = tier.classes.filter((c) => !alreadyFull.has(c));
    if (attempted.length === 0) {
      console.log(`${tier.name}: every class already full — nothing to do.`);
      continue;
    }

    const perTierBudget = Math.min(PER_TIER_BUDGET_MS, wholeRemaining);
    console.log(
      `${tier.name}: replay ${replay}, focus list of ${attempted.length} ` +
        `class(es), budget ${(perTierBudget / 60000).toFixed(1)} min...`,
    );

    const { census, timedOut, elapsedMs } = await runScopedCensusWithTimeout(
      join(replayDir, replay),
      `list:${attempted.join(",")}`,
      perTierBudget,
    );

    if (timedOut || census === undefined) {
      recordStop(
        tier,
        "per-tier 45min wall-clock ceiling",
        `${(elapsedMs / 1000).toFixed(2)}s elapsed against a ` +
          `${(perTierBudget / 60000).toFixed(1)}-min budget`,
        tiersToRun.slice(tiersToRun.indexOf(tier)),
      );
      break;
    }

    lastCensusManta = census.declared.manta;

    const reached = attempted.filter(
      (c) => (census.entities?.[c]?.entities ?? 0) > 0,
    );

    const bytesBefore = renderedBytes(current);
    const rawBefore = fullScopeRawNames(current);
    const familiesBefore = familiesOf([...rawBefore]).size;

    const { merged, alreadyMerged } = mergeEntityObservation({
      previous: entityAccumulatedFromArtifact(current),
      census,
      observedOn: todayUTC(),
    });
    if (alreadyMerged) {
      throw new Error(
        `${replay} was already merged into the entities layer — the ` +
          "unmerged-replay assignment above has a bug.",
      );
    }

    for (const c of reached) alreadyFull.add(c);
    const rendered = renderEntityInventory({
      accumulated: merged,
      readPatterns: readEntityReadPatterns(),
      sampling: current.sampling,
      generatedOn: todayUTC(),
      extraFullSignatureClasses: [...alreadyFull],
    });

    const bytesAfter = renderedBytes(rendered);
    if (bytesAfter > ENTITY_ARTIFACT_BYTE_BOUND) {
      for (const c of reached) alreadyFull.delete(c);
      recordStop(
        tier,
        "60 MB artifact-byte ceiling",
        `would be ${bytesAfter.toLocaleString("en-US")} bytes`,
        tiersToRun.slice(tiersToRun.indexOf(tier)),
      );
      break;
    }

    await writeEntityArtifactChecked(rendered);
    current = rendered;

    const rawAfter = fullScopeRawNames(rendered);
    const familiesAfter = familiesOf([...rawAfter]).size;

    console.log(
      `${tier.name} done: elapsed ${(elapsedMs / 1000).toFixed(2)}s | ` +
        `classes reached ${reached.length}/${attempted.length} | ` +
        `raw property names added ${rawAfter.size - rawBefore.size} | ` +
        `families added ${familiesAfter - familiesBefore} | ` +
        `artifact bytes ${bytesBefore.toLocaleString("en-US")} -> ` +
        `${bytesAfter.toLocaleString("en-US")}`,
    );
  }

  await writeFinalIndex(current, lastCensusManta);

  console.log(
    `\nfinal: ${entitiesArtifactPath} carries ` +
      `${entityCountsOf(current).fullSignatureClasses} full-signature classes ` +
      `(was ${entityCountsOf(existingAtStart).fullSignatureClasses} before this run).`,
  );
}

/**
 * Prints the D-23 stop line AND appends it verbatim to
 * `docs/REPLAY-FIELD-BARS.md` § "The entity census widening (D-23)" — a
 * sanctioned stop must survive the terminal session that produced it
 * (Task 2's own instruction). Appended, never inserted mid-section, so a
 * re-run's own stop line does not clobber a prior one.
 */
function recordStop(
  tier: Tier,
  ceiling: string,
  figure: string,
  unreachedTiers: Tier[],
): void {
  const unreachedPrefixes = unreachedTiers
    .map((t) => `${t.name} (${t.label})`)
    .join("; ");
  const line =
    `TIER STOPPED — budget exceeded: ${tier.name} hit the ${ceiling} (${figure}). ` +
    `Unreached: ${unreachedPrefixes}.`;
  appendStopLine(line);
}

/**
 * The referee could not even START — stricter than a budget ceiling
 * (`recordStop` above), since no tier ever ran. Still a RESULT under D-07,
 * never a silent drop: every tier this invocation was asked to run is
 * named as unreached, with the raw failure as the figure.
 */
function recordInfrastructureStop(
  reason: string,
  unreachedTiers: Tier[],
): void {
  const unreachedPrefixes = unreachedTiers
    .map((t) => `${t.name} (${t.label})`)
    .join("; ");
  const line =
    `TIER STOPPED — budget exceeded: instrument unavailable (the census ` +
    `could not run at all: ${reason}). Unreached: ${unreachedPrefixes}.`;
  appendStopLine(line);
}

function appendStopLine(line: string): void {
  console.log(line);
  const ledger = readFileSync(ledgerPath, "utf8");
  const marker = "## The entity census widening (D-23)";
  const idx = ledger.indexOf(marker);
  if (idx === -1) {
    throw new Error(
      `${marker} is missing from docs/archive/registries/REPLAY-FIELD-BARS.md — Task 1 must land first.`,
    );
  }
  const stampedLine = `\n**${new Date().toISOString().slice(0, 10)}:** ${line}\n`;
  if (ledger.includes(line)) return; // idempotent — never duplicate an identical stop line
  const nextHeading = ledger.indexOf("\n## ", idx + marker.length);
  const insertAt = nextHeading === -1 ? ledger.length : nextHeading;
  const updated =
    ledger.slice(0, insertAt) + stampedLine + ledger.slice(insertAt);
  writeFileSync(ledgerPath, updated, "utf8");
}

const isMainModule =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMainModule) {
  await main();
  process.exit(0);
}
