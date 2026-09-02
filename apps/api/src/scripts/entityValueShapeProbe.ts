import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { familiesOf } from "../corpus/entityFamilyCollapse";
import {
  DEFAULT_SHAPE_BAR,
  classifyFamilyShape,
  mergeFamilyProfile,
  shuffledEnumerationControl,
  type EnumeratedFamilySample,
  type FamilyShape,
} from "../corpus/entityValueShape";
import { ENTITY_VALUES_FILE } from "../corpus/inventoryMerge";
import type {
  EntityClassInventoryEntry,
  EntityInventory,
  EntityPropertyInventoryEntry,
} from "../corpus/inventoryMerge";

/**
 * ```
 * pnpm probe:entity-shapes -- --class <name> [--family <key>] [--json]
 * ```
 *
 * The rung-1 batch referee for the entity-layer batch bar
 * (`docs/REPLAY-FIELD-BARS.md` § "The entity-layer batch bar", 01.7-09),
 * pre-registered BEFORE this script's first run. **0 vendor calls.** Reads
 * `data/inventory/replay-inventory-entities.json` (the uncommitted value accumulator, ADR-0030) only — a census value-count
 * histogram, never a live match. Default scope: `CDOTAGamerulesProxy` (the
 * 139 `m_pGameRules.*` families this plan measures); `--class`/`--family`
 * scope a run to a different class or a single family, for reuse by
 * `01.7-10`/`01.7-11`.
 *
 * Every family is classified by `classifyFamilyShape`
 * (`apps/api/src/corpus/entityValueShape.ts`) — a pure, unit-tested function
 * this script only feeds and prints. The classifier NEVER receives a
 * family's name, only its measured profile, so a plausible name cannot leak
 * into a verdict even by accident.
 *
 * Two required extras, printed regardless of `--class`:
 *
 * - `## Irregularities` — the two flagged asymmetries
 *   (`01.7-RESEARCH.md` § Obligation 1): `m_vecInGameHeroKillBitmask` /
 *   `m_vecInitialHeroKillBitmask` (6 members observed, `CDOTA_Unit_Hero_SkeletonKing`)
 *   and `m_vecPlayerData` (12) vs `m_vecPlayerTeamData` (10, both
 *   `CDOTA_PlayerResource`) — read directly from the inventory every run, so
 *   a widened census that changes these counts is caught the next time this
 *   probe runs, not only in the bar's own prose.
 * - A `CONTROL` line — `shuffledEnumerationControl` over every family this
 *   run classified `enumerated`. A failing control VOIDS every classification
 *   this run produced and exits non-zero (`docs/REPLAY-FIELD-BARS.md`'s own
 *   pre-registered kill threshold, `>=50%` shuffled-enumerated rate).
 */

const here = dirname(fileURLToPath(import.meta.url));

const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    class: { type: "string", default: "CDOTAGamerulesProxy" },
    family: { type: "string" },
    json: { type: "boolean", default: false },
    root: { type: "string" },
  },
});

const repoRoot =
  values.root !== undefined ? resolve(values.root) : join(here, "../../../..");
const targetClass = values.class as string;
const targetFamily = values.family as string | undefined;
const asJson = values.json === true;

// The VALUES accumulator, not the committed names projection (ADR-0030):
// this probe reads presentOn/valueSet rows, which only the uncommitted
// file carries.
const entitiesPath = join(repoRoot, ENTITY_VALUES_FILE);

if (!existsSync(entitiesPath)) {
  console.error(
    `${entitiesPath} is missing — it is the uncommitted value accumulator ` +
      "(ADR-0030); run `pnpm replay:reparse-local -- --census-only` to rebuild " +
      "it from the preserved .dem files.",
  );
  process.exit(1);
}

// ------------------------------------------------------------- inventory IO

const inventory = JSON.parse(
  readFileSync(entitiesPath, "utf8"),
) as EntityInventory;

const entitiesReplayPopulation = inventory.observed.replays.length;

// ----------------------------------------------------------------- families

const cls = inventory.classes[targetClass];
if (cls === undefined) {
  console.error(
    `class "${targetClass}" is not in ${entitiesPath} — no families to run.`,
  );
  process.exit(1);
}

const familyMap = familiesOf(cls.propertyNames);
const familyEntries = targetFamily
  ? [...familyMap.entries()].filter(([family]) => family === targetFamily)
  : [...familyMap.entries()];

if (targetFamily !== undefined && familyEntries.length === 0) {
  console.error(
    `family "${targetFamily}" not found on class "${targetClass}".`,
  );
  process.exit(1);
}

interface FamilyResult {
  family: string;
  memberCount: number;
  sampleCount: number;
  replayCount: number;
  shape: FamilyShape;
}

const results: FamilyResult[] = [];

for (const [family, members] of familyEntries.sort(([a], [b]) =>
  a.localeCompare(b),
)) {
  const profile = mergeFamilyProfile(
    members
      .map((m) => cls.properties[m])
      .filter((m): m is EntityPropertyInventoryEntry => m !== undefined),
  );
  const shape = classifyFamilyShape(profile, DEFAULT_SHAPE_BAR);
  results.push({
    family,
    memberCount: members.length,
    sampleCount: profile.sampleCount,
    replayCount: profile.replayCount,
    shape,
  });
}

// ------------------------------------------------------------------ output

function shapeFigure(shape: FamilyShape): string {
  switch (shape.kind) {
    case "constant":
      return `constant \`${shape.value}\` (${shape.sampleCount})`;
    case "enumerated": {
      const cap = 8;
      const shown = shape.values
        .slice(0, cap)
        .map((v) => `${v.value}=${v.count}`)
        .join(", ");
      const more =
        shape.values.length > cap
          ? `, +${shape.values.length - cap} more (capped at ${cap} shown)`
          : "";
      return `enumerated {${shown}${more}} / ${shape.total}`;
    }
    case "counter":
      return `counter, monotone ${(shape.monotoneRate * 100).toFixed(1)}% (${shape.pairs} pairs)`;
    case "clock-coupled":
      return `clock-coupled, r=${shape.correlation.toFixed(3)} vs threshold ${shape.threshold}`;
    case "continuous":
      return `continuous [${shape.min}, ${shape.median ?? "median unavailable"}, ${shape.max}] / ${shape.sampleCount}`;
    case "undecidable":
      return `undecidable — ${shape.reason} (${shape.sampleCount}/${shape.replayCount})`;
  }
}

if (!asJson) {
  console.log(`# Entity value-shape probe — ${targetClass} (0 vendor calls)\n`);
  console.log(
    `Entities layer replay population: **${entitiesReplayPopulation} / 143** ` +
      "(the combat-log layer's own population) — every denominator in this " +
      "run divides by the SMALLER, entities-layer figure.\n",
  );
  console.log(`${results.length} families (class \`${targetClass}\`).\n`);
  console.log("| family | members | samples | replays | shape |");
  console.log("| --- | ---: | ---: | ---: | --- |");
  for (const r of results) {
    console.log(
      `| \`${r.family}\` | ${r.memberCount} | ${r.sampleCount} | ${r.replayCount} | ${shapeFigure(r.shape)} |`,
    );
  }
  console.log("");

  const byKind = new Map<string, number>();
  for (const r of results)
    byKind.set(r.shape.kind, (byKind.get(r.shape.kind) ?? 0) + 1);
  console.log(
    "Summary: " +
      [...byKind.entries()].map(([kind, n]) => `${kind}=${n}`).join(", ") +
      ` (${results.length} total).\n`,
  );
}

// -------------------------------------------------------------- irregularities

/** The distinct INDEX slots (e.g. `0000`, `0001`) under a `prefix.` array
 * container — never the raw sub-field count. `m_vecPlayerData.0000.m_bIsBot`
 * and `m_vecPlayerData.0000.m_bFakeClient` share ONE index slot, and a naive
 * "every name starting with the prefix" count would report 336 raw sub-field
 * paths where the plan's own numbers (12/10/6/6) are SLOT counts. */
function memberIndices(names: readonly string[], prefix: string): string[] {
  const indices = new Set<string>();
  for (const n of names) {
    if (!n.startsWith(prefix)) continue;
    const rest = n.slice(prefix.length);
    const index = rest.split(".")[0];
    if (index !== undefined && index !== "") indices.add(index);
  }
  return [...indices].sort();
}

/** Every property path directly at `prefix + index` (a LEAF-index array, e.g.
 * `m_vecInGameHeroKillBitmask.0000` — the census key IS the leaf) OR, when no
 * such direct key exists, every property path at `prefix + index + "."` (a
 * CONTAINER-index array, e.g. `m_vecPlayerData.0000.m_bIsBot` — the index
 * holds many sub-fields, none of which is "the" value on its own). */
function memberPropertiesAt(
  irrCls: EntityClassInventoryEntry,
  prefix: string,
  index: string,
): EntityPropertyInventoryEntry[] {
  const direct = irrCls.properties[`${prefix}${index}`];
  if (direct !== undefined) return [direct];
  const subPrefix = `${prefix}${index}.`;
  return Object.entries(irrCls.properties)
    .filter(([name]) => name.startsWith(subPrefix))
    .map(([, entry]) => entry);
}

function reportIrregularity(
  label: string,
  className: string,
  prefixes: readonly string[],
): void {
  const irrCls = inventory.classes[className];
  if (irrCls === undefined) {
    console.log(`- **${label}**: class \`${className}\` not in this artifact.`);
    return;
  }
  for (const prefix of prefixes) {
    const indices = memberIndices(irrCls.propertyNames, prefix);
    if (indices.length === 0) {
      console.log(`- **${prefix}**: not present on \`${className}\`.`);
      continue;
    }

    // A LEAF-index array (bitmasks): every index resolves to exactly one
    // scalar property, so a union of observed values is meaningful. A
    // CONTAINER-index array (roster data): each index holds many
    // heterogeneous sub-fields, so a value union across them means nothing —
    // report the per-slot FILL RATE instead (the signal that actually
    // distinguishes the ten playing slots from any extra ones).
    const perIndexProps = indices.map((idx) => ({
      idx,
      props: memberPropertiesAt(irrCls, prefix, idx),
    }));
    const isLeafIndex = perIndexProps.every(({ props }) => props.length === 1);

    if (isLeafIndex) {
      let totalPresent = 0;
      let totalSamples = 0;
      let maxReplays = 0;
      const valueUnion = new Set<string>();
      for (const { props } of perIndexProps) {
        for (const row of props[0]?.observed?.byBuild ?? []) {
          totalPresent += row.presentOn;
          totalSamples += row.ofSamples;
          maxReplays = Math.max(maxReplays, row.replays);
          for (const v of row.valueSet ?? [])
            valueUnion.add(v.split("=")[0] ?? v);
        }
      }
      const distinctValuesLine =
        valueUnion.size <= 5
          ? `values observed: {${[...valueUnion].join(", ")}}`
          : `${valueUnion.size} distinct values observed`;
      console.log(
        `- **${prefix}${FAMILY_PLACEHOLDER}**: ${indices.length} members ` +
          `(indices ${indices[0]}-${indices.at(-1)}), ${totalPresent}/${totalSamples} ` +
          `samples across ${maxReplays} replay(s), ${distinctValuesLine} — ` +
          `${valueUnion.size <= 1 ? "UNEXPLAINED (single value, no cross-field signal to test)" : "see the bar's own confrontation clause"}.`,
      );
    } else {
      const fillRates = perIndexProps.map(({ idx, props }) => {
        let present = 0;
        let samples = 0;
        for (const entry of props) {
          for (const row of entry.observed?.byBuild ?? []) {
            present += row.presentOn;
            samples += row.ofSamples;
          }
        }
        const rate = samples === 0 ? 0 : present / samples;
        return { idx, present, samples, rate };
      });
      const line = fillRates
        .map((f) => `${f.idx}=${(f.rate * 100).toFixed(0)}%`)
        .join(", ");
      console.log(
        `- **${prefix}${FAMILY_PLACEHOLDER}**: ${indices.length} members ` +
          `(indices ${indices[0]}-${indices.at(-1)}), per-slot fill rate ` +
          `(presentOn/ofSamples, summed across each slot's own sub-fields): ${line} ` +
          "— see the bar's own confrontation clause.",
      );
    }
  }
}

const FAMILY_PLACEHOLDER = ".N";

if (!asJson) {
  console.log("## Irregularities\n");
  console.log(
    "The two flagged asymmetries (`01.7-RESEARCH.md` § Obligation 1), read " +
      "directly from this artifact every run — never copied from the bar's own prose:\n",
  );
  reportIrregularity("hero-kill bitmasks", "CDOTA_Unit_Hero_SkeletonKing", [
    "m_vecInGameHeroKillBitmask.",
    "m_vecInitialHeroKillBitmask.",
  ]);
  reportIrregularity("player roster arrays", "CDOTA_PlayerResource", [
    "m_vecPlayerData.",
    "m_vecPlayerTeamData.",
  ]);
  console.log("");
}

// -------------------------------------------------------------------- control

const enumeratedSamples: EnumeratedFamilySample[] = results
  .filter(
    (
      r,
    ): r is FamilyResult & {
      shape: Extract<FamilyShape, { kind: "enumerated" }>;
    } => r.shape.kind === "enumerated",
  )
  .map((r) => ({
    family: r.family,
    sampleCount: r.sampleCount,
    valueCounts: r.shape.values,
  }));

const control = shuffledEnumerationControl(enumeratedSamples);

if (!asJson) {
  console.log(
    `CONTROL — shuffled-enumeration: ${control.shuffledEnumeratedCount}/${control.tested} ` +
      `(${(control.rate * 100).toFixed(1)}%) of families classified \`enumerated\` also look ` +
      `enumerated under a shuffled draw from every OTHER sampled family's own observations ` +
      `— kill threshold 50.0% — ${control.pass ? "PASS" : "FAILED"}.`,
  );
}

if (asJson) {
  // Printed LAST and ALONE — the record-authoring step parses stdout as one
  // JSON document, so nothing else may share stdout in --json mode.
  console.log(
    JSON.stringify(
      {
        class: targetClass,
        entitiesReplayPopulation,
        families: results,
        shuffledEnumerationControl: control,
      },
      null,
      2,
    ),
  );
}

if (!control.pass) {
  console.error(
    "\nCONTROL FAILED — classifications VOID. The `enumerated` ceiling is " +
      "describing the corpus's general value distribution, not this run's " +
      "own families. No records may be authored from this run's output.",
  );
  process.exit(1);
}

process.exit(0);
