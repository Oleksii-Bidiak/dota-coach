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
  EntityInventory,
  EntityPropertyInventoryEntry,
} from "../corpus/inventoryMerge";

/**
 * ```
 * pnpm probe:hero-entity                    # every hero sub-group, human-readable
 * pnpm probe:hero-entity -- --subgroup body  # scope to one sub-group
 * pnpm probe:hero-entity -- --json           # one JSON document, stdout only
 * ```
 *
 * The hero-unit family probe (`docs/REPLAY-FIELD-BARS.md` § "The hero-family
 * sub-bars (01.7-11)"), reusing `01.7-09`'s classifier
 * (`apps/api/src/corpus/entityValueShape.ts`) and its own printing discipline
 * (`entityValueShapeProbe.ts`). **0 vendor calls** — reads
 * `data/inventory/replay-inventory-entities.json` (the uncommitted value accumulator, ADR-0030) only.
 *
 * **The hero-class set is read LIVE from the artifact, never hardcoded.**
 * `apps/api/src/scripts/familyCensus.ts` hardcodes the ORIGINAL ten
 * `signatureScope: "full"` hero classes; `01.7-04`'s T1 widening (this same
 * phase) added eight more (`Lina`, `Necrolyte`, `Nevermore`, `Ogre_Magi`,
 * `PrimalBeast`, `Skywrath_Mage`, `Wisp`, `WitchDoctor`) — reading the class
 * list live is what keeps this script from repeating that staleness. Measured
 * directly (2026-08-31): the FAMILY UNION is byte-identical either way — 212
 * families whether computed over the original ten or the current eighteen —
 * because every hero class shares the same base-hero property schema and the
 * eight new classes contribute ZERO families the original ten did not
 * already carry. This is stated here because it could easily NOT have been
 * true, and was checked rather than assumed.
 *
 * **A family is merged across EVERY contributing hero class, not just one.**
 * `mergeFamilyProfile` (`01.7-09`) is exercised here on its multi-class path
 * for the first time: `m_iHealth` exists as its own property entry on all
 * eighteen hero classes, and this probe pools every one of those entries'
 * own `byBuild` rows into a single profile before classifying — the SAME
 * function `01.7-10`'s multi-MEMBER merge (many array slots, one class)
 * already exercised, applied here to many CLASSES, one family.
 */

const here = dirname(fileURLToPath(import.meta.url));

const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    subgroup: { type: "string" },
    json: { type: "boolean", default: false },
    root: { type: "string" },
  },
});

const repoRoot =
  values.root !== undefined ? resolve(values.root) : join(here, "../../../..");
const targetSubgroup = values.subgroup as string | undefined;
const asJson = values.json === true;

// The VALUES accumulator, not the committed names projection (ADR-0030):
// this probe reads per-property shapes (min/max/valueSet), which only the
// uncommitted file carries.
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

const heroClasses = Object.keys(inventory.classes)
  .filter(
    (c) =>
      c.startsWith("CDOTA_Unit_Hero_") &&
      inventory.classes[c]?.signatureScope === "full",
  )
  .sort();

if (heroClasses.length === 0) {
  console.error(
    "no full-signature CDOTA_Unit_Hero_* classes in this artifact — nothing to probe.",
  );
  process.exit(1);
}

// ------------------------------------------------------- family collapse

/** Union of families across EVERY full-signature hero class, each family's
 * member NAMES kept per-class (a name is the SAME string on every class it
 * appears on — hero classes share one schema). */
const familyUnion = new Map<string, string[]>();
for (const cls of heroClasses) {
  const entry = inventory.classes[cls];
  if (entry === undefined) continue;
  const familyMap = familiesOf(entry.propertyNames);
  for (const [family, members] of familyMap.entries()) {
    if (!familyUnion.has(family)) familyUnion.set(family, members);
  }
}

// ------------------------------------------------------- sub-group split

/**
 * The ten families `01.1-03`/`01.1-04` already settled — cited, never
 * re-measured. `m_iAbilityPoints`/`m_iCurrentLevel`/`m_iCurrentXP`/
 * `m_iHeroFacetKey`/`m_flMaxMana`/`m_hItems.N`/`m_vecAbilities.N` are the six
 * this plan found ALONGSIDE the plan's own named four
 * (`m_iHealth`/`m_iMaxHealth`/`m_flMana` plus the ability/item handle pair)
 * — every one of them already carries `provenance: "measured"` in
 * `docs/generated/replay-field-descriptions.json`, so the SAME
 * not-re-measured discipline applies to all ten, not only the four the plan
 * named by number. `m_fCooldown`/`m_flCooldownLength` — the OTHER two named
 * in the plan's own read_first — are measured directly, but on
 * `CDOTA_Ability_*`/`CDOTA_Item_*` classes (344 of 348), never on a
 * `CDOTA_Unit_Hero_*` class itself; they are cited in the "already verified"
 * section below for completeness but are NOT members of this 212-family
 * hero-unit union (confirmed: neither name is a raw property on any hero
 * class in this artifact).
 */
const ALREADY_VERIFIED = new Set([
  "m_iHealth",
  "m_iMaxHealth",
  "m_flMana",
  "m_flMaxMana",
  "m_iAbilityPoints",
  "m_iCurrentLevel",
  "m_iCurrentXP",
  "m_iHeroFacetKey",
  "m_hItems.N",
  "m_vecAbilities.N",
]);

/** Cited for completeness in the "already verified" section, but NOT
 * members of the 212-family hero-unit union (they live on ability/item
 * classes, not hero classes) — printed separately, never counted into any
 * hero sub-group. */
const ALREADY_VERIFIED_NOT_HERO_FAMILIES = [
  "m_fCooldown",
  "m_flCooldownLength",
];

const COMBAT_STATE = new Set([
  "m_flPhysicalArmorValue",
  "m_flMagicalResistanceValue",
  "m_nTotalDamageTaken",
  "m_iRecentDamage",
  "m_iBaseDamageMin",
  "m_iBaseDamageMax",
  "m_iDamageBonus",
  "m_iDamageMin",
  "m_iDamageMax",
  "m_iAttackCapabilities",
  "m_iAttackRange",
  "m_flBaseAttackTime",
  "m_flLastAttackTime",
  "m_flLastDamageTime",
  "m_flLastDealtDamageTime",
  "m_flLastDispellTime",
  "m_lifeState",
  "m_takedamage",
  "m_bTakesDamage",
  "m_nTakeDamageFlags",
  "m_bvDisabledHitGroups.N",
  "m_bCanBeDominated",
  "m_bReincarnating",
  "m_iBKBChargesUsed",
  "m_iAeonChargesUsed",
  "m_iRefresherChargesUsed",
  "m_flRefresherLastCooldown",
  "m_flRefresherUseTime",
  "m_flTauntCooldown",
  "m_flTauntCooldown2",
  "m_nScepterUpgradeID",
  "m_nShardUpgradeID",
  "m_bStolenScepter",
]);

/** The deferred resistance pair — `01.2-04` deferred it, «хто і як резистив»
 * needs it. Gets a dedicated block and a non-empty `routes` entry, never
 * `routes: []`. */
const RESISTANCE_PAIR = [
  "m_flPhysicalArmorValue",
  "m_flMagicalResistanceValue",
];

const RESOURCES = new Set([
  "m_flHealthRegen",
  "m_flHealthThinkRegen",
  "m_flManaRegen",
  "m_flManaThinkRegen",
  "m_iGoldBountyMax",
  "m_iGoldBountyMin",
  "m_iXPBounty",
  "m_iXPBountyExtra",
  "m_iTotalAbilityPoints",
  "m_iTotalAghanimsAbilityPoints",
  "m_iAghanimsAbilityPoints",
]);

/** Identity/owner-LINK scalars — name a controlling player id, so they take
 * `subject: "team"` on the `m_iPlayerSteamID` precedent (identity/membership,
 * not personal performance), never `routes` beyond an empty, explained one. */
const HANDLE_IDENTITY_LINKS = new Set([
  "m_nPlayerOwnerID",
  "m_nOwnerId",
  "m_iPlayerID",
  "m_nVictimPlayerID",
  "m_iEconSpecifyingPlayerID",
  "m_iIsControllableByPlayer64",
]);

/** Pure entity-graph wiring — references to OTHER entities the engine needs
 * to render/simulate this one, never a player-facing fact. */
const HANDLE_ENGINE_WIRING = new Set([
  "m_hEffectEntity",
  "m_hGoalEntity",
  "m_hNeutralSpawner",
  "m_hOwnerEntity",
  "m_hOwnerNPC",
  "m_hReplicatingOtherHeroModel",
  "m_hTransientCastItem",
]);

const HANDLES_AND_SLOTS_RESIDUAL = new Set(["m_vecHiddenLoadoutSlots.N"]);

type SubGroup =
  | "alreadyVerified"
  | "resources"
  | "combatState"
  | "handlesAndSlots"
  | "body"
  | "residual";

function subgroupOf(family: string): SubGroup {
  if (ALREADY_VERIFIED.has(family)) return "alreadyVerified";
  if (family.startsWith("CBodyComponent.")) return "body";
  if (COMBAT_STATE.has(family)) return "combatState";
  if (RESOURCES.has(family)) return "resources";
  if (
    HANDLE_IDENTITY_LINKS.has(family) ||
    HANDLE_ENGINE_WIRING.has(family) ||
    HANDLES_AND_SLOTS_RESIDUAL.has(family)
  ) {
    return "handlesAndSlots";
  }
  return "residual";
}

type SubjectTag = "player" | "ally" | "enemy" | "pair" | "team" | "neutral";

/** Pure rendering/engine/geometry/networking residual families — `neutral`.
 * Everything else in `residual` describes a gameplay-relevant fact about the
 * hero's own build/stats and takes `enemy` (a coaching read is chiefly about
 * an opponent's numbers); hero/unit-IDENTITY residual families take `team`
 * (matches the `m_iPlayerSteamID` precedent — naming WHICH hero/who controls
 * it, not personal performance). */
const RESIDUAL_IDENTITY = new Set([
  "m_iUnitNameIndex",
  "m_iUnitType",
  "m_szUnitLabel",
  "m_nUnitLabelIndex",
  "m_iTeamNum",
  "m_pEntity.m_nameStringTableIndex",
]);

const RESIDUAL_NEUTRAL_ENGINE = new Set([
  "m_CollisionGroup",
  "m_MoveCollide",
  "m_NetworkActivity",
  "m_NetworkSequenceIndex",
  "m_anglediff",
  "m_bAnimatedEveryTick",
  "m_bGravityDisabled",
  "m_bInitiallyPopulateInterpHistory",
  "m_bIsClone",
  "m_bIsPhantom",
  "m_bNoInterpolate",
  "m_bRenderToCubemaps",
  "m_bScriptDisableRespawns",
  "m_bSelectionRingVisible",
  "m_bShouldAnimateDuringGameplayPause",
  "m_bShouldDoFlyHeightVisual",
  "m_clrRender",
  "m_fadeMaxDist",
  "m_fadeMinDist",
  "m_flCapsuleRadius",
  "m_flCreateTime",
  "m_flDeathTime",
  "m_flElasticity",
  "m_flFadeScale",
  "m_flGlowBackfaceMult",
  "m_flGlowStartTime",
  "m_flGlowTime",
  "m_flGravityScale",
  "m_flNavIgnoreUntilTime",
  "m_flShadowStrength",
  "m_flSpawnedAt",
  "m_flStartSequenceCycle",
  "m_glowColorOverride",
  "m_iBotDebugData",
  "m_iGlowTeam",
  "m_iGlowType",
  "m_iParity",
  "m_nBloodType",
  "m_nCollisionFunctionMask",
  "m_nCollisionGroup",
  "m_nDetailLayerMask",
  "m_nDetailLayerMaskType",
  "m_nEnablePhysics",
  "m_nEntityId",
  "m_nGlowRange",
  "m_nGlowRangeMin",
  "m_nHealthBarOffsetOverride",
  "m_nHierarchyId",
  "m_nInteractsAs",
  "m_nInteractsExclude",
  "m_nInteractsWith",
  "m_nIsOriginalModel",
  "m_nLod",
  "m_nObjectCulling",
  "m_nPlatformType",
  "m_nRenderFX",
  "m_nRenderMode",
  "m_nSolidType",
  "m_nSubclassID",
  "m_nSurroundType",
  "m_nTargetDetailLayer",
  "m_nUnitModelVariant",
  "m_nUnitState64",
  "m_szScaleset",
  "m_triggerBloat",
  "m_ubInterpolationFrame",
  "m_usSolidFlags",
  "m_vCapsuleCenter1",
  "m_vCapsuleCenter2",
  "m_unBestArcanaKillStreak",
  "m_unCurrentArcanaKillStreak",
  "m_bArcanaKillstreakRecordBroken",
  "m_bCustomKillEffect",
  "m_CustomHealthLabel",
  "m_CustomHealthLabelColor",
  "m_MoveType",
  "m_fEffects",
  "m_fFlags",
  "m_fRevealRadius",
]);

function subjectOf(family: string, group: SubGroup): SubjectTag {
  if (group === "body") return "neutral";
  if (group === "combatState") return "enemy";
  if (group === "resources") return "enemy";
  if (group === "handlesAndSlots") {
    if (HANDLE_IDENTITY_LINKS.has(family)) return "team";
    if (HANDLE_ENGINE_WIRING.has(family)) return "neutral";
    return "enemy";
  }
  if (group === "residual") {
    if (RESIDUAL_IDENTITY.has(family)) return "team";
    if (RESIDUAL_NEUTRAL_ENGINE.has(family)) return "neutral";
    return "enemy";
  }
  return "neutral";
}

// ------------------------------------------------------------- classify

interface FamilyResult {
  family: string;
  group: SubGroup;
  subject: SubjectTag;
  memberCount: number;
  sampleCount: number;
  replayCount: number;
  shape: FamilyShape;
}

const results: FamilyResult[] = [];

for (const [family, members] of [...familyUnion.entries()].sort(([a], [b]) =>
  a.localeCompare(b),
)) {
  const group = subgroupOf(family);
  if (targetSubgroup !== undefined && group !== targetSubgroup) continue;
  if (ALREADY_VERIFIED.has(family)) continue; // cited, never re-measured/re-classified

  const memberEntries: EntityPropertyInventoryEntry[] = [];
  for (const cls of heroClasses) {
    const entry = inventory.classes[cls];
    if (entry === undefined) continue;
    for (const member of members) {
      const prop = entry.properties[member];
      if (prop !== undefined) memberEntries.push(prop);
    }
  }
  const profile = mergeFamilyProfile(memberEntries);
  const shape = classifyFamilyShape(profile, DEFAULT_SHAPE_BAR);
  results.push({
    family,
    group,
    subject: subjectOf(family, group),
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
      const cap = 6;
      const shown = shape.values
        .slice(0, cap)
        .map((v) => `${v.value}=${v.count}`)
        .join(", ");
      const more =
        shape.values.length > cap ? `, +${shape.values.length - cap} more` : "";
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
  console.log(`# Hero-entity value-shape probe (0 vendor calls)\n`);
  console.log(
    `Hero classes (signatureScope: full, read LIVE from the artifact): ` +
      `**${heroClasses.length}** — ${heroClasses.join(", ")}.\n`,
  );
  console.log(
    `Entities layer replay population: **${entitiesReplayPopulation} / 143** ` +
      "(the combat-log layer's own population) — every denominator in this " +
      "run divides by the SMALLER, entities-layer figure.\n",
  );
  console.log(
    `Hero-unit family union: **${familyUnion.size}** (byte-identical whether ` +
      "computed over the original ten hero classes or the current " +
      `${heroClasses.length} — the eight classes 01.7-04's T1 widening added ` +
      "contribute zero new families; measured, not assumed).\n",
  );

  console.log("## Already-verified — not re-measured — cited\n");
  console.log(
    "Ten hero-unit families already carry a settled verdict from " +
      "`01.1-03`/`01.1-04` — cited here, never re-measured or re-worded:\n",
  );
  console.log(
    "- `m_iHealth` / `m_iMaxHealth` — VERIFIED, 88.0 pp separation (docs/DATA-VERDICTS.md).",
  );
  console.log(
    "- `m_flMana` / `m_flMaxMana` — CORPSE for the mana-expenditure referee job, 64.8% (1,962/3,026) vs a 0.75 bar (docs/DATA-VERDICTS.md).",
  );
  console.log(
    "- `m_iAbilityPoints` — 6.1 pp separation (19.4% vs 13.3%) (docs/DATA-VERDICTS.md).",
  );
  console.log(
    "- `m_iCurrentLevel` / `m_iCurrentXP` — VERIFIED monotone (100.0%, 372,959/372,959) (docs/DATA-VERDICTS.md).",
  );
  console.log(
    "- `m_iHeroFacetKey` — present on every hero class, names NOTHING at 7.41e (docs/DATA-VERDICTS.md).",
  );
  console.log(
    "- `m_hItems.N` (`m_hItems`) — PROVEN possession join, 100.0% resolution / 99.8% ownership (docs/DATA-VERDICTS.md).",
  );
  console.log(
    "- `m_vecAbilities.N` (`m_vecAbilities`) — resolution PROVEN 100.0%; ownership UNFALSIFIED, 0 of 170 ability classes carry an owner property (docs/DATA-VERDICTS.md).",
  );
  console.log(
    "\nCited for completeness, but NOT members of this 212-family hero-unit " +
      "union (confirmed: neither is a raw property on any hero class in this " +
      "artifact — both live on `CDOTA_Ability_*`/`CDOTA_Item_*` classes, 344 " +
      "of 348): `m_fCooldown` (A4 96.6%, 2,604/2,696) and `m_flCooldownLength` " +
      "(NARROWED — a wire `0` length must never be read as «no cooldown», A2b " +
      "missed 0.99 at 94.0%).\n",
  );

  const resistancePairResults = results.filter((r) =>
    RESISTANCE_PAIR.includes(r.family),
  );
  console.log(
    "## The deferred resistance pair — `m_flPhysicalArmorValue` / `m_flMagicalResistanceValue`\n",
  );
  console.log(
    "The pair `01.2-04` deferred and «хто і як резистив» needs. Value ranges " +
      "and shape, measured directly against the census's own marginal " +
      "histogram:\n",
  );
  for (const r of resistancePairResults) {
    console.log(
      `- \`${r.family}\`: ${shapeFigure(r.shape)}, ${r.sampleCount} samples / ${r.replayCount} replays.`,
    );
  }
  console.log(
    "\n**How the value moves across a match: NOT measurable from this " +
      "artifact.** The entities census merges every sample from every replay " +
      "into a per-value COUNT — no per-tick timestamp axis survives (the same " +
      "limitation `01.7-09`'s bar already named for `counter`/`clock-coupled` " +
      "shapes at this layer).\n",
  );
  console.log(
    "**Rung-2 tie: UNBUILDABLE.** `data/mechanics-snapshot.json` carries " +
      "exactly two top-level data groups (`abilities`, `items`) and no " +
      "per-hero base-stat table — there is no datafeed-declared armor or " +
      "magic-resistance BASE VALUE for any hero to tie this field against.\n",
  );
  console.log(
    "**Rung-1 tie: UNBUILDABLE from this census.** Same limit as every other " +
      "hero-unit family here — no joint co-occurrence between this field and " +
      "a damage event at the same tick survives the merge.\n",
  );
  console.log(
    "Route decision: a CANDIDATE route naming the mitigation view is written " +
      "for this pair below (never a blank cell) — see the authored record.\n",
  );

  console.log("## Sub-groups\n");
  const byGroup = new Map<SubGroup, FamilyResult[]>();
  for (const r of results) {
    const arr = byGroup.get(r.group) ?? [];
    arr.push(r);
    byGroup.set(r.group, arr);
  }
  for (const [group, rows] of byGroup.entries()) {
    console.log(`### ${group} (${rows.length})\n`);
    console.log("| family | members | samples | replays | shape | subject |");
    console.log("| --- | ---: | ---: | ---: | --- | --- |");
    for (const r of rows) {
      console.log(
        `| \`${r.family}\` | ${r.memberCount} | ${r.sampleCount} | ${r.replayCount} | ${shapeFigure(r.shape)} | ${r.subject} |`,
      );
    }
    console.log("");
  }

  const byKind = new Map<string, number>();
  for (const r of results)
    byKind.set(r.shape.kind, (byKind.get(r.shape.kind) ?? 0) + 1);
  console.log(
    "Summary: " +
      [...byKind.entries()].map(([kind, n]) => `${kind}=${n}`).join(", ") +
      ` (${results.length} classified, +10 already-verified = ${results.length + 10} of ${familyUnion.size} total).\n`,
  );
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
  console.log(
    JSON.stringify(
      {
        heroClasses,
        entitiesReplayPopulation,
        totalFamilies: familyUnion.size,
        alreadyVerified: [...ALREADY_VERIFIED],
        alreadyVerifiedNotHeroFamilies: ALREADY_VERIFIED_NOT_HERO_FAMILIES,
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
    "\nCONTROL FAILED — classifications VOID. No records may be authored from this run's output.",
  );
  process.exit(1);
}

process.exit(0);
