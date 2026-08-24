import { existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { heroName, type Match } from "@dotacoach/core";
import type { DerivedDamageEvent, DerivedOwnedUnit } from "@dotacoach/core";
import { mapStratzMatch } from "@dotacoach/dota-client";
import { eq } from "drizzle-orm";

import {
  readDerivedCreepDeaths,
  readDerivedDamage,
  readDerivedHeroDeaths,
  readDerivedOwnedUnits,
} from "../corpus/readDerivedPlayback";
import { createDb } from "../db";
import { derivedPayload } from "../db/derivedPayload";
import { matchReplayDerived, matches } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * `pnpm probe:ownership-join` — SPEC-0048 §A, the gate before any code ships.
 * **0 vendor calls.**
 *
 * The question, in the spec's own words: for the referee match 8916184791, do
 * Shadow Shaman's serpent-ward damage entries join to an `ownedUnit` row via
 * `label` (or `class`), and does the joined sum equal **2,797** — the exact
 * amount by which our per-hero number sits below Valve's `m_flHeroDamage`?
 *
 * **Why it is a gate rather than preparation.** There is no wire edge between
 * the two sides: a unit's `npc_dota_*` key is on no entity property and in no
 * string table of the replay (all 20 checked, `parse/units.go`), and
 * `UNIT_SUMMONED` entries are zero. Any join here is a NAMING rule, and the
 * same rule already failed to reach this very unit once — SPEC-0041 measured it
 * at 100% agreement and named `ShadowShaman_SerpentWard` against
 * `..._ward_N` among the cases it cannot reach. A run that says NO has done its
 * job; the fallback (a name-level table banked by the parser) is a different
 * spec and is not authorised by this one.
 *
 * The tail helpers are deliberately LOCAL to this file, for the reason
 * `killerJoinProbe` states: a probe that imports the rule it is judging is
 * measuring itself.
 */

/** Bare letters and digits — the reduction both existing joins apply. */
const normalize = (name: string): string =>
  name.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Valve's combat-log key with its namespace removed:
 * `npc_dota_shadow_shaman_ward_1` → `shadowshamanward1`. */
const unitTail = (logName: string): string =>
  normalize(logName.replace(/^npc_dota_/, ""));

/**
 * A Source 2 entity class with its namespace removed:
 * `CDOTA_BaseNPC_Witch_Doctor_Death_Ward` → `witchdoctordeathward`.
 *
 * **Widened by `NPC_` against the helper SPEC-0041 measured**, which stripped
 * only `BaseNPC_|Unit_` and therefore read `CDOTA_NPC_WitchDoctor_Ward` as
 * `npcwitchdoctorward`. The widening can only make a rule reach FURTHER, never
 * less far, so this probe's counts are an upper bound on that report's — and
 * its «the join never lied» guarantee does not transfer, which is exactly why
 * the control below is re-run here instead of quoted.
 */
const classTail = (className: string): string =>
  normalize(className.replace(/^CDOTA_(BaseNPC_|Unit_|NPC_)?/, ""));

/** Radiant is 2 and Dire is 3 on the wire — the ids `attacker_team` carries. */
const teamOf = (match: Match): Map<number, number> =>
  new Map(match.players.map((p) => [p.heroId, p.isRadiant ? 2 : 3]));

/**
 * The four candidate rules, kept apart so the report can say which one reached
 * how far instead of reporting "the join".
 *
 * `label` is the key SPEC-0048 §A names FIRST — `killerJoinProbe` ignores it
 * entirely — and it is documented as often empty, so it gets its own rows
 * rather than being folded into the class answer.
 */
const RULES = [
  "label-exact",
  "class-exact",
  "label-contains",
  "class-contains",
] as const;
type Rule = (typeof RULES)[number];

/** The key each rule reads off an owned-unit row, empty when it has none. */
function keyFor(unit: DerivedOwnedUnit, rule: Rule): string {
  return rule.startsWith("label")
    ? normalize(unit.label ?? "")
    : classTail(unit.class);
}

interface Candidate {
  ownerHeroId: number;
  via: string;
}

/**
 * Owners whose unit key matches this attacker's log name under `rule`.
 *
 * Keyed by OWNER, not by the matching row: one hero owning the same summon
 * under two classes is one candidate, while two heroes are the ambiguity that
 * must end in silence (the rule `attributeOwned` already governs in the
 * parser). `sameTeam` is a parameter rather than a fixture because whether the
 * team filter changes any count is itself one of the probe's questions.
 */
function candidatesFor(
  attackerUnit: string,
  attackerTeam: number,
  owned: readonly DerivedOwnedUnit[],
  teams: Map<number, number>,
  rule: Rule,
  sameTeam: boolean,
): Candidate[] {
  const tail = unitTail(attackerUnit);
  if (tail === "") return [];
  const byOwner = new Map<number, Candidate>();
  for (const unit of owned) {
    if (sameTeam && teams.get(unit.ownerHeroId) !== attackerTeam) continue;
    const other = keyFor(unit, rule);
    if (other === "") continue;
    const hit = rule.endsWith("exact")
      ? other === tail
      : other.includes(tail) || tail.includes(other);
    if (!hit) continue;
    if (!byOwner.has(unit.ownerHeroId)) {
      byOwner.set(unit.ownerHeroId, {
        ownerHeroId: unit.ownerHeroId,
        via: rule.startsWith("label") ? (unit.label ?? "") : unit.class,
      });
    }
  }
  return [...byOwner.values()].sort((a, b) => a.ownerHeroId - b.ownerHeroId);
}

/** One attacker the damage stream could not resolve to a hero, by (name, team). */
interface UnresolvedUnit {
  unit: string;
  team: number;
  events: number;
  toHeroes: number;
  toBuildings: number;
  toIllusions: number;
  toOther: number;
}

const unitKey = (unit: string, team: number): string => `${unit}|${team}`;

/** Where one entry lands under the ladder `addDealt` already applies. */
type Bucket = "toHeroes" | "toBuildings" | "toIllusions" | "toOther";
function bucketOf(event: DerivedDamageEvent): Bucket {
  if (event.targetIsBuilding === true) return "toBuildings";
  if (event.targetHeroId !== undefined && event.targetIsIllusion === true) {
    return "toIllusions";
  }
  if (event.targetHeroId !== undefined && event.targetIsSelf === true) {
    // Self-damage by a non-hero unit: excluded from the hero total exactly as
    // it is for a hero, and counted nowhere else rather than fabricated.
    return "toOther";
  }
  if (event.targetHeroId !== undefined) return "toHeroes";
  return "toOther";
}

/** Every attacker with no hero id, grouped by (name, team). */
function unresolvedUnitsOf(
  damage: readonly DerivedDamageEvent[],
): Map<string, UnresolvedUnit> {
  const units = new Map<string, UnresolvedUnit>();
  for (const event of damage) {
    if (event.attackerHeroId !== undefined) continue;
    const key = unitKey(event.attackerUnit, event.attackerTeam);
    const row = units.get(key) ?? {
      unit: event.attackerUnit,
      team: event.attackerTeam,
      events: 0,
      toHeroes: 0,
      toBuildings: 0,
      toIllusions: 0,
      toOther: 0,
    };
    row.events += 1;
    row[bucketOf(event)] += event.value;
    units.set(key, row);
  }
  return units;
}

/** Damage each hero dealt with their OWN hands, by bucket — today's numbers. */
function ownHandDamage(
  damage: readonly DerivedDamageEvent[],
): Map<number, { toHeroes: number; toBuildings: number }> {
  const rows = new Map<number, { toHeroes: number; toBuildings: number }>();
  for (const event of damage) {
    if (event.attackerHeroId === undefined) continue;
    const row = rows.get(event.attackerHeroId) ?? {
      toHeroes: 0,
      toBuildings: 0,
    };
    const bucket = bucketOf(event);
    if (bucket === "toHeroes") row.toHeroes += event.value;
    if (bucket === "toBuildings") row.toBuildings += event.value;
    rows.set(event.attackerHeroId, row);
  }
  return rows;
}

/**
 * The referee. Valve's own `m_flHeroDamage` per hero on match 8916184791, as
 * the SPEC-0045 probe report measured it from the replay's `CDOTA_Data`
 * entities (`docs/specs/0045-replay-damage-and-modifiers.md`, per-hero table).
 * Quoted rather than re-derived so this probe needs no `.dem` on disk.
 */
const REFEREE_MATCH = 8_916_184_791;
const VALVE_HERO_DAMAGE = new Map<number, number>([
  [99, 13_963], // Bristleback
  [9, 5_729], // Mirana
  [26, 4_619], // Lion
  [41, 6_466], // Faceless Void
  [14, 7_833], // Pudge
  [2, 14_107], // Axe
  [106, 28_843], // Ember Spirit
  [64, 9_950], // Jakiro   — ours reads +794, unexplained
  [67, 15_891], // Spectre  — ours reads −119, unexplained
  [27, 6_640], // Shadow Shaman — the one hero this join must move
]);
/** The gap the join has to close, and the spec's numeric gate. */
const GATE_HERO_ID = 27;
const GATE_SUM = 2_797;
/**
 * A HAND-NAMED family, for diagnosis only — never a rule, and nothing that
 * could ship: a table of hand-written unit names is the unverified-source
 * failure SPEC-0035 bans. It exists to separate two failures that look
 * identical from the gate alone — «the join found nothing» and «the join found
 * nothing AND the arithmetic behind it was wrong» — by asking what the sum
 * would have been if the name edge existed.
 */
const HAND_NAMED = { prefix: "npc_dota_shadow_shaman_ward", owner: 27 };
/**
 * Radiant tower damage reproduced EXACTLY at 634 = `m_flTowerDamage` counting
 * hero attackers ONLY (SPEC-0045).
 */
const RADIANT_TOWER_HERO_ONLY = 634;
/**
 * Valve's per-hero `m_flTowerDamage` on the referee match — the second referee,
 * and the one that answers the founder's «споруди — за референсом».
 *
 * Read on 2026-08-11 from the replay still on disk:
 * `go run ./cmd/replay-parser ../../data/replays/8916184791.dem.bz2
 * --census-entities=CDOTA_Data`, slot order joined the way SPEC-0045 joined it.
 * The Radiant five sum to 0+388+0+163+83 = **634**, which is that report's
 * figure to the unit — so the slot mapping is confirmed by a number nobody
 * chose here.
 */
const VALVE_TOWER_DAMAGE = new Map<number, number>([
  [14, 1_269], // Pudge
  [27, 12_275], // Shadow Shaman
  [2, 1_470], // Axe
  [106, 3_465], // Ember Spirit
  [67, 4_734], // Spectre
  [99, 0], // Bristleback
  [9, 388], // Mirana
  [26, 0], // Lion
  [64, 163], // Jakiro
  [41, 83], // Faceless Void
]);

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

const here = dirname(fileURLToPath(import.meta.url));
const replayDir = join(here, "../../../../data/replays");

const db = createDb(env.DATABASE_URL);

const pct = (part: number, whole: number): string =>
  `${((100 * part) / Math.max(whole, 1)).toFixed(1)}%`;
const num = (value: number): string => value.toLocaleString("en-US");

try {
  const rows = await db
    .select({
      matchId: matchReplayDerived.matchId,
      derived: derivedPayload(),
      matchRaw: matches.raw,
    })
    .from(matchReplayDerived)
    .innerJoin(matches, eq(matches.matchId, matchReplayDerived.matchId));

  console.log(
    "# The ownership join — can a summon's damage reach its owner? (SPEC-0048 §A)\n",
  );
  console.log(
    "`pnpm probe:ownership-join`, **0 vendor calls**. Every number below is " +
      "read off banked rows.\n",
  );

  interface Row {
    matchId: number;
    match: Match;
    damage: readonly DerivedDamageEvent[];
    owned: readonly DerivedOwnedUnit[];
    hasCensus: boolean;
    /**
     * The CONTROL: (unit name, team) → owner, from a source that resolved it
     * through Valve's own last-hit counter rather than through any name. Two
     * banked streams carry it — a creep death whose `attackerUnit` is set is a
     * unit a hero owns, and a hero death classified `summon` names its owner —
     * and neither has ever spoken to a naming rule. Keyed by `unitKey`.
     */
    audited: Map<string, number>;
    /** The same pairs, unpacked, for readers that need the two halves. */
    auditedPairs: readonly { unit: string; team: number; owner: number }[];
  }
  const usable: Row[] = [];
  /**
   * The control's population is EVERY row carrying a census, not only the 16
   * that also carry damage: the question «does this naming rule name the right
   * hero» is about names, and restricting it to the damage rows would have
   * thrown away 98% of the evidence for no reason.
   */
  const controlRows: Row[] = [];
  let withDamage = 0;
  for (const row of rows) {
    const matchId = Number(row.matchId);
    try {
      const damage = readDerivedDamage(row.derived, matchId);
      const owned = readDerivedOwnedUnits(row.derived, matchId);
      const match = mapStratzMatch(row.matchRaw);
      const sideOf = new Map(
        match.players.map((p) => [p.heroId, p.isRadiant ? 2 : 3]),
      );
      /**
       * Keyed by (name, TEAM), and conflicts poison the key rather than
       * resolving it. Both halves are load-bearing: dominated neutrals carry
       * IDENTICAL names on both sides inside one match (`units.go` measured
       * `neutral_enraged_wildkin` on team 4 and team 2 at once), so a
       * name-only map would silently credit one team's creep to the other's
       * hero; and Rubick stealing a summon puts one name under two owners on
       * ONE team, which is the ambiguity the parser's own rule ends in
       * silence — exactly one survivor or nothing.
       */
      const audited = new Map<string, number>();
      const poisoned = new Set<string>();
      const observe = (unit: string, team: number, owner: number): void => {
        const key = unitKey(unit, team);
        const seen = audited.get(key);
        if (seen !== undefined && seen !== owner) {
          poisoned.add(key);
          return;
        }
        audited.set(key, owner);
      };
      for (const death of readDerivedCreepDeaths(row.derived, matchId) ?? []) {
        if (death.attackerUnit === undefined) continue;
        const team = sideOf.get(death.attackerHeroId);
        if (team === undefined) continue;
        observe(death.attackerUnit, team, death.attackerHeroId);
      }
      for (const death of readDerivedHeroDeaths(row.derived, matchId) ?? []) {
        if (death.killerKind !== "summon" || death.killerHeroId === undefined) {
          continue;
        }
        observe(death.killerUnit, death.killerTeam, death.killerHeroId);
      }
      for (const key of poisoned) audited.delete(key);
      const auditedPairs = [...audited].map(([key, owner]) => {
        const cut = key.lastIndexOf("|");
        return {
          unit: key.slice(0, cut),
          team: Number(key.slice(cut + 1)),
          owner,
        };
      });
      const parsedRow: Row = {
        matchId,
        match,
        damage: damage ?? [],
        owned: owned ?? [],
        hasCensus: owned !== undefined,
        audited,
        auditedPairs,
      };
      if (parsedRow.hasCensus) controlRows.push(parsedRow);
      if (damage === undefined) continue;
      withDamage += 1;
      usable.push(parsedRow);
    } catch {
      continue;
    }
  }
  console.log(
    `${rows.length} parsed rows, **${withDamage}** carrying a damage stream, ` +
      `**${usable.filter((r) => r.hasCensus).length}** carrying BOTH damage and ` +
      `the owned-unit census, **${controlRows.length}** carrying a census at all ` +
      `(the control's population).\n`,
  );

  // ---------------------------------------------------------------- referee
  const referee = usable.find((row) => row.matchId === REFEREE_MATCH);
  console.log(`## The referee match ${REFEREE_MATCH}\n`);
  if (referee === undefined) {
    console.log(
      "**Absent.** The row carries no damage stream (or no row at all), so " +
        "the gate cannot be evaluated on the match the spec names. Nothing " +
        "below replaces it.\n",
    );
  } else {
    const demOnDisk = existsSync(replayDir)
      ? readdirSync(replayDir).filter((f) =>
          f.startsWith(String(REFEREE_MATCH)),
        )
      : [];
    console.log(
      `- damage: **${num(referee.damage.length)}** entries\n` +
        `- owned-unit census: **${referee.hasCensus ? `${referee.owned.length} rows` : "ABSENT"}**\n` +
        `- \`.dem\` still on disk: ${demOnDisk.length > 0 ? `yes (${demOnDisk.join(", ")})` : "no"}\n`,
    );

    const teams = teamOf(referee.match);
    const unresolved = [...unresolvedUnitsOf(referee.damage).values()].sort(
      (a, b) => b.toHeroes - a.toHeroes,
    );
    const ownHand = ownHandDamage(referee.damage);

    console.log("### What the census offers\n");
    if (referee.owned.length === 0) {
      console.log("The census is EMPTY — no owner can be proposed at all.\n");
    } else {
      console.log(
        "| owner | class | class tail | label | label tail | units |",
      );
      console.log("| --- | --- | --- | --- | --- | ---: |");
      for (const unit of [...referee.owned].sort((a, b) =>
        a.ownerHeroId === b.ownerHeroId
          ? a.class.localeCompare(b.class)
          : a.ownerHeroId - b.ownerHeroId,
      )) {
        console.log(
          `| ${heroName(unit.ownerHeroId)} (${unit.ownerHeroId}) | \`${unit.class}\` | ` +
            `\`${classTail(unit.class)}\` | ${unit.label === undefined || unit.label === "" ? "—" : `\`${unit.label}\``} | ` +
            `${normalize(unit.label ?? "") === "" ? "—" : `\`${normalize(unit.label ?? "")}\``} | ${unit.instances} |`,
        );
      }
      console.log("");
    }

    console.log(
      "### What the damage stream cannot attribute (top 12 by hero damage)\n",
    );
    console.log(
      "| unit | tail | team | →heroes | →bldgs | →other | →illus | events |",
    );
    console.log("| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |");
    for (const row of unresolved.slice(0, 12)) {
      console.log(
        `| \`${row.unit}\` | \`${unitTail(row.unit)}\` | ${row.team} | ` +
          `${num(row.toHeroes)} | ${num(row.toBuildings)} | ${num(row.toOther)} | ` +
          `${num(row.toIllusions)} | ${row.events} |`,
      );
    }
    console.log("");

    // The join, rule by rule.
    console.log("### The join, rule by rule\n");
    console.log(
      "One row per candidate key. `resolved` counts UNITS whose name reached " +
        "exactly one owner; `ambiguous` reached two or more and must end in " +
        "silence; `silent` reached none.\n",
    );
    console.log(
      "| rule | units resolved | ambiguous | silent | Σ hero damage joined | Σ to Shadow Shaman |",
    );
    console.log("| --- | ---: | ---: | ---: | ---: | ---: |");
    const gateBy = new Map<Rule, number>();
    for (const rule of RULES) {
      let resolved = 0;
      let ambiguous = 0;
      let silent = 0;
      let joined = 0;
      let toGate = 0;
      for (const row of unresolved) {
        const candidates = candidatesFor(
          row.unit,
          row.team,
          referee.owned,
          teams,
          rule,
          true,
        );
        if (candidates.length === 1) {
          resolved += 1;
          joined += row.toHeroes;
          if (candidates[0]?.ownerHeroId === GATE_HERO_ID)
            toGate += row.toHeroes;
        } else if (candidates.length > 1) {
          ambiguous += 1;
        } else {
          silent += 1;
        }
      }
      gateBy.set(rule, toGate);
      console.log(
        `| ${rule} | ${resolved} | ${ambiguous} | ${silent} | ${num(joined)} | ${num(toGate)} |`,
      );
    }
    console.log("");

    // ------------------------------------------------------------- the gate
    const winner = RULES.find((rule) => gateBy.get(rule) === GATE_SUM);
    const shamanOwnHand = ownHand.get(GATE_HERO_ID)?.toHeroes ?? 0;
    console.log("### THE GATE\n");
    console.log(
      `Shadow Shaman (${GATE_HERO_ID}) deals **${num(shamanOwnHand)}** with his own ` +
        `hands and Valve credits him **${num(VALVE_HERO_DAMAGE.get(GATE_HERO_ID) ?? 0)}**. ` +
        `The join must supply exactly **${num(GATE_SUM)}**.\n`,
    );
    for (const rule of RULES) {
      const joined = gateBy.get(rule) ?? 0;
      console.log(
        `- \`${rule}\`: ${num(joined)} → ${joined === GATE_SUM ? "**PASS**" : `MISS (${num(joined - GATE_SUM)})`}`,
      );
    }
    console.log(
      `\n**Verdict: ${winner === undefined ? "NO — the gate is not met by any rule" : `YES via \`${winner}\``}.**\n`,
    );

    // ------------------------------------------------- per-hero after the join
    if (winner !== undefined) {
      console.log("### Per-hero, after the join\n");
      console.log("| hero | own hand | from owned | total | Valve | diff |");
      console.log("| --- | ---: | ---: | ---: | ---: | ---: |");
      const fromOwned = new Map<number, number>();
      for (const row of unresolved) {
        const candidates = candidatesFor(
          row.unit,
          row.team,
          referee.owned,
          teams,
          winner,
          true,
        );
        const only = candidates.length === 1 ? candidates[0] : undefined;
        if (only === undefined) continue;
        fromOwned.set(
          only.ownerHeroId,
          (fromOwned.get(only.ownerHeroId) ?? 0) + row.toHeroes,
        );
      }
      for (const player of referee.match.players) {
        const own = ownHand.get(player.heroId)?.toHeroes ?? 0;
        const owned = fromOwned.get(player.heroId) ?? 0;
        const valve = VALVE_HERO_DAMAGE.get(player.heroId);
        const diff = valve === undefined ? undefined : own + owned - valve;
        console.log(
          `| ${heroName(player.heroId)} (${player.heroId}) | ${num(own)} | ${num(owned)} | ` +
            `${num(own + owned)} | ${valve === undefined ? "—" : num(valve)} | ` +
            `${diff === undefined ? "—" : diff === 0 ? "0" : `${diff > 0 ? "+" : "−"}${num(Math.abs(diff))}`} |`,
        );
      }
      console.log("");
    }

    // ------------------------------------- what the gate would have been given the name
    const family = unresolved.filter((row) =>
      row.unit.startsWith(HAND_NAMED.prefix),
    );
    console.log(
      "### Diagnosis — would the arithmetic have worked, given the name?\n",
    );
    console.log(
      `Hand-naming the family \`${HAND_NAMED.prefix}*\` (a diagnosis, NOT a ` +
        "rule — a hand-written unit table is the source this repo bans) and " +
        "summing it the way the join would:\n",
    );
    console.log("| unit | →heroes | →bldgs | →other | →illus | events |");
    console.log("| --- | ---: | ---: | ---: | ---: | ---: |");
    for (const row of family) {
      console.log(
        `| \`${row.unit}\` | ${num(row.toHeroes)} | ${num(row.toBuildings)} | ` +
          `${num(row.toOther)} | ${num(row.toIllusions)} | ${row.events} |`,
      );
    }
    const familyHero = family.reduce((acc, row) => acc + row.toHeroes, 0);
    const familyAll = family.reduce(
      (acc, row) =>
        acc + row.toHeroes + row.toBuildings + row.toOther + row.toIllusions,
      0,
    );
    console.log(
      `\n**Σ to heroes = ${num(familyHero)}** against the gate's ` +
        `${num(GATE_SUM)} → ${familyHero === GATE_SUM ? "**EXACT**" : `off by ${num(familyHero - GATE_SUM)}`}. ` +
        `Σ over all targets = ${num(familyAll)}.\n`,
    );

    // ------------------------------------- the audited edge already in the bank
    console.log("### Is the name edge already banked, under another stream?\n");
    console.log(
      "The control's own source, asked as a question about THIS match: the " +
        "creep stream banks `attackerUnit` beside `attackerHeroId` whenever a " +
        "unit a hero owns last-hits something, and the hero-death stream does " +
        "the same for a `summon` kill. Both are (name → owner) pairs Valve's " +
        "counter resolved — no naming rule involved. What do they cover here?\n",
    );
    console.log("| unit | audited owner | →heroes |");
    console.log("| --- | --- | ---: |");
    let auditedHeroDamage = 0;
    let auditedToGate = 0;
    for (const row of unresolved) {
      const owner = referee.audited.get(unitKey(row.unit, row.team));
      if (owner === undefined) continue;
      auditedHeroDamage += row.toHeroes;
      if (owner === GATE_HERO_ID) auditedToGate += row.toHeroes;
      console.log(
        `| \`${row.unit}\` | ${heroName(owner)} (${owner}) | ${num(row.toHeroes)} |`,
      );
    }
    console.log(
      `\nΣ hero damage this banked edge would credit: **${num(auditedHeroDamage)}**, ` +
        `of which **${num(auditedToGate)}** to Shadow Shaman — against the gate's ` +
        `${num(GATE_SUM)} → ${auditedToGate === GATE_SUM ? "**EXACT**" : `off by ${num(auditedToGate - GATE_SUM)}`}.\n`,
    );

    // ------------------------------------------------- the building question
    console.log("### The building question (founder decision, 2026-08-11)\n");
    console.log(
      "«Споруди — за референсом»: whether an owned unit's BUILDING damage " +
        "belongs to its owner is Valve's answer to give, not ours. The referee " +
        "is per-hero `m_flTowerDamage`, read off the replay still on disk. Its " +
        `Radiant five sum to ${num(RADIANT_TOWER_HERO_ONLY)}, which is ` +
        "SPEC-0045's figure to the unit — so the slot join is confirmed by a " +
        "number nobody here chose, before it is used.\n",
    );
    console.log(
      "| hero | own hand →bldgs | + owned units | Valve `m_flTowerDamage` | own hand alone | with owned units |",
    );
    console.log("| --- | ---: | ---: | ---: | :-- | :-- |");
    let ownAloneExact = 0;
    let withOwnedExact = 0;
    for (const player of referee.match.players) {
      const own = ownHand.get(player.heroId)?.toBuildings ?? 0;
      const owned = unresolved
        .filter(
          (row) =>
            referee.audited.get(unitKey(row.unit, row.team)) === player.heroId,
        )
        .reduce((acc, row) => acc + row.toBuildings, 0);
      const valve = VALVE_TOWER_DAMAGE.get(player.heroId);
      if (valve === undefined) continue;
      if (own === valve) ownAloneExact += 1;
      if (own + owned === valve) withOwnedExact += 1;
      console.log(
        `| ${heroName(player.heroId)} (${player.heroId}) | ${num(own)} | ` +
          `${num(own + owned)} | ${num(valve)} | ` +
          `${own === valve ? "**exact**" : `off by ${num(own - valve)}`} | ` +
          `${own + owned === valve ? "**exact**" : `off by ${num(own + owned - valve)}`} |`,
      );
    }
    console.log(
      `\n**Own hand alone: ${ownAloneExact}/10 exact. With owned units credited: ` +
        `${withOwnedExact}/10.** Whichever is larger IS the answer — the rule is ` +
        "Valve's own attribution, and this is Valve stating it.\n",
    );
  }

  // ---------------------------------------------------------------- control
  console.log("## The control — does a rule that fires also tell the truth?\n");
  console.log(
    "Every (unit name → owner) pair an AUDITED source already resolved: a " +
      "creep death whose `attackerUnit` is set, and a hero death classified " +
      "`summon`. Valve's last-hit counter named those owners; a naming rule " +
      "never saw them. `silent` is not a failure — the counter had already " +
      "answered. **Only `disagree` is a defect**, and one is enough to sink a " +
      "rule: it would credit the wrong hero on a page whose whole purpose is " +
      "agreeing with the client.\n",
  );
  console.log("| rule | agree | disagree | silent |");
  console.log("| --- | ---: | ---: | ---: |");
  const disagreements = new Map<string, number>();
  for (const rule of RULES) {
    let agree = 0;
    let disagree = 0;
    let silent = 0;
    for (const row of controlRows) {
      const teams = teamOf(row.match);
      for (const { unit, team, owner } of row.auditedPairs) {
        const candidates = candidatesFor(
          unit,
          team,
          row.owned,
          teams,
          rule,
          true,
        );
        const only = candidates.length === 1 ? candidates[0] : undefined;
        if (only === undefined) silent += 1;
        else if (only.ownerHeroId === owner) agree += 1;
        else {
          disagree += 1;
          const key =
            `\`${unit}\` — counter says ${heroName(owner)}, ` +
            `${rule} says ${heroName(only.ownerHeroId)} (\`${only.via}\`)`;
          disagreements.set(key, (disagreements.get(key) ?? 0) + 1);
        }
      }
    }
    console.log(
      `| ${rule} | ${agree} ${agree + disagree === 0 ? "" : `(${pct(agree, agree + disagree)})`} | ` +
        `**${disagree}** | ${silent} |`,
    );
  }
  console.log("");
  if (disagreements.size > 0) {
    console.log("| disagreement | pairs |\n| --- | ---: |");
    for (const [key, count] of [...disagreements].sort((a, b) => b[1] - a[1])) {
      console.log(`| ${key} | ${count} |`);
    }
    console.log("");
  }

  // ------------------------------------------- coverage of the banked edge
  console.log("## Coverage — how far does the banked audited edge reach?\n");
  console.log(
    "The gate's alternative, priced across every match that carries a damage " +
      "stream. A unit reaches this edge only by LAST-HITTING something or " +
      "killing a hero, so a summon that only ever damaged heroes is invisible " +
      "to it — that is the coverage question, and it is the reason this table " +
      "exists rather than an assurance that the referee match generalises.\n",
  );
  console.log(
    "| match | unattributed →heroes | covered by the edge | share | units covered |",
  );
  console.log("| ---: | ---: | ---: | ---: | ---: |");
  let allHeroDamage = 0;
  let allCovered = 0;
  let allUnits = 0;
  let allUnitsCovered = 0;
  for (const row of usable) {
    const units = [...unresolvedUnitsOf(row.damage).values()];
    const heroDamage = units.reduce((acc, unit) => acc + unit.toHeroes, 0);
    const covered = units
      .filter((unit) => row.audited.has(unitKey(unit.unit, unit.team)))
      .reduce((acc, unit) => acc + unit.toHeroes, 0);
    const unitsCovered = units.filter((unit) =>
      row.audited.has(unitKey(unit.unit, unit.team)),
    ).length;
    allHeroDamage += heroDamage;
    allCovered += covered;
    allUnits += units.length;
    allUnitsCovered += unitsCovered;
    console.log(
      `| ${row.matchId} | ${num(heroDamage)} | ${num(covered)} | ` +
        `${pct(covered, heroDamage)} | ${unitsCovered}/${units.length} |`,
    );
  }
  console.log(
    `| **all ${usable.length}** | **${num(allHeroDamage)}** | **${num(allCovered)}** | ` +
      `**${pct(allCovered, allHeroDamage)}** | **${allUnitsCovered}/${allUnits}** |\n`,
  );
  console.log(
    "**Read the share against what it is a share OF**: the denominator is all " +
      "damage by units with no hero id, which is mostly lane creeps and towers " +
      "— things that belong to nobody and must never be credited. A low share " +
      "is the expected shape; what matters is whether the units it covers are " +
      "the SUMMONS.\n",
  );
  console.log("| unit | matches | audited owner seen | Σ →heroes |");
  console.log("| --- | ---: | ---: | ---: |");
  const coveredNames = new Map<string, { matches: number; value: number }>();
  for (const row of usable) {
    for (const unit of unresolvedUnitsOf(row.damage).values()) {
      if (!row.audited.has(unitKey(unit.unit, unit.team))) continue;
      const seen = coveredNames.get(unit.unit) ?? { matches: 0, value: 0 };
      seen.matches += 1;
      seen.value += unit.toHeroes;
      coveredNames.set(unit.unit, seen);
    }
  }
  for (const [unit, seen] of [...coveredNames].sort(
    (a, b) => b[1].value - a[1].value,
  )) {
    console.log(`| \`${unit}\` | ${seen.matches} | yes | ${num(seen.value)} |`);
  }
  console.log("");

  // -------------------------------------------- the vendor referee, 16 matches
  console.log("## Does it agree with the client on matches we did NOT tune?\n");
  console.log(
    "The coverage table above counts damage; this one counts the thing the " +
      "spec actually promises — hero rows that reproduce the client's number. " +
      "STRATZ carries `heroDamage` per player and the cache already holds it, " +
      "so it costs 0 calls. **It is validated before it is trusted**: on the " +
      "referee match it must reproduce the replay's own `m_flHeroDamage`, " +
      "which was read from the `.dem` and never from a vendor.\n",
  );
  const refereeRow = usable.find((row) => row.matchId === REFEREE_MATCH);
  if (refereeRow !== undefined) {
    let vendorAgrees = 0;
    let vendorSeen = 0;
    const disagreeing: string[] = [];
    const refereeOwnHand = ownHandDamage(refereeRow.damage);
    for (const player of refereeRow.match.players) {
      const valve = VALVE_HERO_DAMAGE.get(player.heroId);
      if (valve === undefined || player.heroDamage === undefined) continue;
      vendorSeen += 1;
      if (player.heroDamage === valve) vendorAgrees += 1;
      else {
        const ours = refereeOwnHand.get(player.heroId)?.toHeroes ?? 0;
        disagreeing.push(
          `\`${heroName(player.heroId)}\`: replay ${num(valve)}, STRATZ ` +
            `${num(player.heroDamage)}, ours ${num(ours)}`,
        );
      }
    }
    if (disagreeing.length > 0) {
      console.log(
        "Where the two referees disagree — worth reading against the " +
          "Jakiro +794 / Spectre −119 residuals SPEC-0045 left unexplained:\n\n" +
          disagreeing.map((line) => `- ${line}`).join("\n") +
          "\n",
      );
    }
    console.log(
      `Validation: STRATZ agrees with the replay's own counter on ` +
        `**${vendorAgrees} of ${vendorSeen}** heroes of match ${REFEREE_MATCH}.` +
        `${vendorAgrees === vendorSeen && vendorSeen > 0 ? " The vendor number IS Valve's number, so it can referee the other 15." : " **It does not reproduce it — the table below is therefore NOT a client comparison**, and says only how two sources differ."}\n`,
    );
  }
  console.log("| match | rows | exact today | exact with the banked edge |");
  console.log("| ---: | ---: | ---: | ---: |");
  let rowsSeen = 0;
  let exactBefore = 0;
  let exactAfter = 0;
  for (const row of usable) {
    const own = ownHandDamage(row.damage);
    const units = [...unresolvedUnitsOf(row.damage).values()];
    const credited = new Map<number, number>();
    for (const unit of units) {
      const owner = row.audited.get(unitKey(unit.unit, unit.team));
      if (owner === undefined) continue;
      credited.set(owner, (credited.get(owner) ?? 0) + unit.toHeroes);
    }
    let seen = 0;
    let before = 0;
    let after = 0;
    for (const player of row.match.players) {
      if (player.heroDamage === undefined) continue;
      seen += 1;
      const hand = own.get(player.heroId)?.toHeroes ?? 0;
      if (hand === player.heroDamage) before += 1;
      if (hand + (credited.get(player.heroId) ?? 0) === player.heroDamage) {
        after += 1;
      }
    }
    rowsSeen += seen;
    exactBefore += before;
    exactAfter += after;
    console.log(`| ${row.matchId} | ${seen} | ${before} | ${after} |`);
  }
  console.log(
    `| **all ${usable.length}** | **${rowsSeen}** | **${exactBefore}** ` +
      `(${pct(exactBefore, rowsSeen)}) | **${exactAfter}** (${pct(exactAfter, rowsSeen)}) |\n`,
  );

  // ------------------------------------------------------------ whole corpus
  console.log("## Corpus-wide, and whether the team filter matters\n");
  console.log(
    "The same join over every row carrying both streams. The two right-hand " +
      "columns are the same run with the team filter REMOVED: if they do not " +
      "move, `summariseMatchDamage` needs no team information and its " +
      "signature stays as the spec left it.\n",
  );
  console.log(
    "| rule | resolved | ambiguous | silent | resolved (no team filter) | ambiguous (no team filter) |",
  );
  console.log("| --- | ---: | ---: | ---: | ---: | ---: |");
  for (const rule of RULES) {
    const counts = { resolved: 0, ambiguous: 0, silent: 0 };
    const loose = { resolved: 0, ambiguous: 0 };
    for (const row of usable) {
      if (!row.hasCensus) continue;
      const teams = teamOf(row.match);
      for (const unit of unresolvedUnitsOf(row.damage).values()) {
        const strict = candidatesFor(
          unit.unit,
          unit.team,
          row.owned,
          teams,
          rule,
          true,
        );
        if (strict.length === 1) counts.resolved += 1;
        else if (strict.length > 1) counts.ambiguous += 1;
        else counts.silent += 1;
        const wide = candidatesFor(
          unit.unit,
          unit.team,
          row.owned,
          teams,
          rule,
          false,
        );
        if (wide.length === 1) loose.resolved += 1;
        else if (wide.length > 1) loose.ambiguous += 1;
      }
    }
    console.log(
      `| ${rule} | ${counts.resolved} | ${counts.ambiguous} | ${counts.silent} ` +
        `(${pct(counts.silent, counts.resolved + counts.ambiguous + counts.silent)}) | ` +
        `${loose.resolved} | ${loose.ambiguous} |`,
    );
  }
  console.log("");
} finally {
  await db.$client.end();
}
