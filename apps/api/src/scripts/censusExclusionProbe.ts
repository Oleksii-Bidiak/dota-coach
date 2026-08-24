import { spawn } from "node:child_process";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import {
  heroName,
  mulberry32,
  percentile,
  type DerivedDamageEvent,
  type DerivedOwnedUnit,
  type Match,
} from "@dotacoach/core";
import { mapStratzMatch } from "@dotacoach/dota-client";
import { and, eq, sql } from "drizzle-orm";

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
 * `pnpm probe:census-exclusion` — SPEC-0055 §B and §C. **0 vendor calls.**
 *
 * SPEC-0048 credits a summon's damage to its owner only when the unit KILLED
 * something. A unit that merely dealt damage stays an orphan, and 4 of the 16
 * damage-stream matches gained nothing from that edge while the `ownedUnits`
 * census is present on all 16. This probe asks whether the census can close
 * that hole WITHOUT the class→name table SPEC-0035 bans: the census proposes
 * candidate owners on the unit's team, and a second, independent side — Valve's
 * own `m_flHeroDamage` — picks one, the same shape `attributeOwned` uses for
 * creep deaths.
 *
 * **It is written to be killed.** Three pre-committed rules, each answered
 * PASS/FAIL below, decide whether anything ships:
 *
 *  1. a shuffled control performing within 20% of the real assignment means the
 *     referee cannot discriminate — STOP, nothing ships;
 *  2. ties on more than 20% of orphan damage value mean the measurement
 *     publishes and the wiring does not;
 *  3. any regression on the eight heroes SPEC-0048 left exact kills the wiring.
 *
 * §C runs regardless of that gate: the evidence table it prints is game
 * knowledge (which combat-log names a census class can co-occur with, the
 * Chen/Doom teaching material) and it is EVIDENCE, never a shipped mapping.
 *
 * The helpers below are deliberately LOCAL, for the reason `killerJoinProbe`
 * states: a probe that imports the rule it is judging is measuring itself.
 */

const HERE = dirname(fileURLToPath(import.meta.url));
const REPLAY_DIR = join(HERE, "../../../../data/replays");
const PARSER_DIR = join(HERE, "../../../../services/replay-parser");

/**
 * The match SPEC-0045 read Valve's own per-hero counter off, and the only one
 * where this probe's referee extraction can be VALIDATED before it is trusted.
 */
const REFEREE_MATCH = 8_916_184_791;

/**
 * `m_flHeroDamage` per hero on {@link REFEREE_MATCH}, as SPEC-0045 read it from
 * the replay's `CDOTA_Data` entities by hand.
 *
 * It is not the referee here — the referee is read from the `.dem` per match
 * (founder decision, 2026-08-12). This table is the CHECK on that reading: an
 * extraction that cannot reproduce these ten numbers exactly has mis-parsed the
 * census dump or mis-joined the slots, and every number downstream of it would
 * be fiction. The probe refuses to continue in that case.
 */
const SPEC_0045_HERO_DAMAGE = new Map<number, number>([
  [99, 13_963], // Bristleback
  [9, 5_729], // Mirana
  [26, 4_619], // Lion
  [41, 6_466], // Faceless Void
  [14, 7_833], // Pudge
  [2, 14_107], // Axe
  [106, 28_843], // Ember Spirit
  [64, 9_950], // Jakiro
  [67, 15_891], // Spectre
  [27, 6_640], // Shadow Shaman
]);

/** Kill-rule 1: the shuffled control may not reach this share of the real run. */
const CONTROL_CEILING = 0.8;
/** Kill-rule 2: ties may not cover more than this share of orphan damage value. */
const TIE_CEILING = 0.2;
/**
 * The tie band, pre-committed by the founder 2026-08-12: **exact equality**.
 *
 * A wider band can only ADD ties, never remove them, so a FAIL at 0 cannot be
 * bought by a threshold — which is why the gate reads this value and the ladder
 * beside it is printed as sensitivity rather than as an alternative gate.
 */
const GATE_EPSILON = 0;
const EPSILON_LADDER = [0, 0.01, 0.05] as const;

/** Heroes whose census rows this probe teaches from first (SPEC-0055 §C). */
const KNOWLEDGE_HEROES = new Map<number, string>([
  [66, "Chen"],
  [58, "Enchantress"],
  [69, "Doom"],
]);

const args = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    shuffles: { type: "string" },
    seed: { type: "string" },
    match: { type: "string" },
    refresh: { type: "boolean" },
  },
});
const refresh = args.values.refresh === true;
const shuffles = Number(args.values.shuffles ?? 200);
const seed = Number(args.values.seed ?? 1);
const onlyMatch =
  args.values.match === undefined ? undefined : Number(args.values.match);

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

const num = (value: number): string => value.toLocaleString("en-US");
const pct = (part: number, whole: number): string =>
  `${((100 * part) / Math.max(whole, 1)).toFixed(1)}%`;
const median = (values: readonly number[]): number =>
  percentile(values, 0.5) ?? 0;

// ---------------------------------------------------------------- the streams

/** One attacker the damage stream could not resolve to a hero, by (name, team). */
interface OrphanUnit {
  unit: string;
  team: number;
  events: number;
  toHeroes: number;
}

const unitKey = (unit: string, team: number): string => `${unit}|${team}`;

/**
 * Where one entry lands, under the ladder `summariseMatchDamage` already
 * applies. Only the hero bucket is scored here: `m_flHeroDamage` is the
 * referee, and it counts nothing else.
 */
function isHeroDamage(event: DerivedDamageEvent): boolean {
  if (event.targetIsBuilding === true) return false;
  if (event.targetHeroId === undefined) return false;
  return event.targetIsIllusion !== true && event.targetIsSelf !== true;
}

/** Every attacker with no hero id, grouped by (name, team). */
function orphanUnitsOf(
  damage: readonly DerivedDamageEvent[],
): Map<string, OrphanUnit> {
  const units = new Map<string, OrphanUnit>();
  for (const event of damage) {
    if (event.attackerHeroId !== undefined) continue;
    const key = unitKey(event.attackerUnit, event.attackerTeam);
    const row = units.get(key) ?? {
      unit: event.attackerUnit,
      team: event.attackerTeam,
      events: 0,
      toHeroes: 0,
    };
    row.events += 1;
    if (isHeroDamage(event)) row.toHeroes += event.value;
    units.set(key, row);
  }
  return units;
}

/** Damage each hero dealt to heroes with their OWN hands. */
function ownHandDamage(
  damage: readonly DerivedDamageEvent[],
): Map<number, number> {
  const rows = new Map<number, number>();
  for (const event of damage) {
    if (event.attackerHeroId === undefined) continue;
    if (!isHeroDamage(event)) continue;
    rows.set(
      event.attackerHeroId,
      (rows.get(event.attackerHeroId) ?? 0) + event.value,
    );
  }
  return rows;
}

const teamOf = (match: Match): Map<number, number> =>
  new Map(match.players.map((p) => [p.heroId, p.isRadiant ? 2 : 3]));

/**
 * One match, reduced to what the two sections read.
 *
 * The damage array itself is NOT kept: a stored row carries ~28,000 entries and
 * holding sixteen of them beside their raw jsonb is how the first run of this
 * probe died at a 4 GB heap. Everything below is an aggregate of that array,
 * computed once while it is in scope and kept instead of it.
 */
interface Row {
  matchId: number;
  match: Match;
  /** Attackers with no hero id, by (name, team) — the join's whole subject. */
  orphans: readonly OrphanUnit[];
  /** Hero damage each hero dealt with their own hands. */
  ownHand: Map<number, number>;
  events: number;
  census: readonly DerivedOwnedUnit[];
  hasCensus: boolean;
  /** The SPEC-0048 kill-edge table: (unit name, team) → owner, audited. */
  killEdge: Map<string, number>;
  demFile?: string;
}

// ------------------------------------------------------------- the referee

/**
 * Runs the Go parser's entity census over one `.dem` and returns its stdout.
 *
 * `go run` rather than a built binary, for the reason `replayParse.ts` records:
 * Windows Smart App Control refuses freshly linked executables of this repo
 * non-deterministically, and `go run` is not blocked.
 */
function census(demPath: string, focus: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      "go",
      ["run", "./cmd/replay-parser", demPath, `--census-entities=${focus}`],
      { cwd: PARSER_DIR, stdio: ["ignore", "pipe", "pipe"] },
    );
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve(stdout);
      else reject(new Error(`census exited ${code}: ${stderr.slice(0, 400)}`));
    });
  });
}

/**
 * Slot → hero id, off `CDOTA_PlayerResource`.
 *
 * The key is `m_vecPlayerTeamData.NNNN.m_nSelectedHeroID` — the same one the
 * production extractor reads (`positions.go`), not a second decoding of the
 * same fact.
 */
function parseSlotHeroes(dump: string): Map<number, number> {
  const slots = new Map<number, number>();
  const pattern = /m_vecPlayerTeamData\.(\d+)\.m_nSelectedHeroID = (\d+)/g;
  for (const hit of dump.matchAll(pattern)) {
    const slot = Number(hit[1]);
    const heroId = Number(hit[2]);
    if (heroId > 0) slots.set(slot, heroId);
  }
  return slots;
}

/**
 * Per-slot `m_flHeroDamage`, off `CDOTA_DataRadiant` / `CDOTA_DataDire`.
 *
 * The key PREFIX is read from the dump rather than assumed: this file quotes
 * no Source 2 array name it has not seen printed. What it does assume is the
 * seating — Radiant holds slots 0–4 and Dire 5–9 — and that assumption is not
 * left standing on its own: on the referee match the join must reproduce
 * {@link SPEC_0045_HERO_DAMAGE} exactly, and a wrong seating cannot.
 */
function parseTeamHeroDamage(dump: string): Map<number, Map<number, number>> {
  const bySide = new Map<number, Map<number, number>>();
  let side: number | undefined;
  for (const line of dump.split(/\r?\n/)) {
    const header = /^### (CDOTA_Data\w+)/.exec(line);
    if (header !== null) {
      const name = header[1] ?? "";
      side =
        name === "CDOTA_DataRadiant"
          ? 2
          : name === "CDOTA_DataDire"
            ? 3
            : undefined;
      continue;
    }
    if (side === undefined) continue;
    const value = /\.(\d+)\.m_flHeroDamage = ([\d.e+-]+)/.exec(line);
    if (value === null) continue;
    const rows = bySide.get(side) ?? new Map<number, number>();
    rows.set(Number(value[1]), Math.round(Number(value[2])));
    bySide.set(side, rows);
  }
  return bySide;
}

/**
 * Where extracted referees are kept between runs.
 *
 * A cache is normally the wrong thing in a probe — «re-measure before quoting»
 * is a standing rule of this repo — and it is right here for one reason that
 * does not generalise: **a `.dem` is immutable**, so `m_flHeroDamage` for a
 * given match cannot change, only become unreadable when the replay expires.
 * What the cache actually buys is a probe that finishes: extracting a referee
 * costs a full parse of a 56 MB replay, sixteen of them do not fit in one
 * sitting, and each is written the moment it is read — so an interrupted run
 * resumes instead of starting over. `--refresh` ignores it entirely.
 *
 * It is NOT a source: nothing but this probe reads it, it is gitignored, and
 * the numbers that matter live in the spec's probe report, where a measurement
 * that outlives its replay belongs.
 */
const REFEREE_CACHE = join(HERE, "../../../../data/referee-hero-damage.json");

function loadRefereeCache(): Map<number, Map<number, number>> {
  if (!existsSync(REFEREE_CACHE)) return new Map();
  try {
    const parsed: unknown = JSON.parse(readFileSync(REFEREE_CACHE, "utf8"));
    if (typeof parsed !== "object" || parsed === null) return new Map();
    const cache = new Map<number, Map<number, number>>();
    for (const [matchId, heroes] of Object.entries(parsed)) {
      if (typeof heroes !== "object" || heroes === null) continue;
      const perHero = new Map<number, number>();
      for (const [heroId, value] of Object.entries(heroes)) {
        if (typeof value === "number") perHero.set(Number(heroId), value);
      }
      cache.set(Number(matchId), perHero);
    }
    return cache;
  } catch {
    // A corrupt cache is a cache, not a finding — re-extract rather than stop.
    return new Map();
  }
}

function saveRefereeCache(cache: Map<number, Map<number, number>>): void {
  const plain: Record<string, Record<string, number>> = {};
  for (const [matchId, heroes] of cache) {
    plain[String(matchId)] = Object.fromEntries(
      [...heroes].map(([heroId, value]) => [String(heroId), value]),
    );
  }
  writeFileSync(REFEREE_CACHE, `${JSON.stringify(plain, null, 2)}\n`);
}

/** Valve's own per-hero hero-damage counter for one match, or a stated failure. */
async function refereeFor(
  demPath: string,
): Promise<{ referee: Map<number, number> } | { failure: string }> {
  try {
    // ONE pass over the replay for both halves of the join. The census
    // COLLECTS every class whatever the focus — the focus only chooses what is
    // printed — so asking for `CDOTA_` (every Dota class, matched
    // case-insensitively) buys the PlayerResource block and the per-team data
    // block for the price of one parse. Two parses of a 56 MB replay per match
    // was this probe's entire runtime.
    const dump = await census(demPath, "CDOTA_");
    const slots = parseSlotHeroes(dump);
    const bySide = parseTeamHeroDamage(dump);
    const referee = new Map<number, number>();
    for (const [slot, heroId] of slots) {
      // Radiant seats 0–4, Dire 5–9; the team array is indexed within the team.
      const side = slot < 5 ? 2 : 3;
      const value = bySide.get(side)?.get(slot % 5);
      if (value !== undefined) referee.set(heroId, value);
    }
    if (referee.size === 0) {
      return {
        failure: "the census printed no m_flHeroDamage this probe could join",
      };
    }
    return { referee };
  } catch (error) {
    return { failure: error instanceof Error ? error.message : String(error) };
  }
}

// ------------------------------------------------------------- the assignment

interface RunResult {
  /** Σ (|residual| before − |residual| after) over accepted assignments. */
  improvement: number;
  assignedValue: number;
  assignedUnits: number;
  tieValue: number;
  tieUnits: number;
  /** Orphans no candidate could improve, or with no candidate at all. */
  refusedValue: number;
  refusedUnits: number;
  /**
   * Orphan value where the referee actually had a CHOICE — two or more
   * candidates it would have accepted.
   *
   * The spec's tie ceiling is written against «orphan damage value», which
   * includes lane creeps and towers that belong to nobody and are refused by
   * every candidate. That denominator can only flatter the gate, so this
   * harsher one is measured beside it and printed: ties over the value the
   * mechanism was actually deciding about.
   */
  contestedValue: number;
  /** Heroes landing EXACTLY on the referee after the run. */
  exact: number;
  credited: Map<number, number>;
}

/**
 * One pass of the census-exclusion assignment.
 *
 * Orphans are taken biggest-first, which is deterministic and stated rather
 * than incidental: an assignment changes the assignee's residual, so the order
 * is part of the rule.
 *
 * @param eligibleByTeam the candidate pool per team — heroes whose census rows
 * the kill edge has not already consumed. Permuting THIS is the control.
 * @param epsilon the tie band as a share of the value at stake; 0 is exact
 * equality and is what the gate reads.
 */
function runAssignment(
  orphans: readonly OrphanUnit[],
  baseTotals: ReadonlyMap<number, number>,
  referee: ReadonlyMap<number, number>,
  eligibleByTeam: ReadonlyMap<number, ReadonlySet<number>>,
  epsilon: number,
): RunResult {
  const totals = new Map(baseTotals);
  const credited = new Map<number, number>();
  const result: RunResult = {
    improvement: 0,
    assignedValue: 0,
    assignedUnits: 0,
    tieValue: 0,
    tieUnits: 0,
    refusedValue: 0,
    refusedUnits: 0,
    contestedValue: 0,
    exact: 0,
    credited,
  };

  for (const orphan of [...orphans].sort((a, b) => b.toHeroes - a.toHeroes)) {
    const pool = eligibleByTeam.get(orphan.team);
    const scored = [...(pool ?? [])]
      .filter((heroId) => referee.has(heroId))
      .map((heroId) => {
        const residual = (referee.get(heroId) ?? 0) - (totals.get(heroId) ?? 0);
        return {
          heroId,
          improvement:
            Math.abs(residual) - Math.abs(residual - orphan.toHeroes),
        };
      })
      // «Accepted only if it moves the assignee's TOTAL toward m_flHeroDamage»
      // — a candidate the assignment would push further away is not a
      // candidate, it is a refusal.
      .filter((candidate) => candidate.improvement > 0);

    if (scored.length === 0) {
      result.refusedUnits += 1;
      result.refusedValue += orphan.toHeroes;
      continue;
    }
    if (scored.length > 1) result.contestedValue += orphan.toHeroes;
    const best = Math.max(...scored.map((candidate) => candidate.improvement));
    const band = epsilon * orphan.toHeroes;
    const tied = scored.filter(
      (candidate) => best - candidate.improvement <= band,
    );
    if (tied.length > 1) {
      // Ambiguity is not resolved by force (SPEC-0055 §B.2).
      result.tieUnits += 1;
      result.tieValue += orphan.toHeroes;
      continue;
    }
    const winner = tied[0];
    if (winner === undefined) continue;
    totals.set(
      winner.heroId,
      (totals.get(winner.heroId) ?? 0) + orphan.toHeroes,
    );
    credited.set(
      winner.heroId,
      (credited.get(winner.heroId) ?? 0) + orphan.toHeroes,
    );
    result.improvement += winner.improvement;
    result.assignedUnits += 1;
    result.assignedValue += orphan.toHeroes;
  }

  for (const [heroId, valveNumber] of referee) {
    if ((totals.get(heroId) ?? 0) === valveNumber) result.exact += 1;
  }
  return result;
}

/**
 * The control: the same census, attached to the wrong heroes.
 *
 * A permutation of the team's five heroes carries the eligible SET with it, so
 * a pool of three becomes a different three of the same size. That is the
 * question the control has to ask — «is it the census that identifies the
 * owner, or would any three teammates do?» — and it is why permuting the
 * candidate list itself would have measured nothing: the list is the whole
 * pool, and a permutation of a set is that set.
 */
function permuteEligible(
  eligibleByTeam: ReadonlyMap<number, ReadonlySet<number>>,
  rosterByTeam: ReadonlyMap<number, readonly number[]>,
  random: () => number,
): Map<number, ReadonlySet<number>> {
  const permuted = new Map<number, ReadonlySet<number>>();
  for (const [team, eligible] of eligibleByTeam) {
    const roster = [...(rosterByTeam.get(team) ?? [])];
    for (let i = roster.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      const a = roster[i];
      const b = roster[j];
      if (a !== undefined && b !== undefined) {
        roster[i] = b;
        roster[j] = a;
      }
    }
    const original = rosterByTeam.get(team) ?? [];
    const mapped = new Set<number>();
    for (const heroId of eligible) {
      const at = original.indexOf(heroId);
      const image = at < 0 ? heroId : (roster[at] ?? heroId);
      mapped.add(image);
    }
    permuted.set(team, mapped);
  }
  return permuted;
}

// ------------------------------------------------------------------ the run

const db = createDb(env.DATABASE_URL);

try {
  // Filtered in SQL, not in JS: only rows carrying a damage stream are of any
  // use here, and reading all ~990 raw payloads to discover that is what
  // exhausted the heap on the first run. Since SPEC-0085 (01.3-07) a
  // decomposed row's damage may live in its own column rather than in `raw`,
  // so the predicate checks both — either shape counts as present.
  const damagePresent = sql`(jsonb_exists(raw, 'damage') OR damage IS NOT NULL)`;
  const ids = await db
    .select({ matchId: matchReplayDerived.matchId })
    .from(matchReplayDerived)
    .where(
      onlyMatch === undefined
        ? damagePresent
        : and(damagePresent, eq(matchReplayDerived.matchId, onlyMatch)),
    );

  const onDisk = existsSync(REPLAY_DIR) ? readdirSync(REPLAY_DIR) : [];

  const rows: Row[] = [];
  // ONE raw row in memory at a time. A stored damage row is ~28,000 entries
  // beside its modifier and position streams, and holding sixteen of them at
  // once exhausts a 4 GB heap — measured twice before this loop was written
  // this way.
  for (const { matchId: storedId } of ids) {
    const matchId = Number(storedId);
    const [record] = await db
      .select({
        derived: derivedPayload(),
        matchRaw: matches.raw,
      })
      .from(matchReplayDerived)
      .innerJoin(matches, eq(matches.matchId, matchReplayDerived.matchId))
      .where(eq(matchReplayDerived.matchId, storedId))
      .limit(1);
    if (record === undefined) continue;
    try {
      const damage = readDerivedDamage(record.derived, matchId);
      if (damage === undefined) continue;
      const census = readDerivedOwnedUnits(record.derived, matchId);
      const match = mapStratzMatch(record.matchRaw);
      const sideOf = teamOf(match);

      const demFile = onDisk.find((file) => file.startsWith(String(matchId)));

      // The SPEC-0048 edge, rebuilt here rather than imported: (unit, team) →
      // owner, poisoned by a conflict instead of resolved by one.
      //
      // Built ONLY for the §B population: it costs two more validating reads
      // of a large stored row, and §C never asks who owned anything — it asks
      // which names and which classes were in the same match.
      const killEdge = new Map<string, number>();
      if (demFile !== undefined) {
        const poisoned = new Set<string>();
        const observe = (unit: string, team: number, owner: number): void => {
          const key = unitKey(unit, team);
          const seen = killEdge.get(key);
          if (seen !== undefined && seen !== owner) {
            poisoned.add(key);
            return;
          }
          killEdge.set(key, owner);
        };
        for (const death of readDerivedCreepDeaths(record.derived, matchId) ??
          []) {
          if (death.attackerUnit === undefined) continue;
          const team = sideOf.get(death.attackerHeroId);
          if (team === undefined) continue;
          observe(death.attackerUnit, team, death.attackerHeroId);
        }
        for (const death of readDerivedHeroDeaths(record.derived, matchId) ??
          []) {
          if (
            death.killerKind !== "summon" ||
            death.killerHeroId === undefined
          ) {
            continue;
          }
          observe(death.killerUnit, death.killerTeam, death.killerHeroId);
        }
        for (const key of poisoned) killEdge.delete(key);
      }

      rows.push({
        matchId,
        match,
        orphans: [...orphanUnitsOf(damage).values()],
        ownHand: ownHandDamage(damage),
        events: damage.length,
        census: census ?? [],
        hasCensus: census !== undefined,
        killEdge,
        ...(demFile === undefined ? {} : { demFile }),
      });
    } catch {
      continue;
    }
  }

  console.log(
    "# Ownership via census exclusion — can the census name an owner the kill edge cannot? (SPEC-0055)\n",
  );
  console.log(
    "`pnpm probe:census-exclusion`, **0 vendor calls**. The damage stream, the " +
      "owned-unit census and the kill edge are read off banked rows; the " +
      "referee is read off the `.dem` still on disk (founder decision, " +
      "2026-08-12 — the vendor's `heroDamage` is NOT used here).\n",
  );

  // ------------------------------------------------------------- population
  const withCensus = rows.filter((row) => row.hasCensus);
  const withDem = withCensus.filter((row) => row.demFile !== undefined);
  console.log("## Population — the three-way intersection\n");
  console.log("| population | matches |");
  console.log("| --- | ---: |");
  console.log(`| carrying a damage stream | ${rows.length} |`);
  console.log(`| damage + owned-unit census | ${withCensus.length} |`);
  console.log(
    `| damage + census + a \`.dem\` still on disk (**§B population**) | **${withDem.length}** |`,
  );
  console.log("");
  if (withDem.length === 0) {
    console.log(
      "**§B cannot be measured**: the referee this spec's founder chose is " +
        "Valve's own `m_flHeroDamage`, which lives in the replay, and no " +
        "replay of a damage-stream match is on disk. Replays die in under 57 " +
        "days and cannot be re-requested (ADR-0013), so this is a coverage " +
        "fact, not a defect. §C below runs on the banked rows and is " +
        "unaffected.\n",
    );
  }

  // --------------------------------------------------------------- referee
  const referees = refresh ? new Map() : loadRefereeCache();
  const refereeFailures: string[] = [];
  let extracted = 0;
  for (const row of withDem) {
    if (referees.has(row.matchId)) continue;
    const demPath = join(REPLAY_DIR, row.demFile ?? "");
    const answer = await refereeFor(demPath);
    if ("failure" in answer) {
      refereeFailures.push(`${row.matchId}: ${answer.failure}`);
      continue;
    }
    referees.set(row.matchId, answer.referee);
    extracted += 1;
    // Written per match, not at the end: a run that is interrupted after ten
    // replays has still paid for ten and must not pay again.
    saveRefereeCache(referees);
  }

  if (withDem.length > 0) {
    console.log("## The referee, validated before it is trusted\n");
    console.log(
      "Per-hero `m_flHeroDamage`, read from each replay's `CDOTA_Data` " +
        "entities and joined to heroes through " +
        "`m_vecPlayerTeamData.NNNN.m_nSelectedHeroID` — the same key the " +
        "production extractor reads. On match " +
        `${REFEREE_MATCH} the reading must reproduce SPEC-0045's hand-read ` +
        "table EXACTLY; a mis-parsed dump or a wrong seating cannot.\n",
    );
    const refereeCheck = referees.get(REFEREE_MATCH);
    if (refereeCheck === undefined) {
      console.log(
        `**Not validated** — match ${REFEREE_MATCH} is not in the §B ` +
          "population, so every referee below is UNCHECKED. Read the §B " +
          "numbers as provisional and say so anywhere they are quoted.\n",
      );
    } else {
      const wrong: string[] = [];
      for (const [heroId, expected] of SPEC_0045_HERO_DAMAGE) {
        const got = refereeCheck.get(heroId);
        if (got !== expected) {
          wrong.push(
            `${heroName(heroId)} (${heroId}): SPEC-0045 ${num(expected)}, read ${
              got === undefined ? "nothing" : num(got)
            }`,
          );
        }
      }
      if (wrong.length > 0) {
        console.log(
          `**VALIDATION FAILED on ${wrong.length} of ${SPEC_0045_HERO_DAMAGE.size} heroes.** ` +
            "Nothing downstream of this reading is computed — a referee that " +
            "cannot reproduce a number read by hand from the same file is not " +
            "a referee.\n\n" +
            wrong.map((line) => `- ${line}`).join("\n") +
            "\n",
        );
        process.exitCode = 1;
        throw new Error("referee validation failed");
      }
      console.log(
        `**Validated**: all ${SPEC_0045_HERO_DAMAGE.size} heroes of match ` +
          `${REFEREE_MATCH} reproduce SPEC-0045 exactly.\n`,
      );
      console.log(
        `${extracted} referee(s) were read from a replay in this run; ` +
          `${referees.size - extracted} came from the on-disk cache of earlier ` +
          "extractions (a `.dem` is immutable, so a cached referee cannot go " +
          "stale — `--refresh` re-reads anyway).\n",
      );
    }
    if (refereeFailures.length > 0) {
      console.log(
        `${refereeFailures.length} replay(s) gave no referee and are excluded:\n\n` +
          refereeFailures.map((line) => `- ${line}`).join("\n") +
          "\n",
      );
    }
    console.log(
      "**One caveat, stated rather than discovered later:** the entity census " +
        "SAMPLES (every 500 updates of the class), so a referee value is the " +
        "last sample rather than the final tick. On the validated match that " +
        "makes no difference to any of the ten numbers; on the others it is " +
        "an unmeasured bound.\n",
    );
  }

  // -------------------------------------------------------------------- §B
  interface MatchOutcome {
    matchId: number;
    orphanValue: number;
    real: RunResult;
    nullImprovements: number[];
    tieByEpsilon: Map<number, number>;
    poolSize: number;
    consumed: number;
    /** Heroes already ON the referee before this spec touches anything. */
    exactBefore: number;
    /** Heroes still BELOW the referee, and by how much in total. */
    roomHeroes: number;
    roomValue: number;
    /** Heroes ABOVE the referee — no assignment can help them. */
    aboveHeroes: number;
    /**
     * Teams whose eligible pool IS the whole roster. On such a team a
     * permutation maps the pool onto itself, so the control is a no-op — and a
     * control that cannot differ measures the CENSUS being uninformative, not
     * the referee being blind. Counted so the verdict can say which.
     */
    vacuousTeams: number;
    pools: string;
  }
  const outcomes: MatchOutcome[] = [];

  for (const row of withDem) {
    const referee = referees.get(row.matchId);
    if (referee === undefined) continue;

    const orphans = row.orphans;
    // The kill edge already owns these — SPEC-0048 credits them, and this
    // spec may not move them.
    const unresolved = orphans.filter(
      (orphan) => !row.killEdge.has(unitKey(orphan.unit, orphan.team)),
    );
    const orphanValue = unresolved.reduce(
      (sum, orphan) => sum + orphan.toHeroes,
      0,
    );

    const baseTotals = new Map(row.ownHand);
    const consumedHeroes = new Set<number>();
    for (const orphan of orphans) {
      const owner = row.killEdge.get(unitKey(orphan.unit, orphan.team));
      if (owner === undefined) continue;
      consumedHeroes.add(owner);
      baseTotals.set(owner, (baseTotals.get(owner) ?? 0) + orphan.toHeroes);
    }

    const sideOf = teamOf(row.match);
    const rosterByTeam = new Map<number, number[]>();
    for (const player of row.match.players) {
      const team = player.isRadiant ? 2 : 3;
      rosterByTeam.set(team, [
        ...(rosterByTeam.get(team) ?? []),
        player.heroId,
      ]);
    }
    const censusOwners = new Set(row.census.map((unit) => unit.ownerHeroId));
    const eligibleByTeam = new Map<number, Set<number>>();
    for (const heroId of censusOwners) {
      if (consumedHeroes.has(heroId)) continue;
      const team = sideOf.get(heroId);
      if (team === undefined) continue;
      const pool = eligibleByTeam.get(team) ?? new Set<number>();
      pool.add(heroId);
      eligibleByTeam.set(team, pool);
    }

    const real = runAssignment(
      unresolved,
      baseTotals,
      referee,
      eligibleByTeam,
      GATE_EPSILON,
    );
    const tieByEpsilon = new Map<number, number>();
    for (const epsilon of EPSILON_LADDER) {
      tieByEpsilon.set(
        epsilon,
        runAssignment(unresolved, baseTotals, referee, eligibleByTeam, epsilon)
          .tieValue,
      );
    }
    const random = mulberry32(seed + row.matchId);
    const nullImprovements: number[] = [];
    for (let i = 0; i < shuffles; i += 1) {
      nullImprovements.push(
        runAssignment(
          unresolved,
          baseTotals,
          referee,
          permuteEligible(eligibleByTeam, rosterByTeam, random),
          GATE_EPSILON,
        ).improvement,
      );
    }

    let exactBefore = 0;
    let roomHeroes = 0;
    let roomValue = 0;
    let aboveHeroes = 0;
    for (const [heroId, valveNumber] of referee) {
      const residual = valveNumber - (baseTotals.get(heroId) ?? 0);
      if (residual === 0) exactBefore += 1;
      else if (residual > 0) {
        roomHeroes += 1;
        roomValue += residual;
      } else aboveHeroes += 1;
    }
    let vacuousTeams = 0;
    const pools: string[] = [];
    for (const [team, roster] of rosterByTeam) {
      const pool = eligibleByTeam.get(team)?.size ?? 0;
      pools.push(`${pool}/${roster.length}`);
      if (pool === roster.length) vacuousTeams += 1;
    }

    outcomes.push({
      matchId: row.matchId,
      orphanValue,
      real,
      nullImprovements,
      tieByEpsilon,
      poolSize: [...eligibleByTeam.values()].reduce(
        (sum, pool) => sum + pool.size,
        0,
      ),
      consumed: consumedHeroes.size,
      exactBefore,
      roomHeroes,
      roomValue,
      aboveHeroes,
      vacuousTeams,
      pools: pools.join(" "),
    });
  }

  if (outcomes.length > 0) {
    console.log("## §B — the assignment, against its own control\n");
    console.log(
      "`improvement` is Σ (|residual| before − |residual| after) over accepted " +
        "assignments, where the residual is the gap to Valve's counter. The " +
        `null is ${shuffles} permutations of which teammates the census points ` +
        `at (seed ${seed}) — same machinery, same referee, wrong owners.\n`,
    );
    console.log(
      "| match | orphan →heroes | pools | real improvement | null median | null p95 | null/real | assigned | ties (ε=0) | refused |",
    );
    console.log(
      "| ---: | ---: | :-- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
    );
    for (const outcome of outcomes) {
      const nullMedian = median(outcome.nullImprovements);
      console.log(
        `| ${outcome.matchId} | ${num(outcome.orphanValue)} | ${outcome.pools} | ` +
          `${num(outcome.real.improvement)} | ${num(Math.round(nullMedian))} | ` +
          `${num(Math.round(percentile(outcome.nullImprovements, 0.95) ?? 0))} | ` +
          `${outcome.real.improvement === 0 ? "—" : pct(nullMedian, outcome.real.improvement)} | ` +
          `${num(outcome.real.assignedValue)} | ${num(outcome.real.tieValue)} | ` +
          `${num(outcome.real.refusedValue)} |`,
      );
    }
    const pooledOrphan = outcomes.reduce((sum, o) => sum + o.orphanValue, 0);
    const pooledReal = outcomes.reduce((sum, o) => sum + o.real.improvement, 0);
    const pooledNull = outcomes.reduce(
      (sum, o) => sum + median(o.nullImprovements),
      0,
    );
    const pooledTie = outcomes.reduce((sum, o) => sum + o.real.tieValue, 0);
    const pooledAssigned = outcomes.reduce(
      (sum, o) => sum + o.real.assignedValue,
      0,
    );
    const pooledRefused = outcomes.reduce(
      (sum, o) => sum + o.real.refusedValue,
      0,
    );
    console.log(
      `| **all ${outcomes.length}** | **${num(pooledOrphan)}** | | **${num(pooledReal)}** | ` +
        `**${num(Math.round(pooledNull))}** | | **${pooledReal === 0 ? "—" : pct(pooledNull, pooledReal)}** | ` +
        `**${num(pooledAssigned)}** | **${num(pooledTie)}** | **${num(pooledRefused)}** |\n`,
    );

    // ------------------------------------ how much room the referee leaves
    console.log("### The room the assignment has — before it is judged\n");
    console.log(
      "An assignment can only shrink a residual that EXISTS. This table is the " +
        "ceiling on the whole mechanism: a hero already on Valve's number, or " +
        "above it, cannot be helped by crediting them anything, and the " +
        "kill-edge join of SPEC-0048 has already put most of them there. Read " +
        "the improvement columns above against `room`, not against orphan " +
        "damage.\n",
    );
    console.log(
      "| match | heroes exact today | still below (room) | Σ room | above the referee | pools | control vacuous on |",
    );
    console.log("| ---: | ---: | ---: | ---: | ---: | :-- | ---: |");
    for (const outcome of outcomes) {
      console.log(
        `| ${outcome.matchId} | ${outcome.exactBefore} | ${outcome.roomHeroes} | ` +
          `${num(outcome.roomValue)} | ${outcome.aboveHeroes} | ${outcome.pools} | ` +
          `${outcome.vacuousTeams} of 2 teams |`,
      );
    }
    console.log(
      `| **all ${outcomes.length}** | **${outcomes.reduce((s, o) => s + o.exactBefore, 0)}** | ` +
        `**${outcomes.reduce((s, o) => s + o.roomHeroes, 0)}** | ` +
        `**${num(outcomes.reduce((s, o) => s + o.roomValue, 0))}** | ` +
        `**${outcomes.reduce((s, o) => s + o.aboveHeroes, 0)}** | | ` +
        `**${outcomes.reduce((s, o) => s + o.vacuousTeams, 0)} of ${outcomes.length * 2}** |\n`,
    );
    console.log(
      "**`pools` is the census's own discriminating power**, per team: how " +
        "many heroes it proposes as candidates out of five. Where it proposes " +
        "all five, a permutation maps the pool onto itself and the control " +
        "CANNOT differ from the real run — a 100% null on such a match says " +
        "the census named everybody, not that the referee is blind. The two " +
        "readings are different findings and this column is what tells them " +
        "apart.\n",
    );

    console.log("### The tie band, as sensitivity\n");
    console.log(
      "The gate reads ε = 0 (exact equality), pre-committed by the founder " +
        "2026-08-12. A wider band can only ADD ties, so a FAIL at 0 cannot be " +
        "bought by a threshold; the ladder exists so a PASS at 0 that breaks " +
        "at 1% is visible as fragile rather than quoted as a pass.\n",
    );
    const pooledContested = outcomes.reduce(
      (sum, o) => sum + o.real.contestedValue,
      0,
    );
    console.log(
      "| ε | tie value | share of orphan damage (the gate) | share of CONTESTED damage |",
    );
    console.log("| ---: | ---: | ---: | ---: |");
    for (const epsilon of EPSILON_LADDER) {
      const value = outcomes.reduce(
        (sum, o) => sum + (o.tieByEpsilon.get(epsilon) ?? 0),
        0,
      );
      console.log(
        `| ${epsilon === 0 ? "0 (gate)" : `${epsilon * 100}%`} | ${num(value)} | ` +
          `${pct(value, pooledOrphan)} | ${pct(value, pooledContested)} |`,
      );
    }
    console.log(
      `\nThe gate reads the middle column, which is the spec's own wording. The ` +
        `right-hand one is the harsher denominator and is printed so the gate ` +
        `cannot be passed on dilution: of ${num(pooledOrphan)} orphan hero damage, ` +
        `only **${num(pooledContested)}** was ever contested by two candidates — ` +
        "the rest is lane creeps and towers, which belong to nobody and are " +
        "refused by every candidate rather than tied over.\n",
    );

    // ------------------------------------------------------------ the floor
    console.log("### The floor — the eight heroes SPEC-0048 left exact\n");
    const floorRow = withDem.find((row) => row.matchId === REFEREE_MATCH);
    const floorReferee = referees.get(REFEREE_MATCH);
    const floorOutcome = outcomes.find((o) => o.matchId === REFEREE_MATCH);
    const floorInPopulation =
      floorRow !== undefined &&
      floorReferee !== undefined &&
      floorOutcome !== undefined;
    /**
     * Whether the floor actually HELD, not whether it could be checked.
     *
     * Computed here and read by kill-rule 3 below, because a verdict a human
     * writes into the spec is not a verdict the next run can contradict —
     * which is the whole point of printing PASS/FAIL rather than prose.
     */
    let floorMoved: number[] = [];
    if (
      floorRow === undefined ||
      floorReferee === undefined ||
      floorOutcome === undefined
    ) {
      console.log(
        `Match ${REFEREE_MATCH} is not in the §B population, so the floor is ` +
          "NOT verified by this run. No wiring may ship on that basis.\n",
      );
    } else {
      const baseTotals = new Map(floorRow.ownHand);
      for (const orphan of floorRow.orphans) {
        const owner = floorRow.killEdge.get(unitKey(orphan.unit, orphan.team));
        if (owner === undefined) continue;
        baseTotals.set(owner, (baseTotals.get(owner) ?? 0) + orphan.toHeroes);
      }
      const exactToday = [...floorReferee]
        .filter(([heroId, value]) => (baseTotals.get(heroId) ?? 0) === value)
        .map(([heroId]) => heroId);
      const moved = exactToday.filter(
        (heroId) => (floorOutcome.real.credited.get(heroId) ?? 0) !== 0,
      );
      floorMoved = moved;
      console.log(
        `Exact today on match ${REFEREE_MATCH}: **${exactToday.length} of ` +
          `${floorReferee.size}** — ${exactToday.map((id) => `${heroName(id)} (${id})`).join(", ")}.\n`,
      );
      console.log(
        moved.length === 0
          ? "**None of them is credited anything by this assignment.**\n"
          : `**${moved.length} MOVED**: ${moved.map((id) => heroName(id)).join(", ")}.\n`,
      );
    }

    // -------------------------------------------------------- the kill rules
    console.log("### The kill-rules, answered\n");
    const controlRatio = pooledReal === 0 ? 1 : pooledNull / pooledReal;
    const tieShare = pooledOrphan === 0 ? 0 : pooledTie / pooledOrphan;
    const fragile =
      outcomes.reduce((sum, o) => sum + (o.tieByEpsilon.get(0.01) ?? 0), 0) /
        Math.max(pooledOrphan, 1) >
      TIE_CEILING;
    const floorHeld = floorInPopulation && floorMoved.length === 0;
    const vacuous = outcomes.reduce((sum, o) => sum + o.vacuousTeams, 0);
    console.log(
      `1. **Shuffled control** — the null reaches ${pct(pooledNull, pooledReal)} of the ` +
        `real improvement, against a ceiling of ${CONTROL_CEILING * 100}%: ` +
        `**${controlRatio > CONTROL_CEILING ? "FAIL — nothing ships; STOP, Founder queue" : "PASS"}**.` +
        (controlRatio > CONTROL_CEILING
          ? ` The control is VACUOUS on ${vacuous} of ${outcomes.length * 2} team-sides ` +
            "(the census proposes the whole roster there, so a permutation " +
            "cannot change the pool). Where that is the whole story, the " +
            "finding is «the census does not narrow the candidates», which " +
            "is a fact about the census — not evidence that a referee could " +
            "not have judged it."
          : ""),
    );
    console.log(
      `2. **Ties** — ${pct(pooledTie, pooledOrphan)} of orphan damage value ends in a tie at ` +
        `ε = 0, against a ceiling of ${TIE_CEILING * 100}%: ` +
        `**${tieShare > TIE_CEILING ? "FAIL — the measurement publishes, the wiring does not" : fragile ? "PASS at ε=0, FRAGILE (fails at 1%) — treated as FAIL" : "PASS"}**.`,
    );
    console.log(
      `3. **The floor** — ${
        !floorInPopulation
          ? "**FAIL for shipping**: the reference match is absent from the " +
            "population, so the eight exact heroes were never checked"
          : floorHeld
            ? "**PASS** — none of the heroes SPEC-0048 left exactly on Valve's " +
              "number is credited anything by this assignment"
            : `**FAIL** — ${floorMoved.length} of the heroes SPEC-0048 left exact MOVED: ` +
              floorMoved.map((id) => heroName(id)).join(", ")
      }.\n`,
    );
  }

  // -------------------------------------------------------------------- §C
  console.log(
    "## §C — census class ↔ the combat-log names it can co-occur with\n",
  );
  console.log(
    "Evidence, not a mapping. Nothing downstream reads this table as a " +
      "constant: a hand-written class→name table is the banned source " +
      "(SPEC-0035), and a co-occurrence is not an identity. The population is " +
      "every damage-stream match carrying a census — every census row IS a " +
      "hero-owned unit, so no hand classification of «summon or dominated» is " +
      "needed or made.\n",
  );

  const classMatches = new Map<string, Set<number>>();
  const classOwners = new Map<string, Set<number>>();
  /** class → the most heroes that owned it inside a SINGLE match. */
  const classOwnersWithinMatch = new Map<string, number>();
  /**
   * class → the non-empty `m_szUnitLabel`s the wire attached to it.
   *
   * Valve reuses generic classes for summons (`ownership.go` measured
   * `CDOTA_BaseNPC_Creep_Neutral` covering an Enchantress's dominated creeps
   * AND a Wraith King's skeletons), so the label is the only thing that says
   * WHICH unit a generic class was this time. It is printed, never joined on.
   */
  const classLabels = new Map<string, Set<string>>();
  const nameMatches = new Map<string, Set<number>>();
  const nameEvents = new Map<string, number>();
  for (const row of withCensus) {
    const ownersHere = new Map<string, Set<number>>();
    for (const unit of row.census) {
      const seen = classMatches.get(unit.class) ?? new Set<number>();
      seen.add(row.matchId);
      classMatches.set(unit.class, seen);
      const owners = classOwners.get(unit.class) ?? new Set<number>();
      owners.add(unit.ownerHeroId);
      classOwners.set(unit.class, owners);
      const here = ownersHere.get(unit.class) ?? new Set<number>();
      here.add(unit.ownerHeroId);
      ownersHere.set(unit.class, here);
      if (unit.label !== undefined && unit.label !== "") {
        const labels = classLabels.get(unit.class) ?? new Set<string>();
        labels.add(unit.label);
        classLabels.set(unit.class, labels);
      }
    }
    for (const [className, owners] of ownersHere) {
      classOwnersWithinMatch.set(
        className,
        Math.max(classOwnersWithinMatch.get(className) ?? 0, owners.size),
      );
    }
    for (const orphan of row.orphans) {
      const seen = nameMatches.get(orphan.unit) ?? new Set<number>();
      seen.add(row.matchId);
      nameMatches.set(orphan.unit, seen);
      nameEvents.set(
        orphan.unit,
        (nameEvents.get(orphan.unit) ?? 0) + orphan.events,
      );
    }
  }

  console.log(
    `${withCensus.length} matches carry both streams, holding ` +
      `**${classMatches.size}** distinct census classes and **${nameMatches.size}** ` +
      "distinct unattributed combat-log names.\n",
  );
  console.log(
    `Match ids: ${withCensus.map((row) => row.matchId).join(", ")}.\n`,
  );

  console.log("### The teaching heroes first\n");
  const teachingRows: string[] = [];
  for (const [heroId, name] of KNOWLEDGE_HEROES) {
    const owned = [...classOwners]
      .filter(([, owners]) => owners.has(heroId))
      .map(([className]) => className);
    const present = withCensus.filter((row) =>
      row.census.some((unit) => unit.ownerHeroId === heroId),
    );
    teachingRows.push(
      `- **${name} (${heroId})** — census rows in ${present.length} of ` +
        `${withCensus.length} matches${
          owned.length === 0
            ? ": **absent**, so this run teaches nothing about them yet"
            : `: ${owned.map((c) => `\`${c}\``).join(", ")} (matches ${present
                .map((row) => row.matchId)
                .join(", ")})`
        }`,
    );
  }
  console.log(`${teachingRows.join("\n")}\n`);
  console.log(
    "A hero absent here is absent from the CORPUS, not from the game — the " +
      "wave adds matches weekly, and the spec's own instruction is to say so " +
      "and run on what exists.\n",
  );

  // ------------------------------------------- which classes can teach at all
  console.log("### Which census classes can name an owner at all\n");
  console.log(
    "A class several heroes own INSIDE ONE MATCH cannot say whose unit " +
      "something was, however exclusive its name co-occurrence looks. That is " +
      "not a judgement about the class, it is arithmetic — and it is the same " +
      "property §B needs, measured here on the whole census population rather " +
      "than on the replays still on disk.\n",
  );
  console.log(
    "| census class | matches | owners in one match | the wire's own label | teaches? |",
  );
  console.log("| --- | ---: | ---: | --- | :-- |");
  const singleOwnerClasses = new Set<string>();
  for (const [className, inMatches] of [...classMatches].sort(
    (a, b) => b[1].size - a[1].size || a[0].localeCompare(b[0]),
  )) {
    const within = classOwnersWithinMatch.get(className) ?? 0;
    if (within === 1) singleOwnerClasses.add(className);
    const labels = [...(classLabels.get(className) ?? [])];
    console.log(
      `| \`${className}\` | ${inMatches.size} | ${within} | ${
        labels.length === 0
          ? "—"
          : labels.map((label) => `\`${label}\``).join(", ")
      } | ${within === 1 ? "**yes — one owner**" : "no"} |`,
    );
  }
  console.log(
    `\n**${singleOwnerClasses.size} of ${classMatches.size}** classes are owned ` +
      "by exactly one hero in every match they appear in. Only those enter the " +
      "table below.\n",
  );

  console.log("### The evidence table\n");
  console.log(
    "A pair is listed when the NAME never appears in a match the CLASS is " +
      "absent from — the strongest statement co-occurrence can make, and it is " +
      "still not an identity: two units that always travel together are " +
      "indistinguishable to this table.\n",
  );
  console.log(
    "| census class | owner(s) | combat-log name | name in | class in | both | exclusive |",
  );
  console.log("| --- | --- | --- | ---: | ---: | ---: | :-- |");
  const evidence: {
    className: string;
    name: string;
    nameIn: number;
    classIn: number;
    both: number;
    owners: number[];
  }[] = [];
  for (const [className, inMatches] of classMatches) {
    if (!singleOwnerClasses.has(className)) continue;
    for (const [name, nameIn] of nameMatches) {
      let both = 0;
      for (const matchId of nameIn) if (inMatches.has(matchId)) both += 1;
      if (both === 0) continue;
      if (both !== nameIn.size) continue;
      evidence.push({
        className,
        name,
        nameIn: nameIn.size,
        classIn: inMatches.size,
        both,
        owners: [...(classOwners.get(className) ?? [])],
      });
    }
  }
  evidence.sort(
    (a, b) => b.nameIn - a.nameIn || a.className.localeCompare(b.className),
  );
  // An output cap, and it is printed rather than silent: a truncated table that
  // does not say it was truncated reads as «this is everything».
  const EVIDENCE_ROWS = 80;
  for (const line of evidence.slice(0, EVIDENCE_ROWS)) {
    console.log(
      `| \`${line.className}\` | ${line.owners.map((id) => `${heroName(id)} (${id})`).join(", ")} | ` +
        `\`${line.name}\` | ${line.nameIn} | ${line.classIn} | ${line.both} | ` +
        `${line.nameIn === line.classIn ? "both ways" : "name ⇒ class"} |`,
    );
  }
  console.log(
    `\n${evidence.length} pairs qualify; ${Math.max(evidence.length - EVIDENCE_ROWS, 0)} are cut by the ${EVIDENCE_ROWS}-row cap.\n`,
  );

  console.log("### Neutral names that surfaced — the Chen/Doom material\n");
  const neutrals = [...nameMatches]
    .filter(([name]) => name.startsWith("npc_dota_neutral_"))
    .sort((a, b) => b[1].size - a[1].size);
  if (neutrals.length === 0) {
    console.log(
      "None — no `npc_dota_neutral_*` name appears in these matches.\n",
    );
  } else {
    console.log("| neutral | matches | damage events |");
    console.log("| --- | ---: | ---: |");
    for (const [name, seen] of neutrals) {
      console.log(
        `| \`${name}\` | ${seen.size} | ${num(nameEvents.get(name) ?? 0)} |`,
      );
    }
    console.log(
      "\nThese are the units a Chen or a Doom player has to know by sight. " +
        "The list is what the corpus HAS, not what the game holds.\n",
    );
  }
} finally {
  await db.$client.end();
}
