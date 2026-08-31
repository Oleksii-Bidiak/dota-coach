import { existsSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";

import { inArray } from "drizzle-orm";

import { familiesOf } from "../corpus/entityFamilyCollapse";
import {
  DEFAULT_SHAPE_BAR,
  classifyFamilyShape,
  mergeFamilyProfile,
  shuffledEnumerationControl,
  type EnumeratedFamilySample,
  type FamilyShape,
} from "../corpus/entityValueShape";
import type {
  CensusPropertySignature,
  EntityInventory,
  EntityPropertyInventoryEntry,
} from "../corpus/inventoryMerge";
import { createDb } from "../db";
import { matches } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";
import {
  readEntityArtifactIfPresent,
  replayDir,
  runStandaloneCensusJSON,
} from "./replayInventory";

/**
 * ```
 * pnpm probe:player-resource                      # stage 1 then stage 2
 * pnpm probe:player-resource -- --stage 1          # the slot-join only
 * pnpm probe:player-resource -- --stage 2          # family classification only (stage 1 still runs, unprinted, to gate it)
 * pnpm probe:player-resource -- --json             # one JSON document, stdout only
 * ```
 *
 * The slot-join referee (`docs/REPLAY-FIELD-BARS.md` § "The slot-join
 * referee (01.7-10)"), pre-registered BEFORE this script's first run. **0
 * vendor calls** — every match's roster is already banked (`matches.raw`,
 * ADR-0006) and every replay this stage reads is already on disk.
 *
 * **Stage 1 — the join.** For every match with a banked `CDOTA_PlayerResource`
 * sample (the entities layer's own replay population,
 * `docs/generated/replay-inventory-entities.json`'s `observed.replays`) AND
 * a cached roster (`matches` table), this runs a STANDALONE per-replay
 * census (never the merged artifact — a merged histogram loses per-match
 * linkage) scoped to `CDOTA_PlayerResource`, converts the entity's own
 * `m_iPlayerSteamID` (Steam64) to the match's own `steamAccountId` by
 * Valve's public Steam32 offset, and compares it against the match's own
 * roster at the SAME slot (`playerSlot < 5 ? playerSlot : 5 +
 * (playerSlot - 128)`). A rotated-index control (compare slot `i` against
 * roster slot `(i+1) mod 10`) must stay near zero, or the join is void.
 *
 * **This probe reads `m_iPlayerSteamID` — a personally identifying field
 * the production extractor explicitly does NOT read (SPEC-0050
 * non-goals).** Nothing here changes what the parser writes downstream:
 * the id is read into this process's memory only, for the single
 * numeric comparison the join needs, and is never banked, logged in full,
 * or printed — only the AGGREGATE agreement rate and its denominator are.
 *
 * **Stage 2 — classification.** Reuses `classifyFamilyShape`/
 * `mergeFamilyProfile`/`shuffledEnumerationControl`
 * (`apps/api/src/corpus/entityValueShape.ts`, `01.7-09`) against the
 * MERGED artifact for all 87 `CDOTA_PlayerResource` families — the same
 * shape taxonomy `01.7-09` established, never re-implemented. The table
 * layout, the `## Irregularities`-shaped investigation section and the
 * `CONTROL` line copy `apps/api/src/scripts/entityValueShapeProbe.ts`'s own
 * printing discipline (`pnpm probe:entity-shapes`, `01.7-09`) — its CLI
 * body is never imported here (it has no `isMainModule` guard, so an
 * import would run ITS argv parsing and call `process.exit` before this
 * script's own logic ever ran); only the pure classifier module it also
 * imports is reused, the same way `entityValueShapeProbe.ts` itself does.
 * For the families the bar names a rung-1 tie for (identity,
 * `m_iTeamSlot`, `m_nSelectedHeroID`, kills/deaths/assists/level), the SAME
 * per-replay census runs stage 1 already paid for are reused to compute
 * that tie's own agreement rate — no second parse pass.
 */

const STEAM32_OFFSET = 76561197960265728n;
const TARGET_CLASS = "CDOTA_PlayerResource";
const REAL_SLOT_COUNT = 10;
const JOIN_BAR = 0.99;
const TIE_BAR = 0.95;

interface RosterPlayer {
  playerSlot: number;
  steamAccountId: number;
  heroId: number;
  kills: number;
  deaths: number;
  assists: number;
  level: number;
}

interface RawMatchShape {
  players?: unknown;
}

function entityIndexForPlayerSlot(playerSlot: number): number | undefined {
  if (playerSlot >= 0 && playerSlot < 5) return playerSlot;
  if (playerSlot >= 128 && playerSlot < 133) return 5 + (playerSlot - 128);
  return undefined;
}

function parseRoster(raw: unknown): Map<number, RosterPlayer> | undefined {
  const shape = raw as RawMatchShape;
  if (!Array.isArray(shape.players)) return undefined;
  const byIndex = new Map<number, RosterPlayer>();
  for (const entry of shape.players) {
    const p = entry as Record<string, unknown>;
    if (
      typeof p.playerSlot !== "number" ||
      typeof p.steamAccountId !== "number" ||
      typeof p.heroId !== "number"
    ) {
      continue;
    }
    const index = entityIndexForPlayerSlot(p.playerSlot);
    if (index === undefined) continue;
    byIndex.set(index, {
      playerSlot: p.playerSlot,
      steamAccountId: p.steamAccountId,
      heroId: p.heroId,
      kills: typeof p.kills === "number" ? p.kills : 0,
      deaths: typeof p.deaths === "number" ? p.deaths : 0,
      assists: typeof p.assists === "number" ? p.assists : 0,
      level: typeof p.level === "number" ? p.level : 0,
    });
  }
  return byIndex;
}

/** The value with the highest observed count — the MODAL reading, for a
 * property that is constant-ish within one match (identity, team, hero
 * pick) rather than a monotone counter. */
function modalValue(
  prop: CensusPropertySignature | undefined,
): string | undefined {
  if (prop?.valueSet === undefined || prop.valueSet.length === 0)
    return undefined;
  let best: { value: string; count: number } | undefined;
  for (const entry of prop.valueSet) {
    const sep = entry.lastIndexOf("=");
    const value = sep < 0 ? entry : entry.slice(0, sep);
    const count = sep < 0 ? 1 : Number(entry.slice(sep + 1));
    if (best === undefined || count > best.count) best = { value, count };
  }
  return best?.value;
}

interface MatchJoinRow {
  matchId: number;
  replay: string;
  slotsExamined: number;
  slotsAgreed: number;
  slotsRotatedAgreed: number;
  teamSlotTotal: number;
  teamSlotAgreed: number;
  heroIdTotal: number;
  heroIdAgreed: number;
  killsAgreed: number;
  deathsAgreed: number;
  assistsAgreed: number;
  levelAgreed: number;
  statTotal: number;
  extraSlots: {
    index: number;
    team?: string;
    presentOn: number;
    ofSamples: number;
    steamAccountId?: bigint;
    inRoster: boolean;
  }[];
}

async function runStage1(): Promise<{
  rows: MatchJoinRow[];
  skipped: { replay: string; reason: string }[];
}> {
  const entities = await readEntityArtifactIfPresent();
  if (entities === undefined) {
    throw new Error(
      "no entities artifact — run `pnpm replay:inventory -- --measure-sampling` first.",
    );
  }

  loadEnvFiles();
  const env = loadEnv();
  if (env.DATABASE_URL === undefined) {
    throw new Error(
      "DATABASE_URL is not set — the roster join needs the matches table.",
    );
  }
  const db = createDb(env.DATABASE_URL);

  const replayEntries = entities.observed.replays;
  const matchIds = replayEntries
    .map((r) => Number(r.replay.replace(/\.dem\.bz2$/, "")))
    .filter((id) => Number.isFinite(id));

  const rosterRows = await db
    .select({ matchId: matches.matchId, raw: matches.raw })
    .from(matches)
    .where(inArray(matches.matchId, matchIds));
  const rosterByMatch = new Map<number, Map<number, RosterPlayer>>();
  for (const row of rosterRows) {
    const roster = parseRoster(row.raw);
    if (roster !== undefined) rosterByMatch.set(Number(row.matchId), roster);
  }

  const rows: MatchJoinRow[] = [];
  const skipped: { replay: string; reason: string }[] = [];

  for (const entry of replayEntries) {
    const matchId = Number(entry.replay.replace(/\.dem\.bz2$/, ""));
    const roster = rosterByMatch.get(matchId);
    if (roster === undefined) {
      skipped.push({
        replay: entry.replay,
        reason: "no cached roster in matches table",
      });
      continue;
    }
    const demPath = join(replayDir, entry.replay);
    if (!existsSync(demPath)) {
      skipped.push({ replay: entry.replay, reason: "replay not on disk" });
      continue;
    }

    const census = await runStandaloneCensusJSON(
      demPath,
      "adaptive",
      TARGET_CLASS,
    );
    const cls = census.entities?.[TARGET_CLASS];
    if (cls === undefined) {
      skipped.push({
        replay: entry.replay,
        reason: "class not present in this census",
      });
      continue;
    }

    const row: MatchJoinRow = {
      matchId,
      replay: entry.replay,
      slotsExamined: 0,
      slotsAgreed: 0,
      slotsRotatedAgreed: 0,
      teamSlotTotal: 0,
      teamSlotAgreed: 0,
      heroIdTotal: 0,
      heroIdAgreed: 0,
      killsAgreed: 0,
      deathsAgreed: 0,
      assistsAgreed: 0,
      levelAgreed: 0,
      statTotal: 0,
      extraSlots: [],
    };

    // Every index the census carries identity data for on `m_vecPlayerData`
    // — up to 12 in the widened corpus (10 real players + up to 2 extras).
    const seenIndices = new Set<number>();
    for (const name of Object.keys(cls.properties)) {
      const m = /^m_vecPlayerData\.(\d+)\./.exec(name);
      if (m) seenIndices.add(Number(m[1]));
    }

    for (const index of [...seenIndices].sort((a, b) => a - b)) {
      const padded = String(index).padStart(4, "0");
      const steamIdProp =
        cls.properties[`m_vecPlayerData.${padded}.m_iPlayerSteamID`];
      const teamProp =
        cls.properties[`m_vecPlayerData.${padded}.m_iPlayerTeam`];
      const steamId64 = modalValue(steamIdProp);
      const candidateAccountId =
        steamId64 !== undefined && /^\d+$/.test(steamId64)
          ? BigInt(steamId64) - STEAM32_OFFSET
          : undefined;

      if (index < REAL_SLOT_COUNT) {
        const rosterEntry = roster.get(index);
        if (rosterEntry === undefined || candidateAccountId === undefined)
          continue;
        row.slotsExamined += 1;
        if (candidateAccountId === BigInt(rosterEntry.steamAccountId)) {
          row.slotsAgreed += 1;
        }
        const rotatedRoster = roster.get((index + 1) % REAL_SLOT_COUNT);
        if (
          rotatedRoster !== undefined &&
          candidateAccountId === BigInt(rotatedRoster.steamAccountId)
        ) {
          row.slotsRotatedAgreed += 1;
        }

        // The roster-tie families (m_vecPlayerTeamData), same census run.
        const teamSlotProp =
          cls.properties[`m_vecPlayerTeamData.${padded}.m_iTeamSlot`];
        const teamSlot = modalValue(teamSlotProp);
        if (teamSlot !== undefined) {
          row.teamSlotTotal += 1;
          if (Number(teamSlot) === index % 5) row.teamSlotAgreed += 1;
        }

        const heroIdProp =
          cls.properties[`m_vecPlayerTeamData.${padded}.m_nSelectedHeroID`];
        const heroId = modalValue(heroIdProp);
        if (heroId !== undefined) {
          row.heroIdTotal += 1;
          if (Number(heroId) === rosterEntry.heroId) row.heroIdAgreed += 1;
        }

        const killsProp =
          cls.properties[`m_vecPlayerTeamData.${padded}.m_iKills`];
        const deathsProp =
          cls.properties[`m_vecPlayerTeamData.${padded}.m_iDeaths`];
        const assistsProp =
          cls.properties[`m_vecPlayerTeamData.${padded}.m_iAssists`];
        const levelProp =
          cls.properties[`m_vecPlayerTeamData.${padded}.m_iLevel`];
        row.statTotal += 1;
        if (killsProp?.max === rosterEntry.kills) row.killsAgreed += 1;
        if (deathsProp?.max === rosterEntry.deaths) row.deathsAgreed += 1;
        if (assistsProp?.max === rosterEntry.assists) row.assistsAgreed += 1;
        if (levelProp?.max === rosterEntry.level) row.levelAgreed += 1;
      } else {
        // The 10-vs-12 investigation: does this extra slot's identity
        // belong to anyone in the roster at all?
        const inRoster =
          candidateAccountId !== undefined &&
          [...roster.values()].some(
            (p) => BigInt(p.steamAccountId) === candidateAccountId,
          );
        row.extraSlots.push({
          index,
          team: modalValue(teamProp),
          presentOn: steamIdProp?.presentOn ?? 0,
          ofSamples: steamIdProp?.ofSamples ?? 0,
          steamAccountId: candidateAccountId,
          inRoster,
        });
      }
    }

    rows.push(row);
  }

  return { rows, skipped };
}

interface Stage1Summary {
  slotsExamined: number;
  slotsAgreed: number;
  slotsRotatedAgreed: number;
  joinRate: number;
  rotatedRate: number;
  joinPass: boolean;
  teamSlotTotal: number;
  teamSlotAgreed: number;
  heroIdTotal: number;
  heroIdAgreed: number;
  killsAgreed: number;
  deathsAgreed: number;
  assistsAgreed: number;
  levelAgreed: number;
  statTotal: number;
  extraSlots: MatchJoinRow["extraSlots"] & unknown[];
  matchesExamined: number;
}

function summarizeStage1(rows: MatchJoinRow[]): Stage1Summary {
  const acc = rows.reduce(
    (sum, r) => ({
      slotsExamined: sum.slotsExamined + r.slotsExamined,
      slotsAgreed: sum.slotsAgreed + r.slotsAgreed,
      slotsRotatedAgreed: sum.slotsRotatedAgreed + r.slotsRotatedAgreed,
      teamSlotTotal: sum.teamSlotTotal + r.teamSlotTotal,
      teamSlotAgreed: sum.teamSlotAgreed + r.teamSlotAgreed,
      heroIdTotal: sum.heroIdTotal + r.heroIdTotal,
      heroIdAgreed: sum.heroIdAgreed + r.heroIdAgreed,
      killsAgreed: sum.killsAgreed + r.killsAgreed,
      deathsAgreed: sum.deathsAgreed + r.deathsAgreed,
      assistsAgreed: sum.assistsAgreed + r.assistsAgreed,
      levelAgreed: sum.levelAgreed + r.levelAgreed,
      statTotal: sum.statTotal + r.statTotal,
    }),
    {
      slotsExamined: 0,
      slotsAgreed: 0,
      slotsRotatedAgreed: 0,
      teamSlotTotal: 0,
      teamSlotAgreed: 0,
      heroIdTotal: 0,
      heroIdAgreed: 0,
      killsAgreed: 0,
      deathsAgreed: 0,
      assistsAgreed: 0,
      levelAgreed: 0,
      statTotal: 0,
    },
  );
  const joinRate =
    acc.slotsExamined === 0 ? 0 : acc.slotsAgreed / acc.slotsExamined;
  const rotatedRate =
    acc.slotsExamined === 0 ? 0 : acc.slotsRotatedAgreed / acc.slotsExamined;
  return {
    ...acc,
    joinRate,
    rotatedRate,
    joinPass: joinRate >= JOIN_BAR && rotatedRate < joinRate / 2,
    extraSlots: rows.flatMap(
      (r) => r.extraSlots,
    ) as MatchJoinRow["extraSlots"] & unknown[],
    matchesExamined: rows.length,
  };
}

function fmtPct(n: number): string {
  return `${(n * 100).toFixed(1)}%`;
}

function printStage1(
  summary: Stage1Summary,
  skipped: { replay: string; reason: string }[],
): void {
  console.log(
    "# Player-resource slot-join probe — stage 1: the join (0 vendor calls)\n",
  );
  console.log(
    `${summary.matchesExamined} match(es) examined, ${summary.slotsExamined} slot x match ` +
      `pairs (index 0-9 only). Steam64->steamAccountId join agreement: ` +
      `${summary.slotsAgreed}/${summary.slotsExamined} (${fmtPct(summary.joinRate)}) — ` +
      `bar >=${fmtPct(JOIN_BAR)} — ${summary.joinRate >= JOIN_BAR ? "PASS" : "FAIL"}.\n`,
  );
  console.log(
    `Rotated-index control (slot i vs roster slot (i+1) mod 10): ` +
      `${summary.slotsRotatedAgreed}/${summary.slotsExamined} (${fmtPct(summary.rotatedRate)}) — ` +
      "must stay far below the real rate.\n",
  );
  if (skipped.length > 0) {
    console.log(
      `${skipped.length} replay(s) skipped: ${skipped.map((s) => `${s.replay} (${s.reason})`).join("; ")}\n`,
    );
  }

  if (!summary.joinPass) {
    console.log("JOIN FAILED — per-slot meanings are VOID for this class.\n");
    return;
  }

  console.log("## Roster ties (m_vecPlayerTeamData, same census run)\n");
  console.log(
    `m_iTeamSlot === index mod 5: ${summary.teamSlotAgreed}/${summary.teamSlotTotal} ` +
      `(${fmtPct(summary.teamSlotTotal === 0 ? 0 : summary.teamSlotAgreed / summary.teamSlotTotal)}) ` +
      `— bar >=${fmtPct(TIE_BAR)}.`,
  );
  console.log(
    `m_nSelectedHeroID (modal) === roster heroId: ${summary.heroIdAgreed}/${summary.heroIdTotal} ` +
      `(${fmtPct(summary.heroIdTotal === 0 ? 0 : summary.heroIdAgreed / summary.heroIdTotal)}).`,
  );
  console.log(
    `m_iKills (max) === roster kills: ${summary.killsAgreed}/${summary.statTotal} ` +
      `(${fmtPct(summary.statTotal === 0 ? 0 : summary.killsAgreed / summary.statTotal)}).`,
  );
  console.log(
    `m_iDeaths (max) === roster deaths: ${summary.deathsAgreed}/${summary.statTotal} ` +
      `(${fmtPct(summary.statTotal === 0 ? 0 : summary.deathsAgreed / summary.statTotal)}).`,
  );
  console.log(
    `m_iAssists (max) === roster assists: ${summary.assistsAgreed}/${summary.statTotal} ` +
      `(${fmtPct(summary.statTotal === 0 ? 0 : summary.assistsAgreed / summary.statTotal)}).`,
  );
  console.log(
    `m_iLevel (max) === roster level: ${summary.levelAgreed}/${summary.statTotal} ` +
      `(${fmtPct(summary.statTotal === 0 ? 0 : summary.levelAgreed / summary.statTotal)}).\n`,
  );

  console.log("## The 10-vs-12 investigation\n");
  if (summary.extraSlots.length === 0) {
    console.log(
      "No indices beyond 9 observed on m_vecPlayerData in this run. UNEXPLAINED.\n",
    );
  } else {
    console.log(
      "| replay index | team (modal) | presentOn/ofSamples | in roster? |",
    );
    console.log("| --- | --- | --- | --- |");
    for (const s of summary.extraSlots) {
      console.log(
        `| ${s.index} | ${s.team ?? "?"} | ${s.presentOn}/${s.ofSamples} | ${s.inRoster ? "YES — substitution/reconnect" : "no — not one of the 10 rostered players"} |`,
      );
    }
    const anyInRoster = summary.extraSlots.some((s) => s.inRoster);
    console.log(
      `\n${anyInRoster ? "At least one extra slot's identity matches a rostered player — consistent with a reconnect/substitution." : "None of the extra slots' identities match any rostered player — consistent with a caster/observer/coach role distinct from the 10 competing players."} Neither reading is normalised into "a per-player array"; recorded as an open asymmetry with these numbers.\n`,
    );
  }
}

// ------------------------------------------------------------- stage 2

interface FamilyResult {
  family: string;
  memberCount: number;
  sampleCount: number;
  replayCount: number;
  shape: FamilyShape;
  tie?: string;
}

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

function runStage2(
  entities: EntityInventory,
  tieNotes: Map<string, string>,
): FamilyResult[] {
  const cls = entities.classes[TARGET_CLASS];
  if (cls === undefined) {
    throw new Error(`class "${TARGET_CLASS}" is not in the entities artifact.`);
  }
  const familyMap = familiesOf(cls.propertyNames);
  const results: FamilyResult[] = [];
  for (const [family, members] of [...familyMap.entries()].sort(([a], [b]) =>
    a.localeCompare(b),
  )) {
    const profile = mergeFamilyProfile(
      members
        .map((m) => cls.properties[m])
        .filter((m): m is EntityPropertyInventoryEntry => m !== undefined),
    );
    const shape = classifyFamilyShape(profile, DEFAULT_SHAPE_BAR);
    const leaf = family.split(".").at(-1) ?? family;
    results.push({
      family,
      memberCount: members.length,
      sampleCount: profile.sampleCount,
      replayCount: profile.replayCount,
      shape,
      tie: tieNotes.get(leaf),
    });
  }
  return results;
}

function tieNotesFrom(summary: Stage1Summary): Map<string, string> {
  const notes = new Map<string, string>();
  if (!summary.joinPass) return notes;
  notes.set(
    "m_iPlayerSteamID",
    `slot-join: ${summary.slotsAgreed}/${summary.slotsExamined} (${fmtPct(summary.joinRate)})`,
  );
  notes.set(
    "m_iTeamSlot",
    `roster tie: ${summary.teamSlotAgreed}/${summary.teamSlotTotal} (${fmtPct(summary.teamSlotTotal === 0 ? 0 : summary.teamSlotAgreed / summary.teamSlotTotal)})`,
  );
  notes.set(
    "m_nSelectedHeroID",
    `roster tie: ${summary.heroIdAgreed}/${summary.heroIdTotal} (${fmtPct(summary.heroIdTotal === 0 ? 0 : summary.heroIdAgreed / summary.heroIdTotal)})`,
  );
  notes.set(
    "m_iKills",
    `roster tie: ${summary.killsAgreed}/${summary.statTotal} (${fmtPct(summary.statTotal === 0 ? 0 : summary.killsAgreed / summary.statTotal)})`,
  );
  notes.set(
    "m_iDeaths",
    `roster tie: ${summary.deathsAgreed}/${summary.statTotal} (${fmtPct(summary.statTotal === 0 ? 0 : summary.deathsAgreed / summary.statTotal)})`,
  );
  notes.set(
    "m_iAssists",
    `roster tie: ${summary.assistsAgreed}/${summary.statTotal} (${fmtPct(summary.statTotal === 0 ? 0 : summary.assistsAgreed / summary.statTotal)})`,
  );
  notes.set(
    "m_iLevel",
    `roster tie: ${summary.levelAgreed}/${summary.statTotal} (${fmtPct(summary.statTotal === 0 ? 0 : summary.levelAgreed / summary.statTotal)})`,
  );
  return notes;
}

function printStage2(results: FamilyResult[]): void {
  console.log(`## Stage 2 — ${results.length} families classified\n`);
  console.log("| family | members | samples | replays | shape | rung-1 tie |");
  console.log("| --- | ---: | ---: | ---: | --- | --- |");
  for (const r of results) {
    console.log(
      `| \`${r.family}\` | ${r.memberCount} | ${r.sampleCount} | ${r.replayCount} | ${shapeFigure(r.shape)} | ${r.tie ?? "—"} |`,
    );
  }
  const byKind = new Map<string, number>();
  for (const r of results)
    byKind.set(r.shape.kind, (byKind.get(r.shape.kind) ?? 0) + 1);
  console.log(
    "\nSummary: " +
      [...byKind.entries()].map(([kind, n]) => `${kind}=${n}`).join(", ") +
      ` (${results.length} total).\n`,
  );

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
  console.log(
    `CONTROL — shuffled-enumeration: ${control.shuffledEnumeratedCount}/${control.tested} ` +
      `(${(control.rate * 100).toFixed(1)}%) — kill threshold 50.0% — ${control.pass ? "PASS" : "FAILED"}.`,
  );
  if (!control.pass) {
    console.error(
      "\nCONTROL FAILED — classifications VOID. No records may be authored from this run's output.",
    );
    process.exit(1);
  }
}

// ------------------------------------------------------------------ main

async function main(): Promise<void> {
  const { values } = parseArgs({
    args: process.argv.slice(2).filter((arg) => arg !== "--"),
    options: {
      stage: { type: "string" },
      json: { type: "boolean", default: false },
    },
  });
  const stage = values.stage;
  const asJson = values.json === true;

  const { rows, skipped } = await runStage1();
  const summary = summarizeStage1(rows);

  if (!asJson && stage !== "2") {
    printStage1(summary, skipped);
  }

  if (stage === "1") {
    process.exit(0);
  }

  if (!summary.joinPass) {
    if (!asJson) return;
  }

  const entities = await readEntityArtifactIfPresent();
  if (entities === undefined) {
    throw new Error("no entities artifact to classify.");
  }
  const tieNotes = tieNotesFrom(summary);
  const results = runStage2(entities, tieNotes);

  if (!asJson) {
    printStage2(results);
  } else {
    console.log(
      JSON.stringify(
        {
          stage1: summary,
          skipped,
          families: results,
        },
        null,
        2,
      ),
    );
  }
}

await main();
process.exit(0);
