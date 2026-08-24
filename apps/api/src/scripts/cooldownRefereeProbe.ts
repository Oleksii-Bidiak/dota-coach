import { spawn } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { sql } from "drizzle-orm";

import type {
  DerivedDamageEvent,
  DerivedHeroDeath,
  DerivedItemPurchase,
  DerivedItemUse,
  DerivedResourceSample,
  MatchEpisodes,
  MechanicFacts,
  MechanicSnapshot,
} from "@dotacoach/core";
import { mapStratzMatch } from "@dotacoach/dota-client";

import {
  readDerivedDamage,
  readDerivedHeroDeaths,
  readDerivedItemPurchases,
  readDerivedItemUses,
  readDerivedResourceSamples,
} from "../corpus/readDerivedPlayback";
import { createDb } from "../db";
import { rawResidueColumn } from "../db/derivedPayload";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * ```
 * pnpm probe:cooldown-referee -- --all              # every .dem still on disk
 * pnpm probe:cooldown-referee -- --replay 8916184747.dem.bz2
 * ```
 *
 * SPEC-0080 §§A and B, run against bars frozen at commit `0c89253` — BEFORE
 * any number below existed. **0 vendor calls, structurally**: no vendor client
 * is constructed in this file. It reads the `.dem` files still on disk through
 * the Go parser's `--dump-cooldowns` mode, the banked `match_replay_derived`
 * streams, and `data/mechanics-snapshot.json`. It writes NOTHING — there is no
 * `--write` mode here and none is wanted.
 *
 * **What it is for.** `m_fCooldown` and `m_flCooldownLength` ride 344 of the
 * 348 `CDOTA_Ability_*`/`CDOTA_Item_*` classes and their names read exactly
 * like the answer to «was it up?». This repo has twice read a field as the
 * thing its name suggested and been wrong. §A's fourth branch is what stops
 * this run being another one: three candidate semantics are enumerated with
 * the signature each predicts, so a NEGATIVE verdict names what the field IS
 * instead of merely reporting that it is not what was hoped. The founder ruled
 * on 2026-08-22 that such a verdict is «результат, який банкуємо» — a result to
 * bank, explicitly not a failure to route around.
 *
 * §B is the same debt one field lower: `01.1-01-PLAN.md` banked
 * `m_iHealth`/`m_iMaxHealth`/`m_flMana`/`m_flMaxMana` and said honestly that
 * they were read but not measured. This is where they get measured.
 *
 * **Memory-safe by construction**, following `episodesProbe.ts`: match ids
 * first, then ONE payload at a time, and the dump is consumed as a LINE STREAM
 * rather than buffered — 8916184747 alone emits 352,183 rows / 34 MB.
 * `probe:attribution` OOMed on the default heap by selecting every `raw` in one
 * query, and that is the precedent this file copies away from.
 */

// --- the frozen bars, transcribed from docs/specs/0080-availability-layer.md
// --- §§A and B. Nothing here was chosen after a number existed. --------------

/** A1: `bounded >= 0.95` over at least this many sampled identities. */
const A1_BAR = 0.95;
const A1_MIN_SAMPLES = 1000;
/** A1/A2b tolerance: `max(0.01 s, 0.001 x base)`. */
const a1Tolerance = (base: number): number => Math.max(0.01, 0.001 * base);

/** A2: `decay >= 0.90` over at least this many consecutive same-identity pairs. */
const A2_BAR = 0.9;
const A2_MIN_PAIRS = 5000;
/** A2 tolerance: `max(0.05 s, 0.05 x dt)`. */
const a2Tolerance = (dt: number): number => Math.max(0.05, 0.05 * dt);

/** A2b: `ceiling >= 0.99`, folded into A2's verdict. */
const A2B_BAR = 0.99;

/** A3/A3b: `>= 0.90` pooled, with at least 30 uses per anchor. */
const A3_BAR = 0.9;
const A3_MIN_USES_PER_ANCHOR = 30;
/** A3 tolerance: `max(0.5 s, dt)`. */
const a3StartTolerance = (dt: number): number => Math.max(0.5, dt);
/** A3b: reaches `<= 0.5 s` at `t + base +- 2 s`. */
const A3B_READY_SECONDS = 0.5;
const A3B_WINDOW_SECONDS = 2;

/** A4: the candidate whose signature holds on `>= 0.90` of post-use windows. */
const A4_BAR = 0.9;

/**
 * §A's four anchors. Each is pinned INDEPENDENTLY by the datafeed, which is why
 * there are four: one anchor agreeing is a coincidence and four is a semantic.
 */
const A_ANCHORS = [
  "item_black_king_bar",
  "item_blink",
  "item_tpscroll",
  "item_cyclone",
] as const;

/** B0a/B0b: `>= 0.999`, and §B stops here if either fires. */
const B0_BAR = 0.999;

/** B2: separation `>= 20 pp` of maxHealth, `n >= 500` per arm. */
const B2_BAR_PP = 20;
const B2_MIN_PER_ARM = 500;
/** The bar is read at 2 s; 1 s and 3 s are printed as the staleness curve. */
const B2_STALENESS_SECONDS = [1, 2, 3] as const;
const B2_BAR_STALENESS = 2;
/** The placebo excludes alive seconds within this of any of that hero's deaths. */
const B2_PLACEBO_EXCLUSION_SECONDS = 5;
/**
 * The placebo draw's seed, fixed here so the arm is reproducible by anyone who
 * re-runs the command. Printed in the output for the same reason.
 */
const B2_PLACEBO_SEED = 20260822;
const B2_BOOTSTRAP_RESAMPLES = 1000;

/** B3: reported at `>= 0.80` as a READING AID. There is no kill rule on it. */
const B3_READING_LEVEL = 0.8;
const B3_MATCH_WINDOW_SECONDS = 1;

/** B4: `>= 0.75` over at least 100 qualifying uses. */
const B4_BAR = 0.75;
const B4_MIN_USES = 100;
const B4_BRACKET_SECONDS = 2;
/** B4 tolerance: `max(10, 0.1 x manaCosts[0])` mana. */
const b4Tolerance = (cost: number): number => Math.max(10, 0.1 * cost);
/** §B's mana anchors, each pinned independently by the datafeed. */
const B_MANA_ANCHORS = [
  "item_cyclone",
  "item_force_staff",
  "item_glimmer_cape",
  "item_tpscroll",
  "item_black_king_bar",
] as const;

/**
 * How far apart a purchase and its item entity's first sighting may sit for the
 * purchase to VOTE on that entity's owner.
 *
 * Not a bar and it owes no fire rate: it is the width of an alignment window
 * between two clocks that are supposed to be the same clock, and the residual's
 * own distribution is printed so a reader can see whether the width mattered.
 */
const OWNER_VOTE_WINDOW_SECONDS = 5;

const TICKS_PER_SECOND = 30;

// --- the dump's own format ---------------------------------------------------

/** What `parse.DumpCooldowns` prints for a property the wire did not send. */
const ABSENT = "absent";

interface DumpRow {
  tick: number;
  cls: string;
  identity: number;
  cooldown: number | null;
  length: number | null;
  level: number | null;
  ownerId: number | null;
  manaCost: number | null;
}

const cell = (value: string | undefined): number | null =>
  value === undefined || value === ABSENT || value === ""
    ? null
    : Number(value);

function parseDumpRow(line: string): DumpRow | undefined {
  const c = line.split("\t");
  if (c.length < 10 || c[0] === "tick") return undefined;
  const tick = Number(c[0]);
  const identity = Number(c[2]);
  if (!Number.isFinite(tick) || !Number.isFinite(identity)) return undefined;
  return {
    tick,
    cls: c[1] ?? "",
    identity,
    cooldown: cell(c[3]),
    length: cell(c[4]),
    level: cell(c[5]),
    ownerId: cell(c[6]),
    manaCost: cell(c[9]),
  };
}

/** `# name <class> <index> <table> "<value>"` — Valve's own string table. */
const NAME_TABLE = "EntityNames";
const NAME_LINE = /^# name (\S+) (\d+) (\S+) "(.*)"$/;
/** `# clock gameStartTime <float> ticksPerSecond <int>` */
const CLOCK_LINE = /^# clock gameStartTime (\S+) ticksPerSecond (\d+)$/;

// --- plumbing ----------------------------------------------------------------

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const parserDir = join(repoRoot, "services/replay-parser");
const replayDir = join(repoRoot, "data/replays");

function loadSnapshot(): MechanicSnapshot {
  return JSON.parse(
    readFileSync(join(repoRoot, "data/mechanics-snapshot.json"), "utf8"),
  ) as MechanicSnapshot;
}

const pct = (n: number, of: number): string =>
  of === 0 ? `${n}/0 (n/a)` : `${n}/${of} (${((n / of) * 100).toFixed(1)}%)`;

const median = (values: number[]): number => {
  if (values.length === 0) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2
    : (sorted[middle] ?? 0);
};

const quantile = (values: number[], share: number): number => {
  if (values.length === 0) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(
    sorted.length - 1,
    Math.max(0, Math.floor(share * (sorted.length - 1))),
  );
  return sorted[index] ?? NaN;
};

/**
 * mulberry32 — a 32-bit PRNG small enough to read in one sitting, so the
 * placebo arm is reproducible from the printed seed alone rather than from
 * whatever `Math.random` happened to do.
 */
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Runs `--dump-cooldowns` on one replay and hands each line to `onLine`.
 *
 * Spawned through `go run` exactly the way `replayParse.ts` does, and for the
 * reason recorded there: Windows Application Control refuses a freshly linked
 * binary non-deterministically, so a built binary is never used. The output is
 * consumed as a LINE STREAM because one replay is 34 MB of rows.
 */
function streamDump(
  file: string,
  onLine: (line: string) => void,
): Promise<void> {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(
      "go",
      ["run", "./cmd/replay-parser", join(replayDir, file), "--dump-cooldowns"],
      { cwd: parserDir, stdio: ["ignore", "pipe", "pipe"] },
    );
    let stderr = "";
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk: string) => (stderr += chunk));
    const lines = createInterface({ input: child.stdout });
    lines.on("line", onLine);
    child.on("error", reject);
    child.on("close", (code) => {
      lines.close();
      if (code === 0) resolvePromise();
      else reject(new Error(`replay-parser exited ${code}: ${stderr.trim()}`));
    });
  });
}

// --- entry -------------------------------------------------------------------

const args = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    replay: { type: "string" },
    all: { type: "boolean" },
    /** SPEC-0080 §D, swing two. Reads banked rows only — no dump, no replay. */
    "level-investment": { type: "boolean" },
  },
});

loadEnvFiles();
const env = loadEnv(process.env);
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}
const db = createDb(env.DATABASE_URL);

interface BankedStreams {
  itemUses: DerivedItemUse[];
  itemPurchases: DerivedItemPurchase[];
  heroDeaths: DerivedHeroDeath[];
  resourceSamples: DerivedResourceSample[];
}

/**
 * The four small streams for one match, selected as their own jsonb keys so
 * `damage` and `modifiers` — ~28,000 and ~15,900 entries — never enter the
 * heap alongside them.
 */
async function loadStreams(
  matchId: number,
): Promise<BankedStreams | undefined> {
  // Column first, `raw`'s key as the legacy fallback (SPEC-0085, 01.3-07) —
  // a decomposed row's stream may live in its own column rather than in
  // `raw`, so each key is a `coalesce` of both shapes.
  const rawColumn = rawResidueColumn();
  const rows = await db.execute<{ raw: unknown }>(sql`
    select jsonb_build_object(
      'itemUses', coalesce(item_uses, ${rawColumn}->'itemUses'),
      'itemPurchases', coalesce(item_purchases, ${rawColumn}->'itemPurchases'),
      'heroDeaths', coalesce(hero_deaths, ${rawColumn}->'heroDeaths'),
      'resourceSamples', coalesce(resource_samples, ${rawColumn}->'resourceSamples')
    ) as raw
    from match_replay_derived where match_id = ${matchId}
  `);
  const raw = rows[0]?.raw;
  if (raw === undefined) return undefined;
  return {
    itemUses: readDerivedItemUses(raw, matchId) ?? [],
    itemPurchases: readDerivedItemPurchases(raw, matchId) ?? [],
    heroDeaths: readDerivedHeroDeaths(raw, matchId) ?? [],
    resourceSamples: readDerivedResourceSamples(raw, matchId) ?? [],
  };
}

/** The damage stream alone, loaded only when §B.3 asks for it. */
async function loadDamage(matchId: number): Promise<DerivedDamageEvent[]> {
  // Column first, `raw`'s key as the legacy fallback (SPEC-0085, 01.3-07).
  const rawColumn = rawResidueColumn();
  const rows = await db.execute<{ raw: unknown }>(sql`
    select jsonb_build_object('damage', coalesce(damage, ${rawColumn}->'damage')) as raw
    from match_replay_derived where match_id = ${matchId}
  `);
  const raw = rows[0]?.raw;
  if (raw === undefined) return [];
  return readDerivedDamage(raw, matchId) ?? [];
}

// --- §A accumulators, pooled across matches ----------------------------------

/** Gate 0. */
const classKey = new Map<string, string>();
const classKeyConflicts = new Set<string>();
const classesSeen = new Set<string>();
const classesResolved = new Set<string>();
const classesUnresolvedInFeed = new Set<string>();
/** How often a resolved key also appears in the same match's own log keys. */
let joinLogHits = 0;
let joinLogMisses = 0;
const joinLogMissed = new Set<string>();

/** A1: one sample per (identity, level), the MAX length seen at that pair. */
let a1Samples = 0;
let a1Bounded = 0;
let a1Exact = 0;
let a1ZeroLength = 0;
let a1NonZero = 0;
let a1NonZeroBounded = 0;
/** Which classes exceed their own base, so the miss is diagnosable not just counted. */
const a1Exceeding = new Map<string, number>();

/** A2 / A2b. */
let a2Pairs = 0;
let a2Decayed = 0;
let a2SkippedZero = 0;
let a2SkippedUpward = 0;
const a2Dt: number[] = [];
let a2bSamples = 0;
let a2bWithinCeiling = 0;
/** Of the ceiling's misses, how many sat against a length the wire read as 0. */
let a2bMissWithZeroLength = 0;

/** A4's global shape statistics. */
const slopeBuckets = new Map<string, number>();
let slopePairs = 0;
let maxCooldownSeen = 0;
let maxTickSeconds = 0;
let clockN = 0;
let clockSumX = 0;
let clockSumY = 0;
let clockSumXX = 0;
let clockSumYY = 0;
let clockSumXY = 0;

/** A3 / A3b / A4, per anchor. */
interface AnchorTally {
  uses: number;
  startHits: number;
  endEligible: number;
  endHits: number;
  windows: number;
  fitsRemaining: number;
  fitsReadyTick: number;
  fitsElapsed: number;
  fitsNone: number;
  postUseValues: number[];
  windowSlopes: number[];
}
const anchorTally = new Map<string, AnchorTally>();
const emptyTally = (): AnchorTally => ({
  uses: 0,
  startHits: 0,
  endEligible: 0,
  endHits: 0,
  windows: 0,
  fitsRemaining: 0,
  fitsReadyTick: 0,
  fitsElapsed: 0,
  fitsNone: 0,
  postUseValues: [],
  windowSlopes: [],
});

/** The owner join's own health, reported as a measurement. */
let ownerVotes = 0;
let ownerVotesForWinner = 0;
let ownerPlayersMapped = 0;
let ownerPlayersAmbiguous = 0;
const purchaseResiduals: number[] = [];

/** The heuristic cross-check (deathStateProbe's purchase-and-use BKB rule). */
let bkbDeaths = 0;
let bkbAgree = 0;
let bkbHeuristicOnly = 0;
let bkbEntityOnly = 0;

// --- §B accumulators ---------------------------------------------------------

let b0Rows = 0;
let b0HealthOk = 0;
let b0ManaOk = 0;
let b0HealthZero = 0;
let b0ManaZero = 0;

const b2Treatment = new Map<number, number[]>();
const b2Placebo = new Map<number, number[]>();
for (const seconds of B2_STALENESS_SECONDS) {
  b2Treatment.set(seconds, []);
  b2Placebo.set(seconds, []);
}

let b3Entries = 0;
let b3Agree = 0;

interface ManaTally {
  uses: number;
  dropped: number;
  /** The observed drops, so a miss can say by HOW MUCH rather than only that. */
  drops: number[];
}
const b4Tally = new Map<string, ManaTally>();
let b4Pooled = 0;
let b4PooledDropped = 0;

// --- the run -----------------------------------------------------------------

const snapshot = loadSnapshot();
const feedItems = new Map<string, MechanicFacts>();
const feedAbilities = new Map<string, MechanicFacts>();
for (const item of Object.values(snapshot.items))
  feedItems.set(item.name, item);
for (const ability of Object.values(snapshot.abilities))
  feedAbilities.set(ability.name, ability);

const feedFor = (key: string): MechanicFacts | undefined =>
  feedItems.get(key) ?? feedAbilities.get(key);

/** `cooldowns` is per level; an absent level or entry drops the row. */
function baseCooldown(key: string, level: number | null): number | undefined {
  const facts = feedFor(key);
  const cooldowns = facts?.cooldowns;
  if (cooldowns === undefined || cooldowns.length === 0) return undefined;
  const index =
    level === null || level < 1 ? 0 : Math.min(level - 1, cooldowns.length - 1);
  return cooldowns[index];
}

/**
 * Pass 0 — read ONE replay's trailer to learn the class→key correspondence
 * before any row is buffered.
 *
 * The map is a property of the game BUILD rather than of a match, so it is
 * learned once and then re-verified against every later replay's own trailer;
 * a disagreement is printed rather than merged.
 */
async function learnNames(file: string): Promise<void> {
  await streamDump(file, (line) => {
    const match = NAME_LINE.exec(line);
    if (match === null || match[3] !== NAME_TABLE) return;
    const [, cls, , , value] = match;
    if (cls === undefined || value === undefined) return;
    const known = classKey.get(cls);
    if (known !== undefined && known !== value) classKeyConflicts.add(cls);
    else classKey.set(cls, value);
  });
}

interface MatchDumpResult {
  gameStartTime: number;
  /**
   * The classes THIS match showed. Kept per match and never pooled, because
   * Gate 0 checks a resolved key against the combat log of the SAME match —
   * checking a pooled class set against one match log counts every OTHER
   * match hero ability as a miss.
   */
  matchClasses: Set<string>;
  firstSight: Map<
    number,
    { cls: string; ownerId: number | null; tick: number }
  >;
  tracked: Map<number, DumpRow[]>;
}

/** One full pass over one replay's dump, accumulating §A. */
async function scanDump(
  file: string,
  trackedClasses: Set<string>,
): Promise<MatchDumpResult> {
  const lastRow = new Map<number, DumpRow>();
  const a1Best = new Map<
    string,
    { cls: string; length: number; level: number | null }
  >();
  const firstSight = new Map<
    number,
    { cls: string; ownerId: number | null; tick: number }
  >();
  const tracked = new Map<number, DumpRow[]>();
  const matchClasses = new Set<string>();
  let gameStartTime = 0;

  await streamDump(file, (line) => {
    if (line.startsWith("#")) {
      const clock = CLOCK_LINE.exec(line);
      if (clock !== null) gameStartTime = Number(clock[1]);
      const name = NAME_LINE.exec(line);
      if (name !== null && name[3] === NAME_TABLE) {
        const [, cls, , , value] = name;
        if (cls !== undefined && value !== undefined) {
          const known = classKey.get(cls);
          if (known === undefined) classKey.set(cls, value);
          else if (known !== value) classKeyConflicts.add(cls);
        }
      }
      return;
    }
    const row = parseDumpRow(line);
    if (row === undefined) return;
    classesSeen.add(row.cls);
    matchClasses.add(row.cls);

    if (!firstSight.has(row.identity)) {
      firstSight.set(row.identity, {
        cls: row.cls,
        ownerId: row.ownerId,
        tick: row.tick,
      });
    }
    if (trackedClasses.has(row.cls)) {
      const series = tracked.get(row.identity);
      if (series === undefined) tracked.set(row.identity, [row]);
      else series.push(row);
    }

    // A1 — one sample per (identity, level), keeping the MAXIMUM length seen.
    // Max rather than first or last because the bar is an UPPER bound: taking
    // the largest reading is the reading hardest to pass with, so the figure
    // cannot be bought by picking a friendly sample.
    if (row.length !== null) {
      const key = `${row.identity}|${row.level ?? "?"}`;
      const best = a1Best.get(key);
      if (best === undefined || row.length > best.length) {
        a1Best.set(key, { cls: row.cls, length: row.length, level: row.level });
      }
    }

    // A2b — the ceiling, over every row carrying both readings.
    if (row.cooldown !== null && row.length !== null) {
      a2bSamples += 1;
      if (row.cooldown <= row.length + a1Tolerance(row.length))
        a2bWithinCeiling += 1;
      else if (row.length === 0) a2bMissWithZeroLength += 1;
    }

    // A2 — consecutive same-identity pairs, plus A4's global slope shape.
    const previous = lastRow.get(row.identity);
    lastRow.set(row.identity, row);
    if (row.cooldown !== null) {
      if (row.cooldown > maxCooldownSeen) maxCooldownSeen = row.cooldown;
      const seconds = row.tick / TICKS_PER_SECOND;
      if (seconds > maxTickSeconds) maxTickSeconds = seconds;
      clockN += 1;
      clockSumX += seconds;
      clockSumY += row.cooldown;
      clockSumXX += seconds * seconds;
      clockSumYY += row.cooldown * row.cooldown;
      clockSumXY += seconds * row.cooldown;
    }
    if (
      previous === undefined ||
      previous.cooldown === null ||
      row.cooldown === null
    )
      return;
    const dt = (row.tick - previous.tick) / TICKS_PER_SECOND;
    if (dt <= 0) return;

    const slope = (row.cooldown - previous.cooldown) / dt;
    slopePairs += 1;
    const bucket =
      slope <= -1.25
        ? "below -1.25"
        : slope < -0.75
          ? "-1.25..-0.75 (counting DOWN at 1/s)"
          : slope < -0.25
            ? "-0.75..-0.25"
            : slope <= 0.25
              ? "-0.25..+0.25 (HOLDING)"
              : slope < 0.75
                ? "+0.25..+0.75"
                : slope <= 1.25
                  ? "+0.75..+1.25 (counting UP at 1/s)"
                  : "above +1.25";
    slopeBuckets.set(bucket, (slopeBuckets.get(bucket) ?? 0) + 1);

    if (previous.cooldown === 0 || row.cooldown === 0) {
      a2SkippedZero += 1;
      return;
    }
    if (row.cooldown > previous.cooldown) {
      a2SkippedUpward += 1;
      return;
    }
    a2Pairs += 1;
    if (a2Dt.length < 200000) a2Dt.push(dt);
    const drop = previous.cooldown - row.cooldown;
    if (Math.abs(drop - dt) <= a2Tolerance(dt)) a2Decayed += 1;
  });

  for (const best of a1Best.values()) {
    const key = classKey.get(best.cls);
    if (key === undefined) continue;
    const base = baseCooldown(key, best.level);
    if (base === undefined) continue;
    a1Samples += 1;
    const tol = a1Tolerance(base);
    const bounded = best.length <= base + tol;
    if (bounded) a1Bounded += 1;
    else {
      const label = `${best.cls}@L${best.level ?? "?"} (${best.length.toFixed(1)} vs ${base})`;
      a1Exceeding.set(label, (a1Exceeding.get(label) ?? 0) + 1);
    }
    if (Math.abs(best.length - base) <= tol) a1Exact += 1;
    if (best.length === 0) a1ZeroLength += 1;
    else {
      a1NonZero += 1;
      if (bounded) a1NonZeroBounded += 1;
    }
  }

  return { gameStartTime, matchClasses, firstSight, tracked };
}

/**
 * The owner join, MEASURED rather than assumed: a purchase of key `K` by hero
 * `H` within `OWNER_VOTE_WINDOW_SECONDS` of an entity of `K` first appearing
 * under player `P` is one vote for `P -> H`. The winner's share of its own
 * votes is printed, and a player whose winner does not carry a majority is
 * reported AMBIGUOUS and dropped rather than guessed at.
 */
function resolveOwners(
  result: MatchDumpResult,
  purchases: DerivedItemPurchase[],
): Map<number, number> {
  const byKey = new Map<string, DerivedItemPurchase[]>();
  for (const purchase of purchases) {
    const list = byKey.get(purchase.item);
    if (list === undefined) byKey.set(purchase.item, [purchase]);
    else list.push(purchase);
  }
  const votes = new Map<number, Map<number, number>>();
  for (const sight of result.firstSight.values()) {
    if (sight.ownerId === null) continue;
    const key = classKey.get(sight.cls);
    if (key === undefined) continue;
    const seconds = sight.tick / TICKS_PER_SECOND - result.gameStartTime;
    for (const purchase of byKey.get(key) ?? []) {
      const residual = Math.abs(purchase.timeSeconds - seconds);
      if (residual > OWNER_VOTE_WINDOW_SECONDS) continue;
      purchaseResiduals.push(residual);
      const perPlayer = votes.get(sight.ownerId) ?? new Map<number, number>();
      perPlayer.set(
        purchase.buyerHeroId,
        (perPlayer.get(purchase.buyerHeroId) ?? 0) + 1,
      );
      votes.set(sight.ownerId, perPlayer);
    }
  }
  const owners = new Map<number, number>();
  for (const [player, perPlayer] of votes) {
    let winner = 0;
    let best = 0;
    let total = 0;
    for (const [hero, count] of perPlayer) {
      total += count;
      if (count > best) {
        best = count;
        winner = hero;
      }
    }
    ownerVotes += total;
    ownerVotesForWinner += best;
    if (best * 2 > total) {
      owners.set(player, winner);
      ownerPlayersMapped += 1;
    } else {
      ownerPlayersAmbiguous += 1;
    }
  }
  return owners;
}

/** §A's A3, A3b and A4, on the anchors, using the measured owner join. */
function scoreAnchors(
  result: MatchDumpResult,
  owners: Map<number, number>,
  uses: DerivedItemUse[],
): void {
  const seriesByKeyAndHero = new Map<
    string,
    { hero: number; rows: DumpRow[] }[]
  >();
  for (const [, rows] of result.tracked) {
    const first = rows[0];
    if (first === undefined) continue;
    const key = classKey.get(first.cls);
    if (key === undefined || first.ownerId === null) continue;
    const hero = owners.get(first.ownerId);
    if (hero === undefined) continue;
    const list = seriesByKeyAndHero.get(key) ?? [];
    list.push({ hero, rows });
    seriesByKeyAndHero.set(key, list);
  }

  for (const key of A_ANCHORS) {
    const base = baseCooldown(key, 1);
    if (base === undefined) continue;
    const tally = anchorTally.get(key) ?? emptyTally();
    anchorTally.set(key, tally);
    const candidates = seriesByKeyAndHero.get(key) ?? [];
    for (const use of uses) {
      if (use.item !== key) continue;
      const owned = candidates.filter(
        (candidate) => candidate.hero === use.userHeroId,
      );
      if (owned.length === 0) continue;
      // The entity whose series brackets the use. When a hero holds two of the
      // same item the first that covers the instant is taken, and the count of
      // ambiguous cases rides in the denominator either way.
      let rows: DumpRow[] | undefined;
      for (const candidate of owned) {
        const first = candidate.rows[0];
        const last = candidate.rows[candidate.rows.length - 1];
        if (first === undefined || last === undefined) continue;
        const from = first.tick / TICKS_PER_SECOND - result.gameStartTime;
        const to = last.tick / TICKS_PER_SECOND - result.gameStartTime;
        if (use.timeSeconds >= from - 1 && use.timeSeconds <= to + 1) {
          rows = candidate.rows;
          break;
        }
      }
      if (rows === undefined) continue;

      const at = (row: DumpRow): number =>
        row.tick / TICKS_PER_SECOND - result.gameStartTime;
      const afterIndex = rows.findIndex((row) => at(row) >= use.timeSeconds);
      if (afterIndex < 0) continue;
      const after = rows[afterIndex];
      const before = rows[afterIndex - 1];
      if (after === undefined || after.cooldown === null) continue;
      const dt =
        before === undefined ? 1 / TICKS_PER_SECOND : at(after) - at(before);
      const tol = a3StartTolerance(Math.max(dt, 1 / TICKS_PER_SECOND));

      tally.uses += 1;
      tally.postUseValues.push(after.cooldown);
      if (after.cooldown >= base - tol && after.cooldown <= base + tol)
        tally.startHits += 1;

      // A3b — did the same identity reach ready at t + base +- 2 s?
      const readyAt = use.timeSeconds + base;
      const tail = rows.filter(
        (row) =>
          at(row) >= readyAt - A3B_WINDOW_SECONDS &&
          at(row) <= readyAt + A3B_WINDOW_SECONDS,
      );
      const lastRow = rows[rows.length - 1];
      if (
        lastRow !== undefined &&
        at(lastRow) >= readyAt + A3B_WINDOW_SECONDS
      ) {
        tally.endEligible += 1;
        if (
          tail.some(
            (row) => row.cooldown !== null && row.cooldown <= A3B_READY_SECONDS,
          )
        )
          tally.endHits += 1;
      }

      // A4 — which of the three shapes does this post-use window fit?
      const windowEnd = use.timeSeconds + Math.min(base, 10);
      const window = rows.filter(
        (row) =>
          at(row) >= use.timeSeconds &&
          at(row) <= windowEnd &&
          row.cooldown !== null,
      );
      if (window.length < 3) continue;
      const firstWindow = window[0];
      const lastWindow = window[window.length - 1];
      if (
        firstWindow === undefined ||
        lastWindow === undefined ||
        firstWindow.cooldown === null ||
        lastWindow.cooldown === null
      )
        continue;
      const span = at(lastWindow) - at(firstWindow);
      if (span <= 0) continue;
      const slope = (lastWindow.cooldown - firstWindow.cooldown) / span;
      tally.windows += 1;
      tally.windowSlopes.push(slope);
      const v0 = firstWindow.cooldown;
      const gameTimeAtUse = at(firstWindow) + result.gameStartTime;
      const fitsRemaining =
        Math.abs(v0 - base) <= tol && slope <= -0.75 && slope >= -1.25;
      const fitsReady =
        Math.abs(v0 - (gameTimeAtUse + base)) <= Math.max(tol, 2) &&
        Math.abs(slope) <= 0.25;
      const fitsElapsed = Math.abs(v0) <= tol && slope >= 0.75 && slope <= 1.25;
      if (fitsRemaining) tally.fitsRemaining += 1;
      else if (fitsReady) tally.fitsReadyTick += 1;
      else if (fitsElapsed) tally.fitsElapsed += 1;
      else tally.fitsNone += 1;
    }
  }
}

/**
 * The SECOND control, and it is second on purpose: `deathStateProbe.ts`'s
 * purchase-and-use rule shares the datafeed's 95 s with A3's `base`, so it is
 * never the deciding reading. A disagreement is a finding to quantify, not to
 * reconcile by adjusting either side.
 */
function crossCheckHeuristic(
  result: MatchDumpResult,
  owners: Map<number, number>,
  streams: BankedStreams,
  bkbCooldownSeconds: number,
): void {
  const key = "item_black_king_bar";
  const seriesByHero = new Map<number, DumpRow[]>();
  for (const [, rows] of result.tracked) {
    const first = rows[0];
    if (first === undefined || classKey.get(first.cls) !== key) continue;
    if (first.ownerId === null) continue;
    const hero = owners.get(first.ownerId);
    if (hero === undefined) continue;
    seriesByHero.set(hero, [...(seriesByHero.get(hero) ?? []), ...rows]);
  }
  // Re-sorted rather than concatenated: a hero who owned two of the item leaves
  // two series interleaved in time, and «the latest row at or before the death»
  // is wrong on an unsorted merge.
  for (const rows of seriesByHero.values())
    rows.sort((a, b) => a.tick - b.tick);
  for (const death of streams.heroDeaths) {
    const rows = seriesByHero.get(death.victimHeroId);
    if (rows === undefined) continue;
    const owned = streams.itemPurchases.some(
      (purchase) =>
        purchase.buyerHeroId === death.victimHeroId &&
        purchase.item === key &&
        purchase.timeSeconds < death.timeSeconds,
    );
    if (!owned) continue;
    const heuristicOnCooldown = streams.itemUses.some(
      (use) =>
        use.userHeroId === death.victimHeroId &&
        use.item === key &&
        use.timeSeconds < death.timeSeconds &&
        use.timeSeconds >= death.timeSeconds - bkbCooldownSeconds,
    );
    let latest: DumpRow | undefined;
    for (const row of rows) {
      const seconds = row.tick / TICKS_PER_SECOND - result.gameStartTime;
      if (seconds <= death.timeSeconds) latest = row;
    }
    if (latest === undefined || latest.cooldown === null) continue;
    const entityOnCooldown = latest.cooldown > 0;
    bkbDeaths += 1;
    if (heuristicOnCooldown === entityOnCooldown) bkbAgree += 1;
    else if (heuristicOnCooldown) bkbHeuristicOnly += 1;
    else bkbEntityOnly += 1;
  }
}

// --- §B ----------------------------------------------------------------------

function scoreResources(streams: BankedStreams, random: () => number): void {
  const byHero = new Map<number, DerivedResourceSample[]>();
  for (const sample of streams.resourceSamples) {
    b0Rows += 1;
    if (sample.health >= 0 && sample.health <= sample.maxHealth)
      b0HealthOk += 1;
    if (sample.mana >= 0 && sample.mana <= sample.maxMana) b0ManaOk += 1;
    if (sample.health === 0) b0HealthZero += 1;
    if (sample.mana === 0) b0ManaZero += 1;
    const list = byHero.get(sample.heroId);
    if (list === undefined) byHero.set(sample.heroId, [sample]);
    else list.push(sample);
  }
  for (const list of byHero.values())
    list.sort((a, b) => a.timeSeconds - b.timeSeconds);

  const deathsByHero = new Map<number, number[]>();
  for (const death of streams.heroDeaths) {
    const list = deathsByHero.get(death.victimHeroId) ?? [];
    list.push(death.timeSeconds);
    deathsByHero.set(death.victimHeroId, list);
  }

  for (const death of streams.heroDeaths) {
    const samples = byHero.get(death.victimHeroId);
    if (samples === undefined || samples.length === 0) continue;
    const deaths = deathsByHero.get(death.victimHeroId) ?? [];
    let last: DerivedResourceSample | undefined;
    for (const sample of samples) {
      if (sample.timeSeconds < death.timeSeconds) last = sample;
      else break;
    }
    if (last === undefined || last.maxHealth <= 0) continue;
    const age = death.timeSeconds - last.timeSeconds;
    const fraction = (last.health / last.maxHealth) * 100;
    for (const staleness of B2_STALENESS_SECONDS) {
      if (age > staleness) continue;
      b2Treatment.get(staleness)?.push(fraction);
      // One placebo draw PER treatment episode, from the same hero and the
      // same match, excluding the neighbourhood of any of that hero's deaths.
      const alive = samples.filter(
        (sample) =>
          sample.maxHealth > 0 &&
          !deaths.some(
            (at) =>
              Math.abs(sample.timeSeconds - at) <= B2_PLACEBO_EXCLUSION_SECONDS,
          ),
      );
      if (alive.length === 0) continue;
      const drawn = alive[Math.floor(random() * alive.length)];
      if (drawn === undefined) continue;
      b2Placebo.get(staleness)?.push((drawn.health / drawn.maxHealth) * 100);
    }
  }

  // B4 — the mana referee, against the datafeed's own per-level cost.
  for (const use of streams.itemUses) {
    const facts = feedItems.get(use.item);
    const cost = facts?.manaCosts?.[0];
    if (cost === undefined || cost <= 0) continue;
    const samples = byHero.get(use.userHeroId);
    if (samples === undefined) continue;
    let before: DerivedResourceSample | undefined;
    let after: DerivedResourceSample | undefined;
    for (const sample of samples) {
      if (sample.timeSeconds < use.timeSeconds) before = sample;
      else {
        after = sample;
        break;
      }
    }
    if (before === undefined || after === undefined) continue;
    if (after.timeSeconds - before.timeSeconds > B4_BRACKET_SECONDS) continue;
    const drop = before.mana - after.mana;
    const dropped = drop >= cost - b4Tolerance(cost);
    b4Pooled += 1;
    if (dropped) b4PooledDropped += 1;
    if ((B_MANA_ANCHORS as readonly string[]).includes(use.item)) {
      const tally = b4Tally.get(use.item) ?? { uses: 0, dropped: 0, drops: [] };
      tally.uses += 1;
      tally.drops.push(drop);
      if (dropped) tally.dropped += 1;
      b4Tally.set(use.item, tally);
    }
  }
}

/** B3 — the third reading, and deliberately NOT a bar. */
function scoreCrossStream(
  streams: BankedStreams,
  damage: DerivedDamageEvent[],
): void {
  const byHero = new Map<number, DerivedResourceSample[]>();
  for (const sample of streams.resourceSamples) {
    const list = byHero.get(sample.heroId);
    if (list === undefined) byHero.set(sample.heroId, [sample]);
    else list.push(sample);
  }
  for (const list of byHero.values())
    list.sort((a, b) => a.timeSeconds - b.timeSeconds);

  for (const event of damage) {
    if (event.targetHeroId === undefined) continue;
    const samples = byHero.get(event.targetHeroId);
    if (samples === undefined) continue;
    let nearest: DerivedResourceSample | undefined;
    let bestGap = Infinity;
    for (const sample of samples) {
      const gap = Math.abs(sample.timeSeconds - event.timeSeconds);
      if (gap < bestGap) {
        bestGap = gap;
        nearest = sample;
      }
      if (sample.timeSeconds > event.timeSeconds + B3_MATCH_WINDOW_SECONDS)
        break;
    }
    if (nearest === undefined || bestGap > B3_MATCH_WINDOW_SECONDS) continue;
    b3Entries += 1;
    const tolerance = Math.max(50, 0.05 * nearest.maxHealth);
    if (Math.abs(nearest.health - event.health) <= tolerance) b3Agree += 1;
  }
}

// --- report ------------------------------------------------------------------

function reportA(): void {
  console.log("\n=== §A — what `m_fCooldown` and `m_flCooldownLength` are");
  console.log(
    `\nbars frozen in docs/specs/0080-availability-layer.md at commit 0c89253,\n` +
      `before any number below existed.\n`,
  );

  console.log("--- Gate 0: the class-to-key join, MEASURED not assumed");
  console.log(
    `classes seen in the dump: ${classesSeen.size}; resolved through Valve's own ` +
      `\`${NAME_TABLE}\` string table: ${pct(classesResolved.size, classesSeen.size)}`,
  );
  console.log(
    `resolved keys the datafeed does NOT carry: ${classesUnresolvedInFeed.size}` +
      (classesUnresolvedInFeed.size === 0
        ? ""
        : ` — ${[...classesUnresolvedInFeed].slice(0, 8).join(", ")}${
            classesUnresolvedInFeed.size > 8 ? ", …" : ""
          }`),
  );
  console.log(
    `class→key conflicts (one class, two keys): ${classKeyConflicts.size}` +
      (classKeyConflicts.size === 0
        ? ""
        : ` — ${[...classKeyConflicts].join(", ")}`),
  );
  console.log(
    `the join checked against the combat log's OWN keys — a resolved key that ` +
      `also appears in the same match's purchase/use stream: ` +
      `${pct(joinLogHits, joinLogHits + joinLogMisses)}`,
  );
  if (joinLogMissed.size > 0) {
    console.log(
      `  keys the log never names (entities created by recipes, drops or the ` +
        `courier, never bought under that key): ${[...joinLogMissed]
          .slice(0, 10)
          .join(", ")}${joinLogMissed.size > 10 ? ", …" : ""}`,
    );
  }
  const anchorsResolved = A_ANCHORS.filter((key) =>
    [...classKey.values()].includes(key),
  );
  console.log(
    `anchors resolved: ${anchorsResolved.length}/4 — ${anchorsResolved.join(", ")}`,
  );
  console.log(
    anchorsResolved.length < 3
      ? "KILL RULE A0 FIRES: fewer than three anchors resolve; §A cannot run."
      : "kill rule A0 does not fire.",
  );

  console.log("\n--- A1: is `m_flCooldownLength` the current-level duration?");
  console.log(
    `one sample per (identity, m_iLevel) pair, taking the MAXIMUM length seen at ` +
      `that pair. Max is the reading HARDEST to pass an upper bound with, so the ` +
      `figure cannot be bought by picking a friendly sample — and it is also what ` +
      `surfaces a cooldown STARTED at a lower level and still running after a ` +
      `level-up, which reads above the current level's base for a reason that is ` +
      `about the join to a static datafeed rather than about the field.`,
  );
  console.log(`bounded (length <= base + tol): ${pct(a1Bounded, a1Samples)}`);
  console.log(
    `exact (|length - base| <= tol), reported WITHOUT a bar: ${pct(a1Exact, a1Samples)}`,
  );
  console.log(
    `  composition, disclosed rather than excluded: ${pct(a1ZeroLength, a1Samples)} ` +
      `of the samples read exactly 0 and clear the bound trivially; over the ` +
      `non-zero remainder alone the bound holds on ${pct(a1NonZeroBounded, a1NonZero)}`,
  );
  const exceeding = [...a1Exceeding].sort((a, b) => b[1] - a[1]).slice(0, 8);
  if (exceeding.length > 0) {
    console.log(`  what exceeds its own base, most often first:`);
    for (const [label, count] of exceeding)
      console.log(`    ${count.toString().padStart(5)}x ${label}`);
  }
  console.log(
    `bar: bounded >= ${A1_BAR} over >= ${A1_MIN_SAMPLES} sampled (identity, level) pairs — ` +
      verdict(a1Bounded / a1Samples >= A1_BAR && a1Samples >= A1_MIN_SAMPLES),
  );

  console.log("\n--- A2: does `m_fCooldown` count down in real time?");
  console.log(`decay: ${pct(a2Decayed, a2Pairs)}`);
  console.log(
    `  pairs skipped: ${a2SkippedZero} carried a 0 reading, ${a2SkippedUpward} ` +
      `jumped UPWARD (a re-cast under the seconds-remaining reading, the NORMAL ` +
      `step under the elapsed-since-use reading — the split is itself evidence)`,
  );
  console.log(
    `  dt over the counted pairs (first ${a2Dt.length} recorded): p10 ${quantile(a2Dt, 0.1).toFixed(3)}s ` +
      `p50 ${median(a2Dt).toFixed(3)}s p90 ${quantile(a2Dt, 0.9).toFixed(3)}s ` +
      `(n=${a2Dt.length})`,
  );
  console.log(
    `bar: decay >= ${A2_BAR} over >= ${A2_MIN_PAIRS} pairs — ` +
      verdict(a2Decayed / a2Pairs >= A2_BAR && a2Pairs >= A2_MIN_PAIRS),
  );
  console.log(
    `ceiling (A2b, cooldown <= length + tol): ${pct(a2bWithinCeiling, a2bSamples)}`,
  );
  console.log(
    `  of the ${a2bSamples - a2bWithinCeiling} misses, ` +
      `${pct(a2bMissWithZeroLength, a2bSamples - a2bWithinCeiling)} sat against a ` +
      `length the wire read as 0 — a running cooldown whose DURATION the wire had ` +
      `not (or no longer) published, which is a statement about m_flCooldownLength ` +
      `and not about the countdown`,
  );
  console.log(
    `threshold: ceiling >= ${A2B_BAR} — ` +
      verdict(a2bWithinCeiling / a2bSamples >= A2B_BAR),
  );
  console.log(
    `  what the FROZEN table says about this row, quoted rather than recalled: ` +
      `its kill-rule cell reads "Folded into A2: a countdown that exceeds its own ` +
      `duration is not a countdown." A2b carries a THRESHOLD but no "fires" ` +
      `clause of its own; the only §A rows stating a fires clause are A1, A2, A3 ` +
      `and A4. The parent kill rule is decay >= ${A2_BAR}, and decay came in at ` +
      `${((a2Decayed / a2Pairs) * 100).toFixed(1)}%. BOTH readings are printed on ` +
      `purpose: the threshold was MISSED, and the parent it folds into did not ` +
      `fire. Neither sentence may be quoted without the other.`,
  );

  console.log(
    "\n--- A3 / A3b: does it take the datafeed's cooldown on activation?",
  );
  let pooledUses = 0;
  let pooledStart = 0;
  let pooledEndEligible = 0;
  let pooledEnd = 0;
  for (const key of A_ANCHORS) {
    const tally = anchorTally.get(key);
    if (tally === undefined || tally.uses === 0) {
      console.log(
        `  ${key}: 0 uses reached the entity series — excluded from pooled`,
      );
      continue;
    }
    const enough = tally.uses >= A3_MIN_USES_PER_ANCHOR;
    console.log(
      `  ${key}: startRate ${pct(tally.startHits, tally.uses)}, ` +
        `endRate ${pct(tally.endHits, tally.endEligible)}, ` +
        `post-use value p50 ${median(tally.postUseValues).toFixed(3)} ` +
        `(datafeed base ${baseCooldown(key, 1) ?? "n/a"})` +
        (enough
          ? ""
          : `  [under ${A3_MIN_USES_PER_ANCHOR} uses — EXCLUDED from pooled]`),
    );
    if (!enough) continue;
    pooledUses += tally.uses;
    pooledStart += tally.startHits;
    pooledEndEligible += tally.endEligible;
    pooledEnd += tally.endHits;
  }
  console.log(`  pooled startRate: ${pct(pooledStart, pooledUses)}`);
  console.log(`  pooled endRate:   ${pct(pooledEnd, pooledEndEligible)}`);
  console.log(
    `bar: startRate >= ${A3_BAR} pooled — ` +
      verdict(pooledStart / pooledUses >= A3_BAR),
  );
  console.log(
    `threshold: endRate >= ${A3_BAR} pooled — ` +
      verdict(pooledEnd / pooledEndEligible >= A3_BAR),
  );
  console.log(
    `  the same two-reading treatment A2b gets, for the same reason: the A3b ` +
      `kill-rule cell reads "Folded into A3." It carries a threshold and no fires ` +
      `clause; the parent kill rule is startRate >= ${A3_BAR} pooled, which came ` +
      `in at ${((pooledStart / pooledUses) * 100).toFixed(1)}%.`,
  );

  console.log(
    "\n--- A4: if it is NOT seconds-remaining, say what it IS (the fourth branch)",
  );
  console.log(
    `global shape over ${slopePairs} consecutive same-identity pairs — the sign ` +
      `of the slope is the discriminating statistic:`,
  );
  for (const [bucket, count] of [...slopeBuckets].sort((a, b) => b[1] - a[1])) {
    console.log(`  ${bucket.padEnd(38)} ${pct(count, slopePairs)}`);
  }
  const r =
    (clockN * clockSumXY - clockSumX * clockSumY) /
    Math.sqrt(
      Math.max(1e-9, clockN * clockSumXX - clockSumX * clockSumX) *
        Math.max(1e-9, clockN * clockSumYY - clockSumY * clockSumY),
    );
  console.log(
    `correlation of m_fCooldown with the clock: r = ${r.toFixed(4)} over ${clockN} ` +
      `readings; max m_fCooldown seen ${maxCooldownSeen.toFixed(3)} s against a ` +
      `clock reaching ${maxTickSeconds.toFixed(0)} s`,
  );
  console.log(
    `  an ABSOLUTE ready-tick would have to reach the clock's own magnitude and ` +
      `correlate strongly with it; a RELATIVE reading cannot.`,
  );
  let windows = 0;
  let remaining = 0;
  let ready = 0;
  let elapsed = 0;
  let none = 0;
  for (const key of A_ANCHORS) {
    const tally = anchorTally.get(key);
    if (tally === undefined || tally.windows === 0) continue;
    console.log(
      `  ${key}: ${tally.windows} post-use windows — remaining ` +
        `${pct(tally.fitsRemaining, tally.windows)}, ready-tick ` +
        `${pct(tally.fitsReadyTick, tally.windows)}, elapsed ` +
        `${pct(tally.fitsElapsed, tally.windows)}, none ` +
        `${pct(tally.fitsNone, tally.windows)}; window slope p50 ` +
        `${median(tally.windowSlopes).toFixed(3)}/s`,
    );
    windows += tally.windows;
    remaining += tally.fitsRemaining;
    ready += tally.fitsReadyTick;
    elapsed += tally.fitsElapsed;
    none += tally.fitsNone;
  }
  console.log(`  pooled: seconds-remaining ${pct(remaining, windows)}`);
  console.log(`  pooled: absolute ready-tick ${pct(ready, windows)}`);
  console.log(`  pooled: elapsed-since-last-use ${pct(elapsed, windows)}`);
  console.log(`  pooled: none of the three ${pct(none, windows)}`);
  const named =
    remaining / windows >= A4_BAR
      ? "seconds remaining"
      : ready / windows >= A4_BAR
        ? "absolute ready-time"
        : elapsed / windows >= A4_BAR
          ? "elapsed since last use"
          : "NONE OF THE THREE";
  console.log(
    `kill rule A4: the semantic the data fits at >= ${A4_BAR} is — ${named}`,
  );

  console.log(
    "\n--- the owner join this section rests on, reported as a measurement",
  );
  console.log(
    `player→hero votes agreeing with the winner: ${pct(ownerVotesForWinner, ownerVotes)}; ` +
      `players mapped ${ownerPlayersMapped}, ambiguous and DROPPED ${ownerPlayersAmbiguous}`,
  );
  console.log(
    `  purchase-to-entity-creation residual (an independent clock check, since ` +
      `the two come off different streams): p50 ${median(purchaseResiduals).toFixed(3)}s ` +
      `p90 ${quantile(purchaseResiduals, 0.9).toFixed(3)}s over ${purchaseResiduals.length} votes`,
  );

  console.log(
    "\n--- the SECOND control: the existing purchase-and-use heuristic",
  );
  console.log(
    `agreement between «heuristic says on cooldown» and «entity says m_fCooldown > 0» ` +
      `at a death: ${pct(bkbAgree, bkbDeaths)}`,
  );
  console.log(
    `  disagreements: heuristic-only ${bkbHeuristicOnly}, entity-only ${bkbEntityOnly}`,
  );
  console.log(
    `  it shares the datafeed's 95 s with A3's base, which is exactly why it is ` +
      `the SECOND control and never the deciding one.`,
  );
}

function reportB(): void {
  console.log("\n=== §B — what `m_iHealth` and `m_flMana` actually are");
  console.log("\n--- B0: the structural bars");
  console.log(`0 <= health <= maxHealth: ${pct(b0HealthOk, b0Rows)}`);
  console.log(`0 <= mana <= maxMana:     ${pct(b0ManaOk, b0Rows)}`);
  console.log(
    `  rows reading exactly 0, counted rather than assumed away: health ` +
      `${pct(b0HealthZero, b0Rows)}, mana ${pct(b0ManaZero, b0Rows)}`,
  );
  const b0Pass = b0HealthOk / b0Rows >= B0_BAR && b0ManaOk / b0Rows >= B0_BAR;
  console.log(`bar: both >= ${B0_BAR} — ` + verdict(b0Pass));

  console.log("\n--- B2: the discriminating bar, with its seeded placebo");
  console.log(
    `placebo seed ${B2_PLACEBO_SEED} (mulberry32) — the draw is reproducible from ` +
      `this number alone; each treatment episode draws ONE alive second of the SAME ` +
      `hero in the SAME match, excluding +-${B2_PLACEBO_EXCLUSION_SECONDS}s of any of that hero's deaths`,
  );
  console.log("staleness curve — the bar is read at 2 s:");
  let barSeparation = NaN;
  let barN = 0;
  for (const staleness of B2_STALENESS_SECONDS) {
    const treatment = b2Treatment.get(staleness) ?? [];
    const placebo = b2Placebo.get(staleness) ?? [];
    const separation = median(placebo) - median(treatment);
    const half = bootstrapHalfWidth(treatment, placebo);
    console.log(
      `  <= ${staleness}s: treatment n=${treatment.length} median ` +
        `${median(treatment).toFixed(1)} pp; placebo n=${placebo.length} median ` +
        `${median(placebo).toFixed(1)} pp; separation ${separation.toFixed(1)} pp ` +
        `+-${half.toFixed(1)} pp (bootstrap 95% half-width, same unit)`,
    );
    if (staleness === B2_BAR_STALENESS) {
      barSeparation = separation;
      barN = Math.min(treatment.length, placebo.length);
    }
  }
  console.log(
    `bar: separation >= ${B2_BAR_PP} pp with n >= ${B2_MIN_PER_ARM} per arm — ` +
      verdict(barSeparation >= B2_BAR_PP && barN >= B2_MIN_PER_ARM),
  );

  console.log("\n--- B3: the third reading, and deliberately NOT a bar");
  console.log(
    "combat-log DAMAGE health against the nearest resourceSample within " +
      `+-${B3_MATCH_WINDOW_SECONDS}s: ${pct(b3Agree, b3Entries)}`,
  );
  console.log(
    `  reported at >= ${B3_READING_LEVEL} as a READING AID. Neither side carries a ` +
      `prior verdict, so agreement is mutual corroboration of two independently ` +
      `networked readings and a disagreement would not say which side is wrong. ` +
      `There is no kill rule on this line and it must not become one.`,
  );

  console.log("\n--- B4: the mana referee, against the datafeed");
  for (const key of B_MANA_ANCHORS) {
    const tally = b4Tally.get(key);
    const cost = feedItems.get(key)?.manaCosts?.[0] ?? 0;
    if (tally === undefined || tally.uses === 0) {
      console.log(`  ${key} (${cost} mana): 0 qualifying uses`);
      continue;
    }
    console.log(
      `  ${key} (${cost} mana): ${pct(tally.dropped, tally.uses)}; observed drop ` +
        `p50 ${median(tally.drops).toFixed(1)} p90 ${quantile(tally.drops, 0.9).toFixed(1)} mana`,
    );
  }
  console.log(
    `  pooled over EVERY item whose datafeed mana cost is > 0: ${pct(b4PooledDropped, b4Pooled)}`,
  );
  console.log(
    `bar: >= ${B4_BAR} over >= ${B4_MIN_USES} qualifying uses — ` +
      verdict(b4PooledDropped / b4Pooled >= B4_BAR && b4Pooled >= B4_MIN_USES),
  );
}

function verdict(passed: boolean): string {
  return passed ? "PASSES" : "FAILS (kill rule fires)";
}

/**
 * The bootstrap half-width of the separation, over the SAME draw — resampling
 * the two arms as they were drawn rather than redrawing the placebo, so the
 * band describes the sample and not the RNG.
 */
function bootstrapHalfWidth(treatment: number[], placebo: number[]): number {
  if (treatment.length === 0 || placebo.length === 0) return NaN;
  const random = seededRandom(B2_PLACEBO_SEED ^ 0x5f5e100);
  const separations: number[] = [];
  for (let i = 0; i < B2_BOOTSTRAP_RESAMPLES; i += 1) {
    const a: number[] = [];
    const b: number[] = [];
    for (let j = 0; j < treatment.length; j += 1)
      a.push(treatment[Math.floor(random() * treatment.length)] ?? 0);
    for (let j = 0; j < placebo.length; j += 1)
      b.push(placebo[Math.floor(random() * placebo.length)] ?? 0);
    separations.push(median(b) - median(a));
  }
  separations.sort((x, y) => x - y);
  const low = separations[Math.floor(0.025 * separations.length)] ?? 0;
  const high = separations[Math.floor(0.975 * separations.length)] ?? 0;
  return (high - low) / 2;
}

async function run(files: string[]): Promise<void> {
  console.log(
    `SPEC-0080 §§A and B — the referee run. ${files.length} replay(s) on disk.\n` +
      `datafeed: patch ${snapshot.patch}, taken ${snapshot.takenAt} ` +
      `(a game constant — the patch it was read on rides every number quoted from it).\n`,
  );

  const first = files[0];
  if (first === undefined) return;
  console.log(
    `pass 0 — learning the class→key correspondence from ${first}'s own ` +
      `\`${NAME_TABLE}\` table, so no row is buffered against a guessed key…`,
  );
  await learnNames(first);
  console.log(
    `  ${classKey.size} classes carry a name in Valve's own table.\n`,
  );

  const bkbCooldownSeconds = baseCooldown("item_black_king_bar", 1);
  if (bkbCooldownSeconds === undefined) {
    console.log(
      "the datafeed does not carry a cooldown for the BKB — the heuristic " +
        "cross-check prints n/a rather than a silent 0.",
    );
  }

  const trackedClasses = new Set<string>();
  for (const [cls, key] of classKey) {
    if (
      (A_ANCHORS as readonly string[]).includes(key) ||
      (B_MANA_ANCHORS as readonly string[]).includes(key)
    )
      trackedClasses.add(cls);
  }
  console.log(
    `tracking full series for ${trackedClasses.size} anchor class(es); every other ` +
      `class contributes to A1/A2/A2b through streaming counters only.\n`,
  );

  const random = seededRandom(B2_PLACEBO_SEED);

  for (const file of files) {
    const matchId = Number(file.split(".")[0]);
    if (!Number.isFinite(matchId)) {
      console.log(`skipping ${file}: no match id in the filename`);
      continue;
    }
    const streams = await loadStreams(matchId);
    if (streams === undefined) {
      console.log(`skipping ${matchId}: nothing banked`);
      continue;
    }
    process.stdout.write(`${matchId} … `);
    const result = await scanDump(file, trackedClasses);

    for (const cls of classesSeen)
      if (classKey.has(cls)) classesResolved.add(cls);
    for (const [cls, key] of classKey) {
      if (!classesSeen.has(cls)) continue;
      if (feedFor(key) === undefined) classesUnresolvedInFeed.add(key);
    }

    const logKeys = new Set<string>();
    for (const purchase of streams.itemPurchases) logKeys.add(purchase.item);
    for (const use of streams.itemUses) logKeys.add(use.item);
    const seenKeys = new Set<string>();
    for (const cls of result.matchClasses) {
      const key = classKey.get(cls);
      if (key !== undefined && cls.startsWith("CDOTA_Item_")) seenKeys.add(key);
    }
    for (const key of seenKeys) {
      if (logKeys.has(key)) joinLogHits += 1;
      else {
        joinLogMisses += 1;
        joinLogMissed.add(key);
      }
    }

    const owners = resolveOwners(result, streams.itemPurchases);
    scoreAnchors(result, owners, streams.itemUses);
    if (bkbCooldownSeconds !== undefined)
      crossCheckHeuristic(result, owners, streams, bkbCooldownSeconds);
    scoreResources(streams, random);
    const damage = await loadDamage(matchId);
    scoreCrossStream(streams, damage);
    console.log(`done (${result.tracked.size} anchor entities)`);
  }

  reportA();
  reportB();
  console.log("\n0 vendor calls made.");
  console.log(
    "nothing was written: no --write mode exists here, and none is wanted.",
  );
}

// --- §D — level investment (swing two) ---------------------------------------
//
// The bars below are transcribed from SPEC-0080 §D, frozen at `0c89253`; the
// two CONDITIONS are transcribed from the §D declaration committed at `6bd4d99`,
// which contains no fire count. Nothing here was chosen after a number existed.
//
// Reads `match_episode_facts`, `match_replay_derived` (the `resourceSamples`
// key alone) and `matches`, ONE match at a time — the `probe:attribution` OOM
// lesson. 0 vendor calls: no vendor client is constructed in this file.

/** D0: below this many evaluable episodes, §D is a COVERAGE corpse. */
const D0_MIN_EPISODES = 500;
/** D1: the base-rate ceiling. Identical to C1, for the identical reason. */
const D1_CEILING = 0.5;
/** D2: the usefulness floor. Identical to C2's rate clause. */
const D2_FLOOR = 0.005;
/** D3: a wider stratum gap means the condition is reading TEAM STATE. */
const D3_MAX_STRATUM_GAP_PP = 10;
/** D-pooled: how far below the enemy median counts as outlevelled. */
const D_POOLED_LEVEL_MARGIN = 2;
/** D-points: at least this many unspent points counts as «power not taken». */
const D_POINTS_MIN = 1;

/** `n/denominator (pct)`, the one format §D reports every figure in. */
function rate(n: number, denominator: number): string {
  if (denominator === 0) return `${n}/0 (n/a)`;
  return `${n}/${denominator} (${((100 * n) / denominator).toFixed(1)}%)`;
}

function medianOf(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length === 0) return NaN;
  return sorted.length % 2 === 1
    ? sorted[mid]!
    : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

interface LevelReading {
  level: number;
  abilityPoints: number;
  xp: number;
}

/** A fire/evaluable tally, so every figure below carries its own denominator. */
interface Gate {
  evaluable: number;
  fired: number;
}
const gate = (): Gate => ({ evaluable: 0, fired: 0 });

async function runLevelInvestment(): Promise<void> {
  console.log(
    "SPEC-0080 §D — level investment (swing two), read against bars frozen at " +
      "0c89253 and conditions declared at 6bd4d99.\n" +
      `D0 coverage >= ${D0_MIN_EPISODES} · D1 fireRate < ${D1_CEILING} · ` +
      `D2 fireRate >= ${D2_FLOOR} · D3 stratum gap <= ${D3_MAX_STRATUM_GAP_PP} pp\n` +
      "Gates are read in §D's own order and the FIRST failure closes the " +
      "direction — the coverage gates need no signal number, which is what " +
      "lets this close at probe price with the pre-registration still provable.\n",
  );

  const idRows = await db.execute<{ id: string }>(
    sql`select match_id::text as id from match_episode_facts order by id`,
  );

  /** Every episode the bank holds — the honest outermost denominator. */
  let episodesSeen = 0;
  /** Episodes on a match whose replay carries no resource stream at all. */
  let noResourceStream = 0;
  /** Episodes on a match whose resource stream predates the level columns. */
  let preBumpStream = 0;
  /** Episodes dropped because the banked slot and hero disagree. */
  let rosterMismatch = 0;
  /** Episodes whose victim has a row but no enemy does at that second. */
  let noEnemyReading = 0;

  const pooled = gate();
  const points = gate();
  /** D3: the same conditions inside each net-worth stratum. */
  const aheadPooled = gate();
  const behindPooled = gate();
  const aheadPoints = gate();
  const behindPoints = gate();
  let noStratum = 0;
  /** Covered matches whose CACHED row carries no net-worth series at all. */
  let coveredMatches = 0;
  let coveredMatchesWithoutLeads = 0;

  /**
   * The base rate, and it is a PLACEBO rather than a complement — §C's
   * complement was available because its candidate was hero-scoped and these
   * are not. Each evaluable episode draws ONE alive second of the SAME victim
   * in the SAME match and evaluates the identical condition there, which asks
   * the question that matters: does this condition describe DYING, or does it
   * describe the match?
   *
   * **It is a READING, not a gate.** §D's gates are D0-D4 and they are frozen;
   * adding a fifth after the fact would be a bar invented once a number was in
   * view. It is reported for the same reason §B demoted its cross-stream
   * reading to a reading — it is informative and it is not a bar.
   */
  const placeboPooled = gate();
  const placeboPoints = gate();
  const random = seededRandom(B2_PLACEBO_SEED);

  /** The two free internal consistency checks, over the stream itself. */
  let xpPairs = 0;
  let xpMonotonic = 0;
  let levelPairs = 0;
  let levelMonotonic = 0;

  for (const row of idRows) {
    const matchId = Number(row.id);
    const bank = await db.execute<{ raw: unknown }>(
      sql`select raw from match_episode_facts where match_id = ${matchId} limit 1`,
    );
    const banked = bank[0]?.raw as MatchEpisodes | undefined;
    if (banked === undefined) continue;

    // `jsonb_strip_nulls` is load-bearing, not tidiness. `jsonb_build_object`
    // materialises an ABSENT key as a JSON `null`, and the read schema says
    // `.optional()` — «the key may be missing» — which is a different thing
    // from «the key is present and null». Without the strip, every one of the
    // ~1,100 banked episode matches that has no resource stream throws a
    // shape error instead of reading as absence. Same undefined-versus-null
    // trap SPEC-0073's referee counters hit.
    // Column first, `raw`'s key as the legacy fallback (SPEC-0085, 01.3-07).
    // `resourceSamples`' own fields are all `.optional()`, never
    // `.nullable()` — nothing in this stream distinguishes a wire `null`
    // from absence, so `jsonb_strip_nulls` here still only converts an
    // ABSENT top-level key into JSON `null` back into a genuinely missing
    // key, exactly as it did before this stream had a column of its own.
    const rawColumn = rawResidueColumn();
    const derived = await db.execute<{ raw: unknown }>(sql`
      select jsonb_strip_nulls(
        jsonb_build_object('resourceSamples', coalesce(resource_samples, ${rawColumn}->'resourceSamples'))
      ) as raw
      from match_replay_derived where match_id = ${matchId}
    `);
    const samples =
      derived[0]?.raw === undefined
        ? []
        : (readDerivedResourceSamples(derived[0].raw, matchId) ?? []);

    if (samples.length === 0) {
      episodesSeen += banked.episodes.length;
      noResourceStream += banked.episodes.length;
      continue;
    }
    if (samples[0]?.level === undefined) {
      // The stream is there but PRE-BUMP: banked by a parser that had not
      // learned to read these four. Counted apart from «no resource stream at
      // all», because the two are different coverage facts and lumping them
      // would hide which one a re-parse can fix.
      episodesSeen += banked.episodes.length;
      preBumpStream += banked.episodes.length;
      continue;
    }

    // (heroId, second) -> reading, plus the per-hero alive seconds the placebo
    // draws from. One pass, never a `.filter` over the whole array per episode:
    // 25,778 rows x ~100 episodes is the shape that has OOMed this repo before.
    const bySecond = new Map<string, LevelReading>();
    const secondsByHero = new Map<number, number[]>();
    const lastByHero = new Map<number, LevelReading>();
    for (const sample of samples) {
      // A row banked before 2026-08-22 carries six keys and none of these.
      // That is the ROW'S AGE, not a zero, and a `?? 0` here would turn every
      // pre-bump row into a level-0 hero who had spent every point — inventing
      // exactly the population §D is trying to count. Skipped, and counted as
      // uncovered by the denominator below.
      if (
        sample.level === undefined ||
        sample.abilityPoints === undefined ||
        sample.xp === undefined
      )
        continue;
      const reading: LevelReading = {
        level: sample.level,
        abilityPoints: sample.abilityPoints,
        xp: sample.xp,
      };
      bySecond.set(`${sample.heroId}:${sample.timeSeconds}`, reading);
      const seconds = secondsByHero.get(sample.heroId);
      if (seconds === undefined)
        secondsByHero.set(sample.heroId, [sample.timeSeconds]);
      else seconds.push(sample.timeSeconds);
      // Consistency: within a hero, experience never falls and a level never
      // drops. A violation is a FIELD-MEANING finding, not a rounding issue.
      const previous = lastByHero.get(sample.heroId);
      if (previous !== undefined) {
        xpPairs += 1;
        if (reading.xp >= previous.xp) xpMonotonic += 1;
        levelPairs += 1;
        if (reading.level >= previous.level) levelMonotonic += 1;
      }
      lastByHero.set(sample.heroId, reading);
    }

    const cached = await db.execute<{ raw: unknown }>(
      sql`select raw from matches where match_id = ${matchId} limit 1`,
    );
    const match =
      cached[0]?.raw === undefined ? undefined : mapStratzMatch(cached[0].raw);

    // Counted at the MATCH level, because «no episode landed in a stratum» and
    // «no covered match has a net-worth series at all» are different findings
    // and only the second one names the reason.
    coveredMatches += 1;
    if (
      match?.radiantNetworthLeads === undefined ||
      match.radiantNetworthLeads.length === 0
    )
      coveredMatchesWithoutLeads += 1;

    for (const episode of banked.episodes) {
      episodesSeen += 1;
      const player = match?.players[episode.slot];
      if (
        match === undefined ||
        player === undefined ||
        player.heroId !== episode.victimHeroId
      ) {
        // The same guard `episodeRulesProbe` uses: a slot/hero disagreement
        // means the roster order this bank assumed does not hold, so counting
        // it would mis-side every enemy lookup below.
        rosterMismatch += 1;
        continue;
      }
      const second = Math.round(episode.timeSeconds);
      const victim = bySecond.get(`${episode.victimHeroId}:${second}`);
      if (victim === undefined) continue;

      // D-points is evaluable on the victim's own row alone.
      points.evaluable += 1;
      const pointsFires = victim.abilityPoints >= D_POINTS_MIN;
      if (pointsFires) points.fired += 1;

      const enemyLevels: number[] = [];
      for (const other of match.players) {
        if (other.isRadiant === player.isRadiant) continue;
        const reading = bySecond.get(`${other.heroId}:${second}`);
        if (reading !== undefined) enemyLevels.push(reading.level);
      }
      let pooledFires: boolean | undefined;
      if (enemyLevels.length === 0) noEnemyReading += 1;
      else {
        pooled.evaluable += 1;
        pooledFires =
          victim.level <= medianOf(enemyLevels) - D_POOLED_LEVEL_MARGIN;
        if (pooledFires) pooled.fired += 1;
      }

      // D3's strata: the CACHED match's net-worth series, a different store
      // from the replay the conditions read and sharing no arithmetic with
      // `m_iCurrentLevel`. A minute with no lead, or a lead of exactly 0, is
      // in neither stratum.
      const lead = match.radiantNetworthLeads?.[Math.floor(second / 60)];
      if (lead === undefined || lead === 0) noStratum += 1;
      else {
        const victimAhead = player.isRadiant ? lead > 0 : lead < 0;
        const pooledSide = victimAhead ? aheadPooled : behindPooled;
        const pointsSide = victimAhead ? aheadPoints : behindPoints;
        if (pooledFires !== undefined) {
          pooledSide.evaluable += 1;
          if (pooledFires) pooledSide.fired += 1;
        }
        pointsSide.evaluable += 1;
        if (pointsFires) pointsSide.fired += 1;
      }

      // The placebo: ONE alive second of the same victim in the same match.
      const aliveSeconds = secondsByHero.get(episode.victimHeroId) ?? [];
      if (aliveSeconds.length === 0) continue;
      const drawn = aliveSeconds[Math.floor(random() * aliveSeconds.length)]!;
      const placeboVictim = bySecond.get(`${episode.victimHeroId}:${drawn}`);
      if (placeboVictim === undefined) continue;
      placeboPoints.evaluable += 1;
      if (placeboVictim.abilityPoints >= D_POINTS_MIN) placeboPoints.fired += 1;
      const placeboEnemyLevels: number[] = [];
      for (const other of match.players) {
        if (other.isRadiant === player.isRadiant) continue;
        const reading = bySecond.get(`${other.heroId}:${drawn}`);
        if (reading !== undefined) placeboEnemyLevels.push(reading.level);
      }
      if (placeboEnemyLevels.length === 0) continue;
      placeboPooled.evaluable += 1;
      if (
        placeboVictim.level <=
        medianOf(placeboEnemyLevels) - D_POOLED_LEVEL_MARGIN
      )
        placeboPooled.fired += 1;
    }
  }

  // --- the report, in §D's own order -----------------------------------------

  console.log(`\n${idRows.length} banked episode row(s) read.\n`);

  console.log(
    "D0 — COVERAGE, computed FIRST because it needs no signal number",
  );
  console.log(
    `  episodes banked                    ${rate(episodesSeen, episodesSeen)}`,
  );
  console.log(
    `  on a match with no resource stream ${rate(noResourceStream, episodesSeen)}`,
  );
  console.log(
    `  on a PRE-BUMP resource stream      ${rate(preBumpStream, episodesSeen)}` +
      "  (banked before the parser read these four; re-parsable only while the .dem is on disk)",
  );
  console.log(
    `  dropped, roster/slot disagreement   ${rate(rosterMismatch, episodesSeen)}`,
  );
  console.log(
    `  evaluable, D-points (victim's row)  ${rate(points.evaluable, episodesSeen)}`,
  );
  console.log(
    `  evaluable, D-pooled (+ an enemy)    ${rate(pooled.evaluable, episodesSeen)}`,
  );
  console.log(
    `  victim read but no enemy read       ${rate(noEnemyReading, episodesSeen)}`,
  );
  console.log(
    "  These fields are FORWARD-ONLY: they exist on the replays parsed since\n" +
      "  the parser learned to read them and on nothing earlier, and replays die\n" +
      "  in under 57 days (ADR-0013). The number is small because the population\n" +
      "  is young, not because the read failed.",
  );

  const pooledD0 = pooled.evaluable >= D0_MIN_EPISODES;
  const pointsD0 = points.evaluable >= D0_MIN_EPISODES;
  console.log(
    `  D0 (>= ${D0_MIN_EPISODES}): D-pooled ${pooledD0 ? "PASSES" : "FAILS"} at ` +
      `${pooled.evaluable}, D-points ${pointsD0 ? "PASSES" : "FAILS"} at ${points.evaluable}\n`,
  );

  const pooledRate =
    pooled.evaluable === 0 ? NaN : pooled.fired / pooled.evaluable;
  const pointsRate =
    points.evaluable === 0 ? NaN : points.fired / points.evaluable;

  console.log("D1/D2 — the fire rate against its ceiling and its floor");
  console.log(
    `  D-pooled  fired ${rate(pooled.fired, pooled.evaluable)}  ` +
      `— D1 (< ${D1_CEILING}) ${pooledRate < D1_CEILING ? "PASSES" : "FAILS"}, ` +
      `D2 (>= ${D2_FLOOR}) ${pooledRate >= D2_FLOOR ? "PASSES" : "FAILS"}`,
  );
  console.log(
    `  base rate — the SAME condition at a random ALIVE second of the same ` +
      `victim in the same match: ${rate(placeboPooled.fired, placeboPooled.evaluable)}`,
  );
  console.log(
    "  (a READING, not a gate: §D's gates are frozen and a fifth invented now\n" +
      "   would be a bar chosen with a number already in view.)\n",
  );

  console.log(
    "D4 — the unspent-ability-point reading, on its own line whatever the " +
      "pooled reading says",
  );
  console.log(
    `  D-points  fired ${rate(points.fired, points.evaluable)}  ` +
      `— D1 (< ${D1_CEILING}) ${pointsRate < D1_CEILING ? "PASSES" : "FAILS"}, ` +
      `D2 (>= ${D2_FLOOR}) ${pointsRate >= D2_FLOOR ? "PASSES" : "FAILS"}`,
  );
  console.log(
    `  base rate — same placebo draw: ${rate(placeboPoints.fired, placeboPoints.evaluable)}`,
  );
  console.log(
    "  `m_iAbilityPoints` is the one field here that is a CHOICE and not a\n" +
      "  proxy for match state, which is why §D4 reads it separately.\n",
  );

  console.log(
    "D3 — the control that separates the claim from «the losing team was " +
      "behind on levels»",
  );
  console.log(
    `  strata from Match.radiantNetworthLeads[minute] — the CACHED match, a ` +
      `different store from the replay, sharing no arithmetic with m_iCurrentLevel`,
  );
  console.log(
    `  covered matches carrying NO net-worth series at all: ` +
      `${rate(coveredMatchesWithoutLeads, coveredMatches)}`,
  );
  console.log(
    `  episodes in NEITHER stratum (no lead, or a lead of exactly 0): ${noStratum}`,
  );
  for (const [name, ahead, behind] of [
    ["D-pooled", aheadPooled, behindPooled],
    ["D-points", aheadPoints, behindPoints],
  ] as const) {
    const aheadRate =
      ahead.evaluable === 0 ? NaN : ahead.fired / ahead.evaluable;
    const behindRate =
      behind.evaluable === 0 ? NaN : behind.fired / behind.evaluable;
    const gapPp = Math.abs(aheadRate - behindRate) * 100;
    console.log(
      `  ${name}: team AHEAD ${rate(ahead.fired, ahead.evaluable)} · ` +
        `team BEHIND ${rate(behind.fired, behind.evaluable)} · ` +
        `gap ${Number.isNaN(gapPp) ? "n/a" : `${gapPp.toFixed(1)} pp`} ` +
        `— D3 (<= ${D3_MAX_STRATUM_GAP_PP} pp) ${
          Number.isNaN(gapPp)
            ? "UNREADABLE"
            : gapPp <= D3_MAX_STRATUM_GAP_PP
              ? "PASSES"
              : "FAILS — the claim IS the restatement"
        }`,
    );
  }

  console.log(
    "\nthe two free internal consistency checks over the stream itself " +
      "(a violation of either is a field-MEANING finding, not a rounding issue):",
  );
  console.log(
    `  experience never falls within a hero: ${rate(xpMonotonic, xpPairs)}`,
  );
  console.log(
    `  level never falls within a hero:      ${rate(levelMonotonic, levelPairs)}`,
  );

  console.log("\n0 vendor calls made.");
  console.log(
    "nothing was written: no --write mode exists here, and none is wanted.",
  );
}

let onDisk: string[] = [];
try {
  onDisk = readdirSync(replayDir).filter((name) => name.endsWith(".dem.bz2"));
} catch {
  onDisk = [];
}
onDisk.sort();

try {
  if (args.values["level-investment"] === true) {
    await runLevelInvestment();
  } else if (args.values.replay !== undefined) {
    await run([args.values.replay]);
  } else if (args.values.all === true) {
    if (onDisk.length === 0) {
      console.log(
        `no .dem.bz2 under ${resolve(replayDir)} — nothing to measure.`,
      );
    } else {
      await run(onDisk);
    }
  } else {
    console.log(
      "usage: pnpm probe:cooldown-referee -- --all | --replay <file.dem.bz2> " +
        "| --level-investment",
    );
  }
} finally {
  await db.$client.end();
}
