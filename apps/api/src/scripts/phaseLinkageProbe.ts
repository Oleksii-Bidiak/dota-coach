import { parseArgs } from "node:util";

import { eq, inArray } from "drizzle-orm";

import { mapStratzMatch } from "@dotacoach/dota-client";
import {
  MAP_COORD_MAX,
  MAP_COORD_MIN,
  MAP_WIDTH_GRID_UNITS,
  bracketFromRankTier,
  formatMatchClock,
  isLaneCore,
  laneOf,
  type Bracket,
  type Match,
  type PlayerPerformance,
} from "@dotacoach/core";

import { corpusLabels, matches } from "../db/schema";
import { createDb } from "../db";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * ```
 * pnpm probe:phase-linkage                    # 0 vendor calls, writes nothing
 * pnpm probe:phase-linkage -- --account <id>  # another cached cohort
 * ```
 *
 * SPEC-0065 §A — is «виграв лінію, але пропустив вікно, де гру віддали» a
 * SEPARABLE phenomenon, or is it «games you lose contain more deaths» wearing a
 * phase link?
 *
 * It reads the `matches` jsonb cache and `corpus_labels` and nothing else: no
 * vendor client is constructed in this file, which is what makes «0 vendor
 * calls» structural rather than a promise. It writes nothing, and it touches
 * nothing under `packages/core/src/analysis`, so its coaching-rate delta is
 * ZERO by construction.
 *
 * **Every threshold below was fixed in the spec before these numbers existed**
 * (§A.2, §A.4) and this file must not invent, widen, sweep or re-read one. The
 * 2,000/5,000 sweep beside `FLIP_MIN_SWING` is a sensitivity MEASUREMENT, not a
 * menu: a verdict computed at 3,000 stands even where another value would have
 * produced a friendlier one, and all three are printed side by side so that
 * anybody can see the verdict was not shopped for.
 */

/** The population the spec names — `report:candidates`' default viewer. */
const FOUNDER_STEAM32 = 1088267496;

/**
 * §A.2 — the voting swing, an ADR-0014 category-3 calibrated threshold. The
 * sweep prints what 2,000 and 5,000 would have produced; only this one votes.
 */
const FLIP_MIN_SWING = 3000;
const SWING_SWEEP = [2000, FLIP_MIN_SWING, 5000] as const;

/** §A.4 — the four pre-registered bars. */
const LIFT_MIN = 1.5;
const MIN_CELL_MATCHES = 30;
const MIN_TERCILES_AGREEING = 2;
const PLACEBO_LIFT_MAX = 1.2;

/** §A.3 — a bracket stratum below this is printed but never read. */
const MIN_BRACKET_ROWS = 15;

/** §A.1 — below this share of resolved sides the CS@10 definition votes. */
const VOTING_DEFINITION_MIN_RESOLVED = 0.95;

/**
 * The shipped bar of `laneCsDiff` (`packages/core/src/analysis/detectors.ts`),
 * copied rather than imported: it is not exported, and exporting it would be a
 * change under `packages/core/src/analysis`, which §A promises not to make.
 * If the shipped value ever moves, this line is a lie and the sensitivity read
 * is measuring a bar nothing ships.
 */
const MIN_LANE_CS_GAP = 15;

/** §A.3 — stated so the placebo run is reproducible. */
const PLACEBO_SEED = 20260813;

const args = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: { account: { type: "string" } },
});
const account = Number(args.values.account ?? FOUNDER_STEAM32);
if (!Number.isInteger(account) || account <= 0) {
  console.error("--account must be a positive steam32 id");
  process.exit(1);
}

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set — this probe reads the corpus cache");
  process.exit(1);
}
const db = createDb(env.DATABASE_URL);

// --- the raw payload, as cached ---------------------------------------------
// Only the fields this probe reads. Three of them (`*LaneOutcome`,
// `killEvents`, the death positions) are cached but never mapped and never
// zod-validated, which is exactly why §A.0 exists.

interface RawPositionedEvent {
  time?: number | null;
  positionX?: number | null;
  positionY?: number | null;
}

interface RawPlayer {
  steamAccountId?: number | null;
  isRadiant?: boolean | null;
  lane?: string | null;
  stats?: {
    deathEvents?: RawPositionedEvent[] | null;
    killEvents?: RawPositionedEvent[] | null;
  } | null;
}

interface RawMatch {
  id?: number | null;
  rank?: number | null;
  durationSeconds?: number | null;
  didRadiantWin?: boolean | null;
  radiantNetworthLeads?: number[] | null;
  topLaneOutcome?: unknown;
  midLaneOutcome?: unknown;
  bottomLaneOutcome?: unknown;
  players?: RawPlayer[] | null;
}

const LANE_OUTCOME_FIELDS = [
  "topLaneOutcome",
  "midLaneOutcome",
  "bottomLaneOutcome",
] as const;
type LaneOutcomeField = (typeof LANE_OUTCOME_FIELDS)[number];

/** The three map lanes — the same literals `laneOf` and `regionAt` speak. */
type MapLane = "top" | "mid" | "bottom";

const OUTCOME_FIELD_OF: Record<MapLane, LaneOutcomeField> = {
  top: "topLaneOutcome",
  mid: "midLaneOutcome",
  bottom: "bottomLaneOutcome",
};

/**
 * §A.1 step 2 — which SIDE each member of the vendor's lane-outcome enum names.
 *
 * **Transcribed from the §A.0 census of run 1 (2026-08-15), never guessed.**
 * The enum is documented nowhere in this repo, and inventing a spelling is how
 * the `value`-as-gold mistake (SPEC-0037) was made. A value absent from this
 * table is EXCLUDED from the population and printed with its count, never
 * bucketed.
 */
const LANE_OUTCOME_SIDES = new Map<string, "radiant" | "dire">([
  ["RADIANT_VICTORY", "radiant"],
  ["RADIANT_STOMP", "radiant"],
  ["DIRE_VICTORY", "dire"],
  ["DIRE_STOMP", "dire"],
  // "TIE" is the fifth member the census printed (1,548 of 6,417 field values)
  // and it is deliberately absent: the spec excludes a tie from the population
  // rather than bucketing it, because it is neither «won lane» nor «lost lane».
]);

// --- small helpers -----------------------------------------------------------

const pct = (n: number, of: number): string =>
  of === 0 ? "n/a" : `${((n / of) * 100).toFixed(1)}%`;

const ratio = (top: number, bottom: number): string =>
  bottom === 0 ? "n/a" : `${(top / bottom).toFixed(2)}×`;

const mean = (values: readonly number[]): number =>
  values.length === 0
    ? 0
    : values.reduce((sum, v) => sum + v, 0) / values.length;

function percentile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return NaN;
  return sorted[
    Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p))
  ]!;
}

/**
 * Deterministic PRNG (mulberry32) — `Math.random()` would make the placebo
 * control unreproducible, and a control nobody can re-run is not a control.
 */
function mulberry32(seed: number): () => number {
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
 * §A.1 step 1 — the player's MAP lane from the team-relative vendor field.
 * Radiant: safe→bottom, mid→mid, off→top; Dire mirrored.
 *
 * An ADR-0014 category-2 map fact — a fact about Dota, not a judgement.
 * Checked on patch 7.41e; if Valve ever mirrors the map, this is where it
 * breaks. Deliberately NOT `laneOf`, which falls back to the role-derived lane:
 * §A.0 prints the `lane` field's fill as «an upper bound on how many matches
 * §A.1 can classify», and a fallback would quietly lift the population above
 * the bound the spec measures.
 */
function mapLaneOf(player: RawPlayer): MapLane | undefined {
  const radiant = player.isRadiant === true;
  switch (player.lane) {
    case "MID_LANE":
      return "mid";
    case "SAFE_LANE":
      return radiant ? "bottom" : "top";
    case "OFF_LANE":
      return radiant ? "top" : "bottom";
    // ROAMING / JUNGLE / UNKNOWN are the other three members the census printed
    // (139 slots of 31,610). They name no lane, so they resolve to none.
    default:
      return undefined;
  }
}

// --- §A.0 the census ---------------------------------------------------------

/** Cohort family, so «public» is one bucket rather than four rank bands. */
function familyOf(cohort: string | undefined): string {
  if (cohort === undefined) return "unlabelled";
  if (cohort.startsWith("account:")) return "account";
  if (cohort.startsWith("public:")) return "public";
  return cohort;
}

interface CensusTally {
  matches: number;
  leadsPresent: number;
  outcomeFieldFilled: Record<LaneOutcomeField, number>;
  deathEventsPresent: number;
  killEventsPresent: number;
  playerSlots: number;
  laneFilled: number;
}

const emptyCensus = (): CensusTally => ({
  matches: 0,
  leadsPresent: 0,
  outcomeFieldFilled: {
    topLaneOutcome: 0,
    midLaneOutcome: 0,
    bottomLaneOutcome: 0,
  },
  deathEventsPresent: 0,
  killEventsPresent: 0,
  playerSlots: 0,
  laneFilled: 0,
});

const census = new Map<string, CensusTally>();
/** Every distinct lane-outcome value ever seen, with its count. */
const outcomeValues = new Map<string, number>();
/** Every distinct value of the per-player `lane` field, with its count. */
const laneValues = new Map<string, number>();
const deathX: number[] = [];
const deathY: number[] = [];
const killX: number[] = [];
const killY: number[] = [];

const bump = (map: Map<string, number>, key: string): void => {
  map.set(key, (map.get(key) ?? 0) + 1);
};

function tallyCensus(family: string, raw: RawMatch): void {
  const tally = census.get(family) ?? emptyCensus();
  census.set(family, tally);
  tally.matches += 1;

  if (
    Array.isArray(raw.radiantNetworthLeads) &&
    raw.radiantNetworthLeads.length > 0
  ) {
    tally.leadsPresent += 1;
  }
  for (const field of LANE_OUTCOME_FIELDS) {
    const value = raw[field];
    if (value === undefined || value === null) continue;
    tally.outcomeFieldFilled[field] += 1;
    bump(outcomeValues, String(value));
  }

  const players = raw.players ?? [];
  let anyDeaths = false;
  let anyKills = false;
  for (const player of players) {
    tally.playerSlots += 1;
    if (player.lane !== undefined && player.lane !== null) {
      tally.laneFilled += 1;
      bump(laneValues, String(player.lane));
    }
    const deaths = player.stats?.deathEvents;
    if (Array.isArray(deaths)) {
      anyDeaths = true;
      for (const event of deaths) {
        if (typeof event.positionX === "number") deathX.push(event.positionX);
        if (typeof event.positionY === "number") deathY.push(event.positionY);
      }
    }
    const kills = player.stats?.killEvents;
    if (Array.isArray(kills)) {
      anyKills = true;
      for (const event of kills) {
        if (typeof event.positionX === "number") killX.push(event.positionX);
        if (typeof event.positionY === "number") killY.push(event.positionY);
      }
    }
  }
  if (anyDeaths) tally.deathEventsPresent += 1;
  if (anyKills) tally.killEventsPresent += 1;
}

// --- the analysis population -------------------------------------------------

interface TimedEvent {
  timeSeconds: number;
  x?: number;
  y?: number;
}

interface Row {
  matchId: number;
  durationSeconds: number;
  bracket?: Bracket;
  isRadiant: boolean;
  wonGame: boolean;
  /** Viewer-signed net-worth lead per minute — `findNetworthSwing`'s sign. */
  leads: number[];
  deaths: TimedEvent[];
  kills: TimedEvent[];
  /** The vendor's verdict for the viewer's lane (§A.1 step 2). */
  laneSide: "won" | "lost";
  /** The cs@10 re-bucketing of the SAME row (§A.1 sensitivity read). */
  csSide?: "won" | "lost";
}

/** Why a cached match never reached a cell. Printed, never silent. */
const exclusions = new Map<string, number>();
const excluded = (reason: string): void => bump(exclusions, reason);

/** The 95% rule's denominator: a resolvable map lane AND a lead series. */
let coverable = 0;
let outcomeResolved = 0;

function eventsOf(
  raw: RawPositionedEvent[] | null | undefined,
): TimedEvent[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const events: TimedEvent[] = [];
  for (const event of raw) {
    if (typeof event.time !== "number") continue;
    events.push({
      timeSeconds: event.time,
      ...(typeof event.positionX === "number" ? { x: event.positionX } : {}),
      ...(typeof event.positionY === "number" ? { y: event.positionY } : {}),
    });
  }
  return events.sort((a, b) => a.timeSeconds - b.timeSeconds);
}

/**
 * The shipped lane pairing (`laneOpponentOf` in `analyze.ts`): the single enemy
 * lane CORE in the same map lane. Re-stated here rather than imported because
 * it is a private function of the analyzer; it reads through the SAME exported
 * `laneOf`/`isLaneCore` seam, so it cannot drift from the shipped rule.
 */
function laneOpponentOf(
  player: PlayerPerformance,
  match: Match,
): PlayerPerformance | undefined {
  const lane = laneOf(player);
  if (lane === undefined) return undefined;
  const candidates = match.players.filter(
    (other) =>
      other.isRadiant !== player.isRadiant &&
      isLaneCore(other) &&
      laneOf(other) === lane,
  );
  return candidates.length === 1 ? candidates[0] : undefined;
}

/**
 * The sensitivity bucketing — the same population read by cs@10 against the
 * lane opponent. Deliberately NOT gated on `isCoreRole`, unlike the shipped
 * `laneCsDiff`: that gate is precisely why the spec calls this a WORSE voting
 * definition, and hiding the supports would hide the flaw being shown.
 */
function csSideOf(
  viewer: PlayerPerformance,
  match: Match,
): "won" | "lost" | undefined {
  const opponent = laneOpponentOf(viewer, match);
  const mine = viewer.lastHitsAtTen;
  const theirs = opponent?.lastHitsAtTen;
  if (mine === undefined || theirs === undefined) return undefined;
  const gap = mine - theirs;
  if (Math.abs(gap) < MIN_LANE_CS_GAP) return undefined;
  return gap > 0 ? "won" : "lost";
}

function buildRow(matchId: number, raw: RawMatch): Row | undefined {
  let match: Match;
  try {
    match = mapStratzMatch(raw);
  } catch {
    excluded("payload fails the shipped zod schema");
    return undefined;
  }
  const viewer = match.players.find((p) => p.steamAccountId === account);
  const rawViewer = (raw.players ?? []).find(
    (p) => p.steamAccountId === account,
  );
  if (viewer === undefined || rawViewer === undefined) {
    excluded("viewer is not in the payload");
    return undefined;
  }

  const leads = match.radiantNetworthLeads;
  const lane = mapLaneOf(rawViewer);
  const rawOutcome =
    lane === undefined ? undefined : raw[OUTCOME_FIELD_OF[lane]];
  const side =
    rawOutcome === undefined || rawOutcome === null
      ? undefined
      : LANE_OUTCOME_SIDES.get(String(rawOutcome));
  if (lane !== undefined && leads !== undefined) {
    coverable += 1;
    if (side !== undefined) outcomeResolved += 1;
  }

  if (leads === undefined) {
    excluded("no net-worth lead series");
    return undefined;
  }
  if (lane === undefined) {
    excluded("vendor named no lane for the viewer");
    return undefined;
  }
  if (side === undefined) {
    excluded(
      rawOutcome === undefined || rawOutcome === null
        ? "lane outcome absent"
        : `lane outcome resolves to no side (${String(rawOutcome)})`,
    );
    return undefined;
  }

  // Absence is «not measured», never «zero». A match whose payload carries no
  // death array at all would otherwise enter a cell as a flawless window, and
  // the voting metric is a death COUNT — the one place that substitution would
  // move a verdict. The census says this is rare (the account cohort carries
  // leads on 1,143 matches and death events on 1,142), which is exactly why it
  // has to be excluded rather than trusted to be harmless.
  const deaths = eventsOf(rawViewer.stats?.deathEvents);
  const kills = eventsOf(rawViewer.stats?.killEvents);
  if (deaths === undefined || kills === undefined) {
    excluded("no death/kill event stream for the viewer");
    return undefined;
  }

  const sign = viewer.isRadiant ? 1 : -1;
  const viewerSide = viewer.isRadiant ? "radiant" : "dire";
  const csSide = csSideOf(viewer, match);

  return {
    matchId,
    durationSeconds: match.durationSeconds,
    ...(bracketFromRankTier(raw.rank) === undefined
      ? {}
      : { bracket: bracketFromRankTier(raw.rank) }),
    isRadiant: viewer.isRadiant,
    wonGame: viewer.won,
    leads: leads.map((lead) => lead * sign),
    deaths,
    kills,
    laneSide: side === viewerSide ? "won" : "lost",
    ...(csSide === undefined ? {} : { csSide }),
  };
}

// --- §A.2 the flip window ----------------------------------------------------

interface FlipWindow {
  /** Minute of the peak before the crossing, and of the trough after it. */
  startMinute: number;
  endMinute: number;
  swing: number;
}

/**
 * The advantage-flip window, exactly as SPEC-0065 §A.2 states it:
 *
 * 1. every downward zero crossing `c` — `L[c-1] > 0` and `L[c] ≤ 0`;
 * 2. `a` = argmax of `L` over `[0, c)`, `b` = argmin of `L` over `[c, end]`,
 *    swing = `L[a] − L[b]`;
 * 3. keep it only at `swing ≥ minSwing`;
 * 4. ONE window per match — the largest swing, because a noisy curve must not
 *    contribute more evidence than a decisive one.
 */
function flipWindow(
  leads: readonly number[],
  minSwing: number,
): FlipWindow | undefined {
  let best: FlipWindow | undefined;
  for (let c = 1; c < leads.length; c += 1) {
    if (!(leads[c - 1]! > 0 && leads[c]! <= 0)) continue;
    let a = 0;
    for (let i = 1; i < c; i += 1) if (leads[i]! > leads[a]!) a = i;
    let b = c;
    for (let i = c + 1; i < leads.length; i += 1) {
      if (leads[i]! < leads[b]!) b = i;
    }
    const swing = leads[a]! - leads[b]!;
    if (swing < minSwing) continue;
    if (best === undefined || swing > best.swing) {
      best = { startMinute: a, endMinute: b, swing };
    }
  }
  return best;
}

// --- §A.3 the three metrics --------------------------------------------------

interface WindowMetrics {
  deathRate: number;
  killRate: number;
  deaths: number;
  enemyHalfDeaths: number;
  minutes: number;
}

/**
 * Whether a position lies on the ENEMY half of the map's main diagonal.
 * `u`/`v` grow east/north from the SW (Radiant) corner and a radiant viewer's
 * own half is `u + v < width` — the final line of `regionAt`
 * (`packages/core/src/analysis/regions.ts`), so this invents no constant.
 */
function onEnemyHalf(event: TimedEvent, isRadiant: boolean): boolean {
  if (event.x === undefined || event.y === undefined) return false;
  const clamp = (value: number): number =>
    Math.min(MAP_COORD_MAX, Math.max(MAP_COORD_MIN, value));
  const u = clamp(event.x) - MAP_COORD_MIN;
  const v = clamp(event.y) - MAP_COORD_MIN;
  const ownHalf = u + v < MAP_WIDTH_GRID_UNITS;
  return isRadiant ? !ownHalf : ownHalf;
}

function metricsIn(
  row: Row,
  startMinute: number,
  endMinute: number,
): WindowMetrics {
  const from = startMinute * 60;
  const to = endMinute * 60;
  const minutes = endMinute - startMinute;
  const inWindow = row.deaths.filter(
    (d) => d.timeSeconds >= from && d.timeSeconds <= to,
  );
  const killsInWindow = row.kills.filter(
    (k) => k.timeSeconds >= from && k.timeSeconds <= to,
  );
  return {
    deaths: inWindow.length,
    enemyHalfDeaths: inWindow.filter((d) => onEnemyHalf(d, row.isRadiant))
      .length,
    minutes,
    deathRate: inWindow.length / minutes,
    killRate: killsInWindow.length / minutes,
  };
}

// --- the run -----------------------------------------------------------------

try {
  const labelRows = await db
    .select({ matchId: corpusLabels.matchId, cohort: corpusLabels.cohort })
    .from(corpusLabels);
  const cohortOf = new Map<number, string>();
  for (const row of labelRows) cohortOf.set(row.matchId, row.cohort);

  const viewerCohort = `account:${account}`;
  const populationIds = new Set(
    (
      await db
        .select({ matchId: corpusLabels.matchId })
        .from(corpusLabels)
        .where(eq(corpusLabels.cohort, viewerCohort))
    ).map((row) => row.matchId),
  );

  // Batched, and only compact per-match records survive a batch: one `select`
  // over every deep payload is the shape that has OOM'd this repo before.
  const ids = await db.select({ matchId: matches.matchId }).from(matches);
  const BATCH = 100;
  const batchCount = Math.ceil(ids.length / BATCH);
  console.log(
    `reading ${ids.length} cached matches in ${batchCount} batches (0 vendor calls)…`,
  );
  const rows: Row[] = [];
  for (let start = 0; start < ids.length; start += BATCH) {
    const batch = ids.slice(start, start + BATCH).map((r) => r.matchId);
    console.log(`  batch ${start / BATCH + 1}/${batchCount}`);
    const page = await db
      .select({ matchId: matches.matchId, raw: matches.raw })
      .from(matches)
      .where(inArray(matches.matchId, batch));
    for (const row of page) {
      const raw = row.raw as RawMatch;
      tallyCensus(familyOf(cohortOf.get(row.matchId)), raw);
      if (!populationIds.has(row.matchId)) continue;
      const built = buildRow(row.matchId, raw);
      if (built !== undefined) rows.push(built);
    }
  }
  // Ascending match id, so the placebo draw is reproducible run to run.
  rows.sort((a, b) => a.matchId - b.matchId);

  // === §A.0 ================================================================
  console.log(`\n=== §A.0 CENSUS — vocabulary only, it decides nothing\n`);
  // Counts beside every share: a fill quoted as a percentage cannot be turned
  // back into matches without rounding, and this table is copied into a spec.
  const fill = (n: number, of: number): string =>
    `${String(n).padStart(5)} ${`(${pct(n, of)})`.padStart(8)}`;
  console.log(
    "cohort         matches         leads              topLaneOutcome     midLaneOutcome     bottomLaneOutcome     deathEvents        killEvents          lane fill (slots)",
  );
  for (const [family, tally] of [...census.entries()].sort()) {
    const fills = LANE_OUTCOME_FIELDS.map(
      (field) => `${fill(tally.outcomeFieldFilled[field], tally.matches)}   `,
    ).join("");
    console.log(
      `${family.padEnd(13)} ${String(tally.matches).padStart(7)}   ` +
        `${fill(tally.leadsPresent, tally.matches)}   ${fills}` +
        `${fill(tally.deathEventsPresent, tally.matches)}   ` +
        `${fill(tally.killEventsPresent, tally.matches)}   ` +
        `${fill(tally.laneFilled, tally.playerSlots)} of ${tally.playerSlots}`,
    );
  }

  console.log(`\n  distinct lane-outcome values (all three fields pooled):`);
  for (const [value, count] of [...outcomeValues].sort((a, b) => b[1] - a[1])) {
    console.log(
      `    ${value.padEnd(28)} ${String(count).padStart(7)}` +
        `   → ${LANE_OUTCOME_SIDES.get(value) ?? "NO SIDE (excluded)"}`,
    );
  }
  console.log(`\n  distinct per-player \`lane\` values:`);
  for (const [value, count] of [...laneValues].sort((a, b) => b[1] - a[1])) {
    console.log(`    ${value.padEnd(28)} ${String(count).padStart(7)}`);
  }

  const band = (label: string, values: number[]): string => {
    const sorted = [...values].sort((a, b) => a - b);
    return (
      `  ${label.padEnd(12)} n=${String(sorted.length).padStart(7)}  ` +
      `min ${percentile(sorted, 0)}  p1 ${percentile(sorted, 0.01)}  ` +
      `p50 ${percentile(sorted, 0.5)}  p99 ${percentile(sorted, 0.99)}  ` +
      `max ${percentile(sorted, 1)}`
    );
  };
  console.log(
    `\n  position band against MAP_COORD_MIN=${MAP_COORD_MIN} / MAP_COORD_MAX=${MAP_COORD_MAX}` +
      ` (analysis/positions.ts, measured on PLAYBACK captures):`,
  );
  console.log(band("death x", deathX));
  console.log(band("death y", deathY));
  console.log(band("kill x", killX));
  console.log(band("kill y", killY));

  // Pre-registered degradation (§A.3, founder decision Q2): the half-map metric
  // is dropped unless the deaths sit inside the playback band. Read on p1/p99,
  // the robust pair §A.0 itself asks for — a lone outlier is not a grid change.
  const deathXSorted = [...deathX].sort((a, b) => a - b);
  const deathYSorted = [...deathY].sort((a, b) => a - b);
  const halfMapUsable =
    deathX.length > 0 &&
    deathY.length > 0 &&
    percentile(deathXSorted, 0.01) >= MAP_COORD_MIN &&
    percentile(deathXSorted, 0.99) <= MAP_COORD_MAX &&
    percentile(deathYSorted, 0.01) >= MAP_COORD_MIN &&
    percentile(deathYSorted, 0.99) <= MAP_COORD_MAX;
  console.log(
    `\n  half-map metric: ${
      halfMapUsable
        ? "USABLE — death positions sit inside the playback band"
        : "DROPPED — death positions do not sit inside the playback band (spec §A.3, founder decision Q2). The voting metric is unaffected and no substitute position rule is invented."
    }`,
  );

  // === §A.1 ================================================================
  console.log(`\n=== §A.1 POPULATION — cohort ${viewerCohort}\n`);
  console.log(
    `  labelled matches in the cohort          ${populationIds.size}`,
  );
  console.log(`  rows that reached a cell                ${rows.length}`);
  console.log(`  excluded, with reasons:`);
  for (const [reason, count] of [...exclusions].sort((a, b) => b[1] - a[1])) {
    console.log(`    ${String(count).padStart(6)}  ${reason}`);
  }

  const fallbackFired =
    (coverable === 0 ? 0 : outcomeResolved / coverable) <
    VOTING_DEFINITION_MIN_RESOLVED;
  console.log(
    `\n  the 95% rule: ${outcomeResolved}/${coverable} covered matches resolve to a side` +
      ` (${pct(outcomeResolved, coverable)})`,
  );
  console.log(
    `  → ${
      fallbackFired
        ? "FIRED — the CS@10 definition VOTES (spec §A.1's pre-registered fallback)"
        : "NOT fired — the vendor verdict votes, and no switch is permitted"
    }`,
  );
  console.log(
    `  Note the population is unchanged either way: the spec fixes it as «matches\n` +
      `  that carry both a RESOLVED LANE OUTCOME and a non-empty lead series», and the\n` +
      `  fallback swaps the BUCKETING RULE only, never the population.`,
  );

  let agree = 0;
  let comparable = 0;
  for (const row of rows) {
    if (row.csSide === undefined) continue;
    comparable += 1;
    if (row.laneSide === row.csSide) agree += 1;
  }
  console.log(
    `\n  the two definitions bucketed the same match ${comparable} time(s)` +
      ` and agree on ${agree} (${pct(agree, comparable)}).`,
  );

  // === windows and the placebo draw — both are bucketing-independent =======
  const placeboDraw = mulberry32(PLACEBO_SEED);
  const windowOf = new Map<number, FlipWindow>();
  const placeboOf = new Map<number, { start: number; end: number }>();
  /** Windows spanning the whole series: their placebo has nowhere to move to. */
  const placeboImmobile = new Set<number>();
  for (const row of rows) {
    const window = flipWindow(row.leads, FLIP_MIN_SWING);
    if (window === undefined) continue;
    windowOf.set(row.matchId, window);
    const length = window.endMinute - window.startMinute;
    const latestStart = Math.max(0, row.leads.length - 1 - length);
    if (latestStart === 0) placeboImmobile.add(row.matchId);
    const start = Math.round(placeboDraw() * latestStart);
    placeboOf.set(row.matchId, { start, end: start + length });
  }

  interface CellMetrics {
    matches: number;
    windowed: number;
    deathRate: number;
    pooledDeathRate: number;
    killRate: number;
    enemyHalfShare: number;
    placeboRate: number;
    windowMinutes: number;
    immobilePlacebos: number;
  }

  function measure(list: readonly Row[]): CellMetrics {
    const windowed = list.filter((row) => windowOf.has(row.matchId));
    const each = windowed.map((row) => {
      const window = windowOf.get(row.matchId)!;
      return metricsIn(row, window.startMinute, window.endMinute);
    });
    const placebo = windowed.map((row) => {
      const window = placeboOf.get(row.matchId)!;
      return metricsIn(row, window.start, window.end);
    });
    const deaths = each.reduce((sum, m) => sum + m.deaths, 0);
    const minutes = each.reduce((sum, m) => sum + m.minutes, 0);
    return {
      matches: list.length,
      windowed: windowed.length,
      deathRate: mean(each.map((m) => m.deathRate)),
      pooledDeathRate: minutes === 0 ? 0 : deaths / minutes,
      killRate: mean(each.map((m) => m.killRate)),
      enemyHalfShare:
        deaths === 0
          ? 0
          : each.reduce((sum, m) => sum + m.enemyHalfDeaths, 0) / deaths,
      placeboRate: mean(placebo.map((m) => m.deathRate)),
      windowMinutes: mean(each.map((m) => m.minutes)),
      immobilePlacebos: windowed.filter((row) =>
        placeboImmobile.has(row.matchId),
      ).length,
    };
  }

  type CellName = "T" | "C" | "T′" | "C′";
  const CELL_ROLE: Record<CellName, string> = {
    T: "treatment  — lane won, game LOST",
    C: "control    — lane won, game won",
    "T′": "mirror     — lane lost, game WON (printed, no vote)",
    "C′": "mirror ctl — lane lost, game lost (printed, no vote)",
  };

  interface DefinitionResult {
    treatment: CellMetrics;
    control: CellMetrics;
    mirror: CellMetrics;
    mirrorControl: CellMetrics;
    lift: number;
    placeboLift: number;
    tercilesAgreeing: number;
  }

  /**
   * Runs §A.1's four cells, §A.2's sweep and §A.3's tables for ONE bucketing
   * rule. Both rules are printed in full; `votes` only says which one §A.4
   * reads, so a reader can see the losing definition's numbers without any
   * possibility that the verdict was taken from whichever looked better.
   */
  function analyse(
    label: string,
    sideOf: (row: Row) => "won" | "lost" | undefined,
    votes: boolean,
  ): DefinitionResult {
    console.log(
      `\n=== ${votes ? "VOTING" : "PRINTED, DOES NOT VOTE"} — bucketed by ${label}\n`,
    );
    const cells = new Map<CellName, Row[]>([
      ["T", []],
      ["C", []],
      ["T′", []],
      ["C′", []],
    ]);
    for (const row of rows) {
      const side = sideOf(row);
      if (side === undefined) continue;
      const won = row.wonGame;
      cells
        .get(side === "won" ? (won ? "C" : "T") : won ? "T′" : "C′")!
        .push(row);
    }
    const covered = [...cells.values()].flat();

    console.log(`  cell   n      of ${rows.length}    role`);
    for (const [name, list] of cells) {
      console.log(
        `  ${name.padEnd(4)} ${String(list.length).padStart(5)}   ${pct(list.length, rows.length).padStart(6)}   ${CELL_ROLE[name]}`,
      );
    }
    console.log(
      `  unbucketed by this definition: ${rows.length - covered.length}`,
    );

    console.log(
      `\n  §A.2 flip-window sweep — ${FLIP_MIN_SWING} is the VOTING value, fixed before the run:`,
    );
    console.log(
      "    cell     n  " +
        SWING_SWEEP.map((s) => `≥${s}`.padStart(16)).join(""),
    );
    for (const [name, list] of cells) {
      const shares = SWING_SWEEP.map((swing) => {
        const withWindow = list.filter(
          (row) => flipWindow(row.leads, swing) !== undefined,
        ).length;
        const mark = swing === FLIP_MIN_SWING ? "*" : " ";
        return `${mark}${String(withWindow).padStart(5)} ${pct(withWindow, list.length).padStart(7)}  `;
      }).join("");
      console.log(
        `    ${name.padEnd(5)} ${String(list.length).padStart(5)}  ${shares}`,
      );
    }
    console.log(
      "    * = the voting value. The other two are a sensitivity MEASUREMENT, not a menu.",
    );

    const measured = new Map<CellName, CellMetrics>();
    for (const [name, list] of cells) measured.set(name, measure(list));

    console.log(`\n  §A.3 separability — every ratio carries its n:`);
    console.log(
      "    cell   cell n   windowed   deaths/min   pooled   kills/min   enemy half   placebo   window min   immobile placebos",
    );
    for (const name of ["T", "C", "T′", "C′"] as CellName[]) {
      const m = measured.get(name)!;
      console.log(
        `    ${name.padEnd(5)} ${String(m.matches).padStart(6)}   ${String(m.windowed).padStart(8)}   ` +
          `${m.deathRate.toFixed(3).padStart(10)}   ${m.pooledDeathRate.toFixed(3).padStart(6)}   ` +
          `${m.killRate.toFixed(3).padStart(9)}   ` +
          `${(halfMapUsable ? pct(Math.round(m.enemyHalfShare * 1000), 1000) : "DROPPED").padStart(10)}   ` +
          `${m.placeboRate.toFixed(3).padStart(7)}   ${m.windowMinutes.toFixed(1).padStart(10)}   ${String(m.immobilePlacebos).padStart(17)}`,
      );
    }

    const treatment = measured.get("T")!;
    const control = measured.get("C")!;
    const lift =
      control.deathRate === 0 ? NaN : treatment.deathRate / control.deathRate;
    const placeboLift =
      control.placeboRate === 0
        ? NaN
        : treatment.placeboRate / control.placeboRate;
    console.log(
      `\n    T/C lift on the voting metric  ${ratio(treatment.deathRate, control.deathRate)}` +
        `   (n ${treatment.matches} vs ${control.matches}; windowed ${treatment.windowed} vs ${control.windowed})`,
    );
    console.log(
      `    the SAME lift on the placebo   ${ratio(treatment.placeboRate, control.placeboRate)}` +
        `   — if it survives here, the finding is about how often the player dies in that game overall, and the flip window is decoration`,
    );

    // Control 1 — duration terciles over the covered population.
    const durations = covered
      .map((row) => row.durationSeconds)
      .sort((a, b) => a - b);
    const cut1 = percentile(durations, 1 / 3);
    const cut2 = percentile(durations, 2 / 3);
    const tercileOf = (row: Row): 0 | 1 | 2 =>
      row.durationSeconds <= cut1 ? 0 : row.durationSeconds <= cut2 ? 1 : 2;
    console.log(
      `\n    control 1 — duration terciles (cuts at ${formatMatchClock(cut1)} / ${formatMatchClock(cut2)}):`,
    );
    let tercilesAgreeing = 0;
    for (const tercile of [0, 1, 2] as const) {
      const t = measure(
        cells.get("T")!.filter((row) => tercileOf(row) === tercile),
      );
      const c = measure(
        cells.get("C")!.filter((row) => tercileOf(row) === tercile),
      );
      const cellLift = c.deathRate === 0 ? NaN : t.deathRate / c.deathRate;
      if (Number.isFinite(cellLift) && cellLift > 1) tercilesAgreeing += 1;
      console.log(
        `      tercile ${tercile + 1}   T ${t.deathRate.toFixed(3)} (n=${t.matches}, windowed ${t.windowed})` +
          `   C ${c.deathRate.toFixed(3)} (n=${c.matches}, windowed ${c.windowed})` +
          `   lift ${ratio(t.deathRate, c.deathRate)}`,
      );
    }

    // Control 2 — bracket. Rank-tier based, never MMR-based: no public API
    // carries a per-match MMR, and this is the match's AVERAGE rank.
    console.log(
      `\n    control 2 — bracket (match average rank tier; strata under n=${MIN_BRACKET_ROWS} are printed, NOT read):`,
    );
    const brackets = [
      ...new Set(
        covered
          .map((row) => row.bracket)
          .filter((b): b is Bracket => b !== undefined),
      ),
    ].sort();
    for (const bracket of brackets) {
      const t = measure(
        cells.get("T")!.filter((row) => row.bracket === bracket),
      );
      const c = measure(
        cells.get("C")!.filter((row) => row.bracket === bracket),
      );
      const thin = t.matches < MIN_BRACKET_ROWS || c.matches < MIN_BRACKET_ROWS;
      console.log(
        `      ${bracket.padEnd(10)} T ${t.deathRate.toFixed(3)} (n=${t.matches})` +
          `   C ${c.deathRate.toFixed(3)} (n=${c.matches})   lift ${ratio(t.deathRate, c.deathRate)}` +
          (thin ? `   — printed, not read (n < ${MIN_BRACKET_ROWS})` : ""),
      );
    }
    const noBracket = covered.filter((row) => row.bracket === undefined).length;
    console.log(
      `      (no rank on record: ${noBracket} covered match(es) carry no bracket)`,
    );

    return {
      treatment,
      control,
      mirror: measured.get("T′")!,
      mirrorControl: measured.get("C′")!,
      lift,
      placeboLift,
      tercilesAgreeing,
    };
  }

  const VENDOR_LABEL = "the vendor's lane outcome (§A.1 step 2)";
  const CS_LABEL = `cs@10 vs the lane opponent at MIN_LANE_CS_GAP=${MIN_LANE_CS_GAP}`;
  const vendorSide = (row: Row): "won" | "lost" | undefined => row.laneSide;
  const csSide = (row: Row): "won" | "lost" | undefined => row.csSide;

  // The voting definition runs FIRST and the other one after it, so nothing in
  // the output order suggests the verdict was picked from two candidates.
  const voting = fallbackFired
    ? analyse(CS_LABEL, csSide, true)
    : analyse(VENDOR_LABEL, vendorSide, true);
  if (fallbackFired) analyse(VENDOR_LABEL, vendorSide, false);
  else analyse(CS_LABEL, csSide, false);

  // === §A.4 ================================================================
  const { treatment: T, control: C, lift, placeboLift } = voting;
  const enoughSample =
    T.matches >= MIN_CELL_MATCHES && C.matches >= MIN_CELL_MATCHES;
  const liftClears = Number.isFinite(lift) && lift >= LIFT_MIN;
  const tercilesClear = voting.tercilesAgreeing >= MIN_TERCILES_AGREEING;
  const placeboClears =
    !Number.isFinite(placeboLift) || placeboLift < PLACEBO_LIFT_MAX;

  console.log(`\n=== §A.4 THE PRE-REGISTERED RULES\n`);
  console.log(
    `  read off the VOTING definition only — ${fallbackFired ? CS_LABEL : VENDOR_LABEL}\n`,
  );
  console.log(
    "  | rule                                | needs        | measured |",
  );
  console.log(
    "  | ----------------------------------- | ------------ | -------- |",
  );
  const bar = (name: string, needs: string, measuredValue: string): void =>
    console.log(
      `  | ${name.padEnd(35)} | ${needs.padEnd(12)} | ${measuredValue.padEnd(8)} |`,
    );
  bar(
    "deaths-in-window lift T vs C",
    `≥ ${LIFT_MIN.toFixed(1)}×`,
    Number.isFinite(lift) ? `${lift.toFixed(2)}×` : "n/a",
  );
  bar("n in T", `≥ ${MIN_CELL_MATCHES}`, String(T.matches));
  bar("n in C", `≥ ${MIN_CELL_MATCHES}`, String(C.matches));
  bar(
    "terciles keeping the lift's sign",
    `≥ ${MIN_TERCILES_AGREEING} of 3`,
    `${voting.tercilesAgreeing} of 3`,
  );
  bar(
    "placebo-window lift",
    `< ${PLACEBO_LIFT_MAX}×`,
    Number.isFinite(placeboLift) ? `${placeboLift.toFixed(2)}×` : "n/a",
  );

  const outcome = !enoughSample
    ? "(iii)"
    : liftClears && tercilesClear && placeboClears
      ? "(i)"
      : "(ii)";
  console.log(`\n  RULE FIRED: ${outcome}`);
  if (outcome === "(i)") {
    console.log(
      "  SEPARABLE — the direction lives. §B is written: ONE observation insight,\n" +
        "  behind the ordinary gates.",
    );
  } else if (outcome === "(ii)") {
    console.log(
      "  NOT SEPARABLE — the direction is recorded dead. Nothing ships. A lift of\n" +
        "  1.4× is a (ii), not a near miss to be rescued; a pooled 1.6× that is\n" +
        "  negative in every tercile is a (ii) as well, because that is Simpson's\n" +
        "  paradox wearing a headline. The closure note goes to EVENT-SOURCES and to\n" +
        "  the thickness line in BACKLOG, and no follow-up on this framing is licensed.",
    );
  } else {
    console.log(
      `  NOT MEASURABLE on this population — a cell is below n=${MIN_CELL_MATCHES} after §A.1.\n` +
        "  This is a COVERAGE fact, not a negative result: the only licensed follow-up\n" +
        "  is more covered matches, never a lower bar.",
    );
  }

  const { mirror, mirrorControl } = voting;
  const mirrorLift =
    mirrorControl.deathRate === 0
      ? NaN
      : mirror.deathRate / mirrorControl.deathRate;
  console.log(
    `\n  the mirror pair, under the same bars — and it CANNOT rescue a (ii):\n` +
      `    T′/C′ lift ${ratio(mirror.deathRate, mirrorControl.deathRate)}` +
      ` (n ${mirror.matches} vs ${mirrorControl.matches})` +
      `   n≥${MIN_CELL_MATCHES}: ${mirror.matches >= MIN_CELL_MATCHES && mirrorControl.matches >= MIN_CELL_MATCHES ? "yes" : "no"}` +
      `   ${Number.isFinite(mirrorLift) && mirrorLift >= LIFT_MIN ? "clears" : "below"} ${LIFT_MIN}×`,
  );
  console.log(
    "    Q1 (founder, 2026-08-13): the mirror is PRINTED and gets NO vote. If it\n" +
      "    alone clears every bar, that licenses a FOLLOW-UP spec with its own gates.",
  );

  console.log(`\n=== §C WHAT MAY BE SAID OF THIS TABLE\n`);
  console.log(
    "  · T is defined partly by its OUTCOME, and a player dies more in games they\n" +
      "    lose by base rate alone. That is the entire reason the control is «won lane\n" +
      "    + WON game» rather than the corpus average, and the entire reason the\n" +
      "    placebo window exists.",
  );
  console.log(
    "  · Whether a match HAS a flip window is itself not independent of the outcome\n" +
      "    that defines the cell — read the windowed column beside every rate before\n" +
      "    reading the rate.",
  );
  console.log(
    "  · Regression to the mean and matchmaking's pull to 50% fake causal stories in\n" +
      "    exactly this shape (an extreme early state followed by a reversal), and\n" +
      "    extreme windows exist in pure noise.",
  );
  console.log(
    `  · The population is ONE account (${account}) across ~21 patches — ADR-0017's\n` +
      "    own-history axis. A conclusion from it is about this player's games, not\n" +
      "    about Dota.",
  );
  console.log(
    "  · Correlate, never cause. «Ці смерті програли гру» is not admissible, and\n" +
      "    neither is its polite form.",
  );
  console.log(
    "  · No bar above may be re-read, swept, widened or re-derived now that the\n" +
      "    numbers exist. A bar that looks wrong in hindsight is a spec change with\n" +
      "    the founder's name on it, written before a second run.\n",
  );
} finally {
  // The house pattern: close the pool or the process hangs after the last line
  // prints, which reads as a stuck run.
  await db.$client.end();
}
