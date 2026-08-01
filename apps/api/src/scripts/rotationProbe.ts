import { parseArgs } from "node:util";

import {
  assignedLane,
  findDeadMapDeaths,
  formatMatchClock,
  heroName,
  lastKnownAt,
  LANING_END_SECONDS,
  MAP_COORD_MAX,
  MAP_COORD_MIN,
  OBSERVER_LIFETIME_SECONDS,
  ROTATION_CUTOFF_SECONDS,
  type Match,
  type MatchPlayback,
  type PositionSample,
  type Role,
} from "@dotacoach/core";
import { mapStratzMatch, mapStratzPlayback } from "@dotacoach/dota-client";
import { eq } from "drizzle-orm";

import { createDb } from "../db";
import { corpusLabels, matches, matchPlayback } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * Rotation/region calibration probe (wave 10, pre-spec). Two questions, both
 * answered over every corpus match with captured playback — 0 vendor calls,
 * reads the `matches` cache and `match_playback` only:
 *
 * 1. Is a simple region geometry (corner bases, diagonal mid, edge lanes,
 *    jungles) TRUE on this data? Validated by agreement: the share of core
 *    players' minute-2..8 position samples that classify into the corridor of
 *    their `assignedLane` — high agreement validates the geometry AND the
 *    role-derived lane table together. Beware: agreement alone is monotone in
 *    corridor width, so the table also prints where the samples land when
 *    they miss (other lane / jungle / base) — the pick is the knee, not the
 *    max.
 *
 * 2. How often would a rotation-death trigger fire, per candidate threshold
 *    combo? A candidate death = killer known, the killer's latest maximal
 *    same-region run before the kill sits in a LANE region ≠ the kill's
 *    region with dwell ≥ D, ended ≤ T seconds before the kill, and the
 *    killer never touched their OWN base in between (the base clause is what
 *    separates a rotation from a fountain walk-back / respawn — the
 *    SPEC-0028 confound).
 *
 * The geometry here is a parameterized sweep COPY — core's regions.ts will
 * cite this probe's output the way deadMapDeath.ts cites deadMapProbe.
 */

const FOUNDER_STEAM32 = 1_088_267_496;
const W = MAP_COORD_MAX - MAP_COORD_MIN; // 136 — occupied band, measured (SPEC-0021)

// Reference combo used by every non-sweep table; update after reading the
// sweep tables and re-run — spec numbers must come from a run where REF
// equals the pick. The PICKED values ship in core's `regions.ts` /
// `rotationDeath.ts`; this file keeps a parameterized COPY on purpose — it
// is the sweep harness those constants' calibration comments cite, so it
// must be able to run values the shipped code refuses.
const REF = { laneWidth: 28, midHalf: 18, baseDepth: 40 };
const REF_DWELL = 30;
const REF_TRAVEL = 60;
const REF_CUTOFF = ROTATION_CUTOFF_SECONDS;
/** Min distance from the killer's departure point to the kill — kills the
 * boundary-flicker false positive (a "rotation" of 4 s across a corridor
 * line is not a rotation). */
const REF_APPROACH = 25;
/** Max distance killer→victim AT the kill — kills the global-ult false
 * positive (Zeus/Spectre "rotations" where the killer never moved: travel
 * 2–4 s with a 60+ unit approach is teleport-or-spell, not a rotation). A
 * real rotation ends next to the victim. */
const REF_PROXIMITY = 15;
/** Min absence: departure at the kill instant (Spectre Reality — travel 2 s)
 * makes «покинув лінію» technically true but gives the victim no observable
 * window, so the lesson would be dishonest. TP ganks (travel 10–13 s) stay. */
const REF_TRAVEL_MIN = 5;

const args = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: { account: { type: "string" } },
});
const account = Number(args.values.account ?? FOUNDER_STEAM32);

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}
const db = createDb(env.DATABASE_URL);

type Region =
  | "top"
  | "mid"
  | "bottom"
  | "radiant_jungle"
  | "dire_jungle"
  | "radiant_base"
  | "dire_base";
type Lane = "top" | "mid" | "bottom";
interface Geometry {
  laneWidth: number;
  midHalf: number;
  baseDepth: number;
}

const isLane = (r: Region): r is Lane =>
  r === "top" || r === "mid" || r === "bottom";

/** Candidate geometry: u/v are grid units from the SW (Radiant) corner of the
 * occupied band; y grows north, mid is the main diagonal u≈v, bases are the
 * SW/NE corners, top hugs the west+north edges, bottom the south+east. */
function regionAt(g: Geometry, x: number, y: number): Region {
  const u = Math.min(MAP_COORD_MAX, Math.max(MAP_COORD_MIN, x)) - MAP_COORD_MIN;
  const v = Math.min(MAP_COORD_MAX, Math.max(MAP_COORD_MIN, y)) - MAP_COORD_MIN;
  if (u + v <= g.baseDepth) return "radiant_base";
  if (2 * W - u - v <= g.baseDepth) return "dire_base";
  if (Math.abs(u - v) <= g.midHalf) return "mid";
  if (v > u && Math.min(u, W - v) <= g.laneWidth) return "top";
  if (u > v && Math.min(v, W - u) <= g.laneWidth) return "bottom";
  return u + v < W ? "radiant_jungle" : "dire_jungle";
}

const ownBase = (isRadiant: boolean): Region =>
  isRadiant ? "radiant_base" : "dire_base";

const dist = (
  a: { x: number; y: number },
  b: { x: number; y: number },
): number => Math.hypot(a.x - b.x, a.y - b.y);

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return NaN;
  const index = Math.min(
    sorted.length - 1,
    Math.floor((p / 100) * sorted.length),
  );
  return sorted[index]!;
}

const summarize = (values: number[]): string => {
  const sorted = [...values].sort((a, b) => a - b);
  return `n=${sorted.length}  p25=${percentile(sorted, 25).toFixed(1)}  p50=${percentile(sorted, 50).toFixed(1)}  p75=${percentile(sorted, 75).toFixed(1)}  p90=${percentile(sorted, 90).toFixed(1)}`;
};

const pct = (part: number, whole: number): string =>
  whole === 0 ? "—" : `${((part / whole) * 100).toFixed(1)}%`;

interface Run {
  region: Region;
  startT: number;
  endT: number;
  count: number;
}

/** A hero standing at a region boundary flickers between regions sample to
 * sample, shredding dwell runs — so short excursions bounded by the SAME
 * region on both sides are absorbed into it. This is candidate detector
 * semantics, so the probe measures it, not the raw compression. */
const FLICKER_MERGE_SECONDS = 12;

function regionRuns(
  g: Geometry,
  positions: readonly PositionSample[],
  untilT: number,
  mergeSeconds: number = FLICKER_MERGE_SECONDS,
): Run[] {
  const runs: Run[] = [];
  for (const s of positions) {
    if (s.timeSeconds > untilT) break;
    const region = regionAt(g, s.x, s.y);
    const last = runs[runs.length - 1];
    if (last !== undefined && last.region === region) {
      last.endT = s.timeSeconds;
      last.count += 1;
    } else {
      runs.push({
        region,
        startT: s.timeSeconds,
        endT: s.timeSeconds,
        count: 1,
      });
    }
  }
  // Merge flickers until stable.
  let merged = true;
  while (merged) {
    merged = false;
    for (let i = 1; i < runs.length - 1; i++) {
      const mid = runs[i]!;
      const prev = runs[i - 1]!;
      const next = runs[i + 1]!;
      if (mid.endT - mid.startT < mergeSeconds && prev.region === next.region) {
        prev.endT = next.endT;
        prev.count += mid.count + next.count;
        runs.splice(i, 2);
        merged = true;
        i -= 1;
      }
    }
  }
  return runs;
}

/** Longest run in the player's own lane inside [fromT, toT] — the direct
 * measure of "can a laning dwell form", which aggregate agreement is not:
 * a laner correctly classified 85% of the time but flickering forms no run. */
function longestOwnLaneRun(
  g: Geometry,
  positions: readonly PositionSample[],
  lane: Lane,
  fromT: number,
  toT: number,
): number {
  const inWindow = positions.filter(
    (s) => s.timeSeconds >= fromT && s.timeSeconds <= toT,
  );
  let longest = 0;
  for (const r of regionRuns(g, inWindow, toT)) {
    if (r.region === lane) longest = Math.max(longest, r.endT - r.startT);
  }
  return longest;
}

interface SourceRun {
  srcRegion: Lane;
  departedAt: number;
  dwell: number;
  travel: number;
  baseTouched: boolean;
}

/** Scan the killer's runs backward from the kill for the latest lane dwell.
 * Transit runs (short dwell / single sample) are skipped; the killer's own
 * base in [T0, t] is REPORTED, not filtered — table 4 measures the clause. */
function findSourceRun(
  runs: readonly Run[],
  killRegion: Region,
  killerBase: Region,
  t: number,
  dwellMin: number,
  travelMax: number,
): SourceRun | undefined {
  for (let i = runs.length - 1; i >= 0; i--) {
    const r = runs[i]!;
    const travel = t - r.endT;
    if (travel > travelMax) break;
    if (!isLane(r.region) || r.region === killRegion) continue;
    const dwell = r.endT - r.startT;
    if (dwell < dwellMin || r.count < 2) continue;
    return {
      srcRegion: r.region,
      departedAt: r.endT,
      dwell,
      travel,
      baseTouched: runs
        .slice(i + 1)
        .some((later) => later.region === killerBase),
    };
  }
  return undefined;
}

interface DeathRow {
  matchId: number;
  timeSeconds: number;
  killerId: number;
  killerName: string;
  killerRole?: Role;
  /** Runs of the killer's trail at REF geometry, up to the kill. */
  runs: Run[];
  killerPositions: readonly PositionSample[];
  killerAt: { x: number; y: number };
  victimAt: { x: number; y: number };
  killRegion: Region;
  killerBase: Region;
  dark: boolean;
  deadMap: boolean;
  nearestAlly?: number;
}

interface CoreSample {
  lane: Lane;
  role: Role;
  isRadiant: boolean;
  x: number;
  y: number;
}

/** One core laner in one match — the unit of the longest-run metric. */
interface CoreLaner {
  lane: Lane;
  role: Role;
  positions: readonly PositionSample[];
}

/** 14×14 ASCII heatmap of the occupied band, printed north-up — the raw
 * answer to "where do lanes actually sit in this grid". */
function heatmap(samples: readonly { x: number; y: number }[]): string[] {
  const BINS = 14;
  const counts = Array.from({ length: BINS }, () =>
    new Array<number>(BINS).fill(0),
  );
  for (const s of samples) {
    const u = Math.min(W, Math.max(0, s.x - MAP_COORD_MIN));
    const v = Math.min(W, Math.max(0, s.y - MAP_COORD_MIN));
    const bu = Math.min(BINS - 1, Math.floor((u / W) * BINS));
    const bv = Math.min(BINS - 1, Math.floor((v / W) * BINS));
    const row = counts[bv]!;
    row[bu] = (row[bu] ?? 0) + 1;
  }
  const max = Math.max(...counts.flat(), 1);
  const glyph = (c: number): string => {
    if (c === 0) return "·";
    const share = c / max;
    if (share < 0.05) return "░";
    if (share < 0.2) return "▒";
    if (share < 0.5) return "▓";
    return "█";
  };
  return [...counts].reverse().map((row) => row.map(glyph).join(""));
}

try {
  const cohort = `account:${account}`;
  const rows = await db
    .select({
      matchId: corpusLabels.matchId,
      raw: matches.raw,
      playbackRaw: matchPlayback.raw,
    })
    .from(corpusLabels)
    .innerJoin(matches, eq(matches.matchId, corpusLabels.matchId))
    .innerJoin(matchPlayback, eq(matchPlayback.matchId, corpusLabels.matchId))
    .where(eq(corpusLabels.cohort, cohort));
  console.log(`${rows.length} corpus matches with playback in ${cohort}\n`);

  const coreSamples: CoreSample[] = [];
  const coreLaners: CoreLaner[] = [];
  const midGameCores: CoreLaner[] = [];
  const deaths: DeathRow[] = [];
  const laningDeathCounts = new Map<number, number>();
  let usableMatches = 0;
  let preHorn = 0;
  let noKiller = 0;
  let noPositions = 0;

  for (const row of rows) {
    let match: Match;
    let playback: MatchPlayback;
    try {
      match = mapStratzMatch(row.raw);
      playback = mapStratzPlayback(row.playbackRaw);
    } catch {
      continue;
    }
    const self = match.players.find((p) => p.steamAccountId === account);
    if (self?.deathEvents === undefined) continue;
    usableMatches += 1;

    const byHero = new Map(playback.players.map((p) => [p.heroId, p]));
    const selfPlayback = byHero.get(self.heroId);

    // Geometry-validation samples: every core on both teams, minutes 2..8.
    for (const player of match.players) {
      const role = player.role;
      if (role !== "pos1" && role !== "pos2" && role !== "pos3") continue;
      const lane = assignedLane(role, player.isRadiant);
      if (lane === undefined) continue;
      const positions = byHero.get(player.heroId)?.positions ?? [];
      const inWindow = positions.filter(
        (s) => s.timeSeconds >= 120 && s.timeSeconds <= 480,
      );
      for (const s of inWindow) {
        coreSamples.push({
          lane,
          role,
          isRadiant: player.isRadiant,
          x: s.x,
          y: s.y,
        });
      }
      if (inWindow.length > 0)
        coreLaners.push({ lane, role, positions: inWindow });
      const midGame = positions.filter(
        (s) => s.timeSeconds >= 720 && s.timeSeconds <= 1200,
      );
      if (midGame.length > 0)
        midGameCores.push({ lane, role, positions: midGame });
    }

    // Ward state: the SPEC-0025 all-or-nothing rule, same as deadMapProbe.
    const teamPlayers = match.players.filter(
      (p) => p.isRadiant === self.isRadiant,
    );
    const wardDataComplete = teamPlayers.every(
      (p) => p.wardEvents !== undefined,
    );
    const observerTimes = teamPlayers
      .flatMap((p) =>
        (p.wardEvents ?? [])
          .filter((w) => w.kind === "observer")
          .map((w) => w.timeSeconds),
      )
      .sort((a, b) => a - b);

    // Dead-map deaths from the SHIPPED finder — the overlap table must use
    // the real thing, not a re-derivation that could drift.
    const deadMapTimes = new Set(
      (
        findDeadMapDeaths({
          playback,
          viewer: { steamAccountId: account },
          deathEvents: self.deathEvents,
          teamObserverTimes: wardDataComplete ? observerTimes : undefined,
        }) ?? []
      ).map((d) => d.timeSeconds),
    );

    const allies = playback.players.filter(
      (p) => p.isRadiant === self.isRadiant && p.heroId !== self.heroId,
    );

    laningDeathCounts.set(
      row.matchId,
      self.deathEvents.filter((d) => d.timeSeconds <= LANING_END_SECONDS)
        .length,
    );

    for (const death of self.deathEvents) {
      const t = death.timeSeconds;
      if (t < 60) {
        preHorn += 1;
        continue;
      }
      const killerId = death.killerHeroId;
      if (killerId === undefined) {
        noKiller += 1;
        continue;
      }
      const killer = byHero.get(killerId);
      const victimAtT =
        selfPlayback?.positions && lastKnownAt(selfPlayback.positions, t);
      const killerAtT = killer?.positions && lastKnownAt(killer.positions, t);
      if (
        killer?.positions === undefined ||
        victimAtT === undefined ||
        killerAtT === undefined
      ) {
        noPositions += 1;
        continue;
      }

      const allyDistances = allies
        .map((a) => a.positions && lastKnownAt(a.positions, t))
        .filter((p): p is { x: number; y: number } => p !== undefined)
        .map((p) => dist(p, victimAtT));

      deaths.push({
        matchId: row.matchId,
        timeSeconds: t,
        killerId,
        killerName: heroName(killerId),
        killerRole: match.players.find((p) => p.heroId === killerId)?.role,
        runs: regionRuns(REF, killer.positions, t),
        killerPositions: killer.positions,
        killerAt: killerAtT,
        victimAt: victimAtT,
        killRegion: regionAt(REF, victimAtT.x, victimAtT.y),
        killerBase: ownBase(killer.isRadiant),
        dark:
          wardDataComplete &&
          !observerTimes.some(
            (w) => w <= t && w + OBSERVER_LIFETIME_SECONDS > t,
          ),
        deadMap: deadMapTimes.has(t),
        nearestAlly:
          allyDistances.length === allies.length
            ? Math.min(...allyDistances)
            : undefined,
      });
    }
  }

  console.log(
    `${usableMatches} usable; ${deaths.length} hero-kill deaths probed ` +
      `(skipped: ${preHorn} pre-1:00, ${noKiller} no killer, ${noPositions} no positions)\n`,
  );

  // ---- Table 1b: where do laners actually stand? ------------------------
  const heatGroups: {
    label: string;
    expect: string;
    filter: (s: CoreSample) => boolean;
  }[] = [
    {
      label: "pos2 (both sides)",
      expect: "mid",
      filter: (s) => s.role === "pos2",
    },
    {
      label: "pos1 radiant",
      expect: "bottom",
      filter: (s) => s.role === "pos1" && s.isRadiant,
    },
    {
      label: "pos1 dire",
      expect: "top",
      filter: (s) => s.role === "pos1" && !s.isRadiant,
    },
    {
      label: "pos3 radiant",
      expect: "top",
      filter: (s) => s.role === "pos3" && s.isRadiant,
    },
    {
      label: "pos3 dire",
      expect: "bottom",
      filter: (s) => s.role === "pos3" && !s.isRadiant,
    },
  ];
  for (const group of heatGroups) {
    const samples = coreSamples.filter(group.filter);
    console.log(
      `\nHeatmap ${group.label} — expected ${group.expect} (north up, ${samples.length} samples):`,
    );
    for (const line of heatmap(samples)) console.log(`  ${line}`);
  }
  console.log("");

  // ---- Table 2: geometry validation sweep -------------------------------
  // Two metrics per combo: sample agreement (secondary — monotone in width),
  // and the p25/p50 of each laner's LONGEST own-lane run in minutes 2..8 —
  // the direct measure of whether a laning dwell can form (flicker shreds
  // runs that aggregate agreement cannot see).
  console.log(
    `Geometry sweep — cores minutes 2..8: ${coreSamples.length} samples, ${coreLaners.length} laner-matches:`,
  );
  console.log(
    "  lane/mid/base   own-lane  other  jungle   base   | longest own-lane run p25/p50/p75 (s)",
  );
  for (const laneWidth of [20, 24, 28, 32]) {
    for (const midHalf of [14, 18, 22]) {
      for (const baseDepth of [30, 40, 50]) {
        const g = { laneWidth, midHalf, baseDepth };
        let own = 0;
        let other = 0;
        let jungle = 0;
        let base = 0;
        for (const s of coreSamples) {
          const region = regionAt(g, s.x, s.y);
          if (region === s.lane) own += 1;
          else if (isLane(region)) other += 1;
          else if (region === "radiant_base" || region === "dire_base")
            base += 1;
          else jungle += 1;
        }
        const n = coreSamples.length;
        const runs = coreLaners
          .map((l) => longestOwnLaneRun(g, l.positions, l.lane, 120, 480))
          .sort((a, b) => a - b);
        console.log(
          `  ${String(laneWidth).padStart(2)}/${String(midHalf).padStart(2)}/${String(baseDepth).padStart(2)}        ` +
            `${pct(own, n).padStart(6)}  ${pct(other, n).padStart(5)}  ${pct(jungle, n).padStart(6)}  ${pct(base, n).padStart(5)}  | ` +
            `${percentile(runs, 25).toFixed(0)}/${percentile(runs, 50).toFixed(0)}/${percentile(runs, 75).toFixed(0)}`,
        );
      }
    }
  }

  // Flicker-merge sweep at REF geometry — justifies FLICKER_MERGE_SECONDS:
  // merge 0 shows what boundary flicker does to raw runs.
  console.log(
    `\nFlicker-merge sweep at ${REF.laneWidth}/${REF.midHalf}/${REF.baseDepth} (longest own-lane run p25/p50/p75):`,
  );
  for (const merge of [0, 8, 12, 16]) {
    const runs = coreLaners
      .map((l) => {
        const inWindow = l.positions;
        let longest = 0;
        for (const r of regionRuns(REF, inWindow, 480, merge)) {
          if (r.region === l.lane)
            longest = Math.max(longest, r.endT - r.startT);
        }
        return longest;
      })
      .sort((a, b) => a - b);
    console.log(
      `  merge=${merge}s: ${percentile(runs, 25).toFixed(0)}/${percentile(runs, 50).toFixed(0)}/${percentile(runs, 75).toFixed(0)}`,
    );
  }

  // Mid-game cross-check: cores minutes 12..20 spend real time jungling —
  // if their samples still read overwhelmingly "lane", the corridors are
  // over-wide (laning agreement alone cannot show that).
  console.log(
    "\nMid-game (12..20 min) core sample regions — over-coverage check:",
  );
  for (const g of [
    { laneWidth: 24, midHalf: 14, baseDepth: 40 },
    REF,
    { laneWidth: 32, midHalf: 22, baseDepth: 40 },
  ]) {
    let lane = 0;
    let jungle = 0;
    let base = 0;
    let n = 0;
    for (const laner of midGameCores) {
      for (const s of laner.positions) {
        const region = regionAt(g, s.x, s.y);
        n += 1;
        if (isLane(region)) lane += 1;
        else if (region === "radiant_base" || region === "dire_base") base += 1;
        else jungle += 1;
      }
    }
    console.log(
      `  ${g.laneWidth}/${g.midHalf}/${g.baseDepth}: lane ${pct(lane, n)}, jungle ${pct(jungle, n)}, base ${pct(base, n)} of ${n}`,
    );
  }

  // Per-role breakdown at a shortlist — sanity: pos2 should live in mid,
  // pos1/pos3 in their side lanes, and dwell runs should form for ALL of
  // them, not just mid.
  for (const g of [
    { laneWidth: 24, midHalf: 14, baseDepth: 40 },
    REF,
    { laneWidth: 32, midHalf: 22, baseDepth: 40 },
  ]) {
    console.log(
      `\nPer-role at ${g.laneWidth}/${g.midHalf}/${g.baseDepth} (agreement | median longest run):`,
    );
    for (const role of ["pos1", "pos2", "pos3"] as const) {
      const samples = coreSamples.filter((s) => s.role === role);
      const own = samples.filter(
        (s) => regionAt(g, s.x, s.y) === s.lane,
      ).length;
      const runs = coreLaners
        .filter((l) => l.role === role)
        .map((l) => longestOwnLaneRun(g, l.positions, l.lane, 120, 480))
        .sort((a, b) => a - b);
      console.log(
        `  ${role}: ${pct(own, samples.length)} of ${samples.length} | ${percentile(runs, 50).toFixed(0)}s`,
      );
    }
  }

  // ---- Table 3: rotation-death trigger sweep (at REF geometry) ----------
  const approachOf = (d: DeathRow, src: SourceRun): number => {
    const from = lastKnownAt(d.killerPositions, src.departedAt);
    return from === undefined ? 0 : dist(from, d.victimAt);
  };
  const matchesWithPlayback = new Set(deaths.map((d) => d.matchId)).size;
  console.log(
    `\nRotation-death sweep at REF geometry ${REF.laneWidth}/${REF.midHalf}/${REF.baseDepth}, approach≥${REF_APPROACH} ` +
      `(deaths / matches ≥1 / ≥2 of ${matchesWithPlayback}):`,
  );
  for (const cutoff of [LANING_END_SECONDS, ROTATION_CUTOFF_SECONDS]) {
    for (const dwellMin of [20, 30, 45]) {
      for (const travelMax of [30, 45, 60, 90]) {
        const hits = deaths.filter((d) => {
          if (d.timeSeconds > cutoff) return false;
          const src = findSourceRun(
            d.runs,
            d.killRegion,
            d.killerBase,
            d.timeSeconds,
            dwellMin,
            travelMax,
          );
          return (
            src !== undefined &&
            !src.baseTouched &&
            approachOf(d, src) >= REF_APPROACH &&
            dist(d.killerAt, d.victimAt) <= REF_PROXIMITY
          );
        });
        const perMatch = new Map<number, number>();
        for (const d of hits)
          perMatch.set(d.matchId, (perMatch.get(d.matchId) ?? 0) + 1);
        const one = perMatch.size;
        const two = [...perMatch.values()].filter((n) => n >= 2).length;
        console.log(
          `  ≤${cutoff}s dwell≥${dwellMin} travel≤${travelMax}: ${String(hits.length).padStart(3)} deaths, ` +
            `≥1: ${one}/${matchesWithPlayback} (${pct(one, matchesWithPlayback)}), ≥2: ${two} (${pct(two, matchesWithPlayback)})`,
        );
      }
    }
  }

  // Candidates at the reference trigger — every non-sweep table below uses
  // these.
  const evaluated = deaths
    .filter((d) => d.timeSeconds <= REF_CUTOFF)
    .map((d) => ({
      death: d,
      src: findSourceRun(
        d.runs,
        d.killRegion,
        d.killerBase,
        d.timeSeconds,
        REF_DWELL,
        REF_TRAVEL,
      ),
    }))
    .filter(
      (e): e is { death: DeathRow; src: SourceRun } => e.src !== undefined,
    );
  const candidates = evaluated.filter(
    (e) =>
      !e.src.baseTouched &&
      e.src.travel >= REF_TRAVEL_MIN &&
      approachOf(e.death, e.src) >= REF_APPROACH &&
      dist(e.death.killerAt, e.death.victimAt) <= REF_PROXIMITY,
  );
  const candidateMatches = new Set(candidates.map((e) => e.death.matchId));

  // ---- Table 3d: min-absence sensitivity (the instant-teleport filter) --
  console.log(
    `\nMin-absence clause (travel ≥ M, dwell≥${REF_DWELL} travel≤${REF_TRAVEL} ≤${REF_CUTOFF}s, approach≥${REF_APPROACH}, prox≤${REF_PROXIMITY}):`,
  );
  for (const m of [0, 5, 10]) {
    const hits = evaluated.filter(
      (e) =>
        !e.src.baseTouched &&
        e.src.travel >= m &&
        approachOf(e.death, e.src) >= REF_APPROACH &&
        dist(e.death.killerAt, e.death.victimAt) <= REF_PROXIMITY,
    );
    const inMatches = new Set(hits.map((e) => e.death.matchId)).size;
    console.log(
      `  ≥${m}s: ${hits.length} deaths, ${inMatches}/${matchesWithPlayback} matches (${pct(inMatches, matchesWithPlayback)})`,
    );
  }

  // ---- Table 3b: approach-clause sensitivity ----------------------------
  console.log(
    `\nApproach clause at REF trigger (departure→kill distance ≥ A, dwell≥${REF_DWELL} travel≤${REF_TRAVEL} ≤${REF_CUTOFF}s, prox≤${REF_PROXIMITY}):`,
  );
  for (const a of [0, 20, 25, 30, 40]) {
    const hits = evaluated.filter(
      (e) =>
        !e.src.baseTouched &&
        approachOf(e.death, e.src) >= a &&
        dist(e.death.killerAt, e.death.victimAt) <= REF_PROXIMITY,
    );
    const inMatches = new Set(hits.map((e) => e.death.matchId)).size;
    console.log(
      `  ≥${a}: ${hits.length} deaths, ${inMatches}/${matchesWithPlayback} matches (${pct(inMatches, matchesWithPlayback)})`,
    );
  }

  // ---- Table 3c: kill-proximity sensitivity (the global-ult filter) -----
  console.log(
    `\nKill-proximity clause (killer→victim distance at t ≤ P, dwell≥${REF_DWELL} travel≤${REF_TRAVEL} ≤${REF_CUTOFF}s, approach≥${REF_APPROACH}):`,
  );
  for (const p of [Infinity, 20, 15, 10]) {
    const hits = evaluated.filter(
      (e) =>
        !e.src.baseTouched &&
        approachOf(e.death, e.src) >= REF_APPROACH &&
        dist(e.death.killerAt, e.death.victimAt) <= p,
    );
    const inMatches = new Set(hits.map((e) => e.death.matchId)).size;
    console.log(
      `  ≤${p}: ${hits.length} deaths, ${inMatches}/${matchesWithPlayback} matches (${pct(inMatches, matchesWithPlayback)})`,
    );
  }

  // ---- Table 4: what the base clause removes (walk-backs / respawns) ----
  console.log(
    `\nBase clause at dwell≥${REF_DWELL} cutoff≤${REF_CUTOFF} (candidates removed by "killer touched own base in [T0, t]"):`,
  );
  for (const travelMax of [30, 45, 60, 90]) {
    const all = deaths
      .filter((d) => d.timeSeconds <= REF_CUTOFF)
      .map((d) =>
        findSourceRun(
          d.runs,
          d.killRegion,
          d.killerBase,
          d.timeSeconds,
          REF_DWELL,
          travelMax,
        ),
      )
      .filter((s): s is SourceRun => s !== undefined);
    const removed = all.filter((s) => s.baseTouched).length;
    console.log(
      `  travel≤${travelMax}: ${removed}/${all.length} source-run hits removed (${pct(removed, all.length)})`,
    );
  }

  // ---- Table 5: overlap with shipped detectors --------------------------
  const alsoDeadMap = candidates.filter((e) => e.death.deadMap);
  const laningCoFire = [...candidateMatches].filter(
    (id) => (laningDeathCounts.get(id) ?? 0) >= 2,
  );
  console.log(
    `\nOverlap at REF trigger (dwell≥${REF_DWELL} travel≤${REF_TRAVEL} ≤${REF_CUTOFF}s):`,
  );
  const candidatesPerMatch = new Map<number, number>();
  for (const e of candidates)
    candidatesPerMatch.set(
      e.death.matchId,
      (candidatesPerMatch.get(e.death.matchId) ?? 0) + 1,
    );
  const twoPlus = [...candidatesPerMatch.values()].filter((n) => n >= 2).length;
  console.log(
    `  candidates: ${candidates.length} deaths in ${candidateMatches.size}/${matchesWithPlayback} matches (${pct(candidateMatches.size, matchesWithPlayback)}); ` +
      `≥2 in ${twoPlus} (${pct(twoPlus, matchesWithPlayback)})`,
  );
  console.log(
    `  also dead-map deaths: ${alsoDeadMap.length}/${candidates.length} (${pct(alsoDeadMap.length, candidates.length)})`,
  );
  console.log(
    `  matches also having ≥2 laning deaths (laning.deaths co-fire): ${laningCoFire.length}/${candidateMatches.size}`,
  );

  // ---- Table 6: isolation ----------------------------------------------
  const ally = (list: DeathRow[]): number[] =>
    list.map((d) => d.nearestAlly).filter((v): v is number => v !== undefined);
  const laningDeaths = deaths.filter(
    (d) => d.timeSeconds <= LANING_END_SECONDS,
  );
  console.log("\nNearest ally at death (grid units):");
  console.log(`  all:        ${summarize(ally(deaths))}`);
  console.log(`  laning:     ${summarize(ally(laningDeaths))}`);
  console.log(
    `  candidates: ${summarize(ally(candidates.map((e) => e.death)))}`,
  );
  console.log("Compound rates (nearestAlly ≥ K):");
  for (const k of [20, 30, 40]) {
    const iso = deaths.filter((d) => (d.nearestAlly ?? 0) >= k);
    const isoDark = iso.filter((d) => d.dark);
    const isoCand = candidates.filter((e) => (e.death.nearestAlly ?? 0) >= k);
    console.log(
      `  ≥${k}: ${iso.length} deaths; & dark: ${isoDark.length}; & rotation-candidate: ${isoCand.length}/${candidates.length}`,
    );
  }

  // ---- Table 7: who rotates (killer roles at REF trigger) ---------------
  const roleBuckets = new Map<string, number>();
  for (const e of candidates) {
    const key = e.death.killerRole ?? "unresolved";
    roleBuckets.set(key, (roleBuckets.get(key) ?? 0) + 1);
  }
  console.log(
    "\nCandidate killers by role (role rule covers pos2/pos3 only — SPEC-0019 future-work measure):",
  );
  for (const [role, count] of [...roleBuckets.entries()].sort()) {
    console.log(`  ${role}: ${count} (${pct(count, candidates.length)})`);
  }

  // ---- Table 8: candidate rows at REF trigger ---------------------------
  console.log(
    "\nCandidates (matchId  t  killer  src→kill  dwell  travel  approach  flags):",
  );
  for (const { death, src } of candidates) {
    const flags = [
      death.dark ? "dark" : undefined,
      death.deadMap ? "dead-map" : undefined,
    ]
      .filter((f) => f !== undefined)
      .join(",");
    console.log(
      `  ${death.matchId}  ${formatMatchClock(death.timeSeconds).padStart(6)}  ${death.killerName.padEnd(20)}` +
        `${src.srcRegion}→${death.killRegion}  dwell=${src.dwell}s  travel=${src.travel}s  approach=${approachOf(death, src).toFixed(0)}  prox=${dist(death.killerAt, death.victimAt).toFixed(0)}  ${flags}`,
    );
  }
} finally {
  await db.$client.end();
}
