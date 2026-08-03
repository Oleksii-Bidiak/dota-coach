/**
 * SPEC-0033 Stage 1 — the exit-criterion diff: manta positions vs STRATZ
 * playback for the SAME match. 0 vendor calls — reads `match_playback` +
 * `matches` and a JSONL file the Go parser wrote.
 *
 * Usage:
 *   pnpm probe:replay-diff -- --match 8925566573 --jsonl data/parsed/8925566573.positions.jsonl
 *
 * Join rule (plan D8): (heroId, floor(timeSeconds)); manta emits exactly one
 * sample per alive hero per integer second; duplicate STRATZ seconds keep the
 * last sample. Dead windows (plan D7): [death, first manta sample after it],
 * excluded from distances and counted separately — STRATZ keeps sampling at
 * the corpse on ~25% of deaths (SPEC-0030 probe) and that vendor quirk must
 * not masquerade as parser error.
 *
 * The verdict row applies SPEC-0033's fixed rule — GO when pooled region
 * agreement ≥ 99% over shared alive-seconds AND pooled P95 distance ≤ 18
 * grid units (one region band's smallest width, SPEC-0029). Numbers first:
 * the rule is the recommendation, the founder reads the table.
 */
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";

import {
  heroName,
  regionAt,
  type Match,
  type MatchPlayback,
  type PlayerPerformance,
} from "@dotacoach/core";
import { mapStratzMatch, mapStratzPlayback } from "@dotacoach/dota-client";
import { eq } from "drizzle-orm";

import { createDb } from "../db";
import { matches, matchPlayback } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/** SPEC-0033 go/no-go, fixed so no session invents it. */
const GO_REGION_AGREEMENT = 0.99;
/** One region band's smallest width in grid units (SPEC-0029). */
const GO_P95_UNITS = 18;
/** Clock-offset sweep — a winning Δ≠0 is a parser clock bug, not tolerance. */
const SWEEP_DELTAS = [-3, -2, -1, 0, 1, 2, 3] as const;

const args = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    match: { type: "string" },
    jsonl: { type: "string" },
  },
});
const matchId = Number(args.values.match);
const jsonlPath = args.values.jsonl;
if (!Number.isFinite(matchId) || matchId <= 0 || jsonlPath === undefined) {
  console.error(
    "usage: pnpm probe:replay-diff -- --match <id> --jsonl <positions.jsonl>",
  );
  process.exit(1);
}

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}
const db = createDb(env.DATABASE_URL);

interface Point {
  x: number;
  y: number;
}

type SecondMap = Map<number, Point>;

/** Manta JSONL: one {timeSeconds, heroId, x, y} per line, ascending time. */
function readMantaSamples(path: string): Map<number, SecondMap> {
  const byHero = new Map<number, SecondMap>();
  for (const line of readFileSync(path, "utf8").split("\n")) {
    if (line.trim() === "") continue;
    const sample = JSON.parse(line) as {
      timeSeconds: number;
      heroId: number;
      x: number;
      y: number;
    };
    let seconds = byHero.get(sample.heroId);
    if (seconds === undefined) {
      seconds = new Map();
      byHero.set(sample.heroId, seconds);
    }
    seconds.set(sample.timeSeconds, { x: sample.x, y: sample.y });
  }
  return byHero;
}

/** STRATZ playback positions, deduped to floor(sec) keeping the last. */
function stratzSeconds(playback: MatchPlayback): Map<number, SecondMap> {
  const byHero = new Map<number, SecondMap>();
  for (const player of playback.players) {
    const seconds: SecondMap = new Map();
    for (const sample of player.positions ?? []) {
      seconds.set(Math.floor(sample.timeSeconds), {
        x: sample.x,
        y: sample.y,
      });
    }
    if (seconds.size > 0) byHero.set(player.heroId, seconds);
  }
  return byHero;
}

/** House rule (spaceProbe precedent): deathTimes, else deathEvents times. */
const deathTimesOf = (p: PlayerPerformance): number[] =>
  p.deathTimes ?? (p.deathEvents ?? []).map((d) => d.timeSeconds);

/**
 * Dead windows per plan D7: [death, first MANTA sample after it] — manta
 * emits alive-only, so its next sample IS the respawn; STRATZ's next sample
 * is the fallback when the manta stream is broken for that hero.
 */
function deadSeconds(
  deaths: readonly number[],
  manta: SecondMap | undefined,
  stratz: SecondMap | undefined,
  duration: number,
): Set<number> {
  const excluded = new Set<number>();
  const nextAfter = (
    map: SecondMap | undefined,
    d: number,
  ): number | undefined => {
    if (map === undefined) return undefined;
    let best: number | undefined;
    for (const sec of map.keys()) {
      if (sec > d && (best === undefined || sec < best)) best = sec;
    }
    return best;
  };
  for (const death of deaths) {
    const until =
      nextAfter(manta, death) ?? nextAfter(stratz, death) ?? duration;
    for (let t = Math.max(0, Math.floor(death)); t <= until; t += 1) {
      excluded.add(t);
    }
  }
  return excluded;
}

function percentile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return NaN;
  const index = Math.min(
    sorted.length - 1,
    Math.floor((p / 100) * sorted.length),
  );
  return sorted[index]!;
}

function pearson(xs: readonly number[], ys: readonly number[]): number {
  const n = xs.length;
  if (n < 2) return NaN;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let cov = 0;
  let vx = 0;
  let vy = 0;
  for (let i = 0; i < n; i += 1) {
    const dx = xs[i]! - mx;
    const dy = ys[i]! - my;
    cov += dx * dy;
    vx += dx * dx;
    vy += dy * dy;
  }
  return cov / Math.sqrt(vx * vy);
}

interface HeroDiff {
  heroId: number;
  stratzSecs: number;
  mantaSecs: number;
  shared: number;
  distances: number[];
  regionHits: number;
  deadExcluded: number;
  corpseSecs: number;
  sx: number[];
  sy: number[];
  mx: number[];
  my: number[];
}

function diffHero(
  heroId: number,
  stratz: SecondMap,
  manta: SecondMap,
  excluded: Set<number>,
): HeroDiff {
  const diff: HeroDiff = {
    heroId,
    stratzSecs: 0,
    mantaSecs: 0,
    shared: 0,
    distances: [],
    regionHits: 0,
    deadExcluded: excluded.size,
    corpseSecs: 0,
    sx: [],
    sy: [],
    mx: [],
    my: [],
  };
  for (const sec of stratz.keys()) {
    if (excluded.has(sec)) diff.corpseSecs += 1;
    else diff.stratzSecs += 1;
  }
  for (const sec of manta.keys()) {
    if (!excluded.has(sec)) diff.mantaSecs += 1;
  }
  for (const [sec, s] of stratz) {
    if (excluded.has(sec)) continue;
    const m = manta.get(sec);
    if (m === undefined) continue;
    diff.shared += 1;
    diff.distances.push(Math.hypot(s.x - m.x, s.y - m.y));
    if (regionAt(s.x, s.y) === regionAt(m.x, m.y)) diff.regionHits += 1;
    diff.sx.push(s.x);
    diff.sy.push(s.y);
    diff.mx.push(m.x);
    diff.my.push(m.y);
  }
  return diff;
}

const fmt = (value: number, digits = 1): string =>
  Number.isNaN(value) ? "—" : value.toFixed(digits);

function statsLine(label: string, d: HeroDiff): string {
  const sorted = [...d.distances].sort((a, b) => a - b);
  const union = d.stratzSecs + d.mantaSecs - d.shared;
  const share = union === 0 ? NaN : (d.shared / union) * 100;
  const agree = d.shared === 0 ? NaN : (d.regionHits / d.shared) * 100;
  return (
    `| ${label} | ${d.stratzSecs} | ${d.mantaSecs} | ${d.shared} | ` +
    `${fmt(share)}% | ${fmt(percentile(sorted, 50), 2)} | ` +
    `${fmt(percentile(sorted, 95), 2)} | ${fmt(sorted[sorted.length - 1] ?? NaN, 2)} | ` +
    `${fmt(agree, 2)}% | ${d.deadExcluded} | ${d.corpseSecs} |`
  );
}

// ---------------------------------------------------------------------------

const playbackRow = await db
  .select({ raw: matchPlayback.raw })
  .from(matchPlayback)
  .where(eq(matchPlayback.matchId, matchId))
  .limit(1);
const matchRow = await db
  .select({ raw: matches.raw })
  .from(matches)
  .where(eq(matches.matchId, matchId))
  .limit(1);
if (playbackRow[0] === undefined || matchRow[0] === undefined) {
  console.error(
    `match ${matchId}: missing ${playbackRow[0] === undefined ? "match_playback" : "matches"} row`,
  );
  await db.$client.end();
  process.exit(1);
}

const playback = mapStratzPlayback(playbackRow[0].raw);
const match: Match = mapStratzMatch(matchRow[0].raw);
const manta = readMantaSamples(jsonlPath);
const stratz = stratzSeconds(playback);

const heroIds = [...stratz.keys()].sort((a, b) => a - b);
const missingInManta = heroIds.filter((id) => !manta.has(id));
const extraInManta = [...manta.keys()].filter((id) => !stratz.has(id));

console.log(`# SPEC-0033 Stage 1 diff — match ${matchId}\n`);
console.log(
  `heroes: stratz ${heroIds.length}, manta ${manta.size}` +
    (missingInManta.length > 0
      ? ` · MISSING in manta: ${missingInManta.join(", ")}`
      : "") +
    (extraInManta.length > 0
      ? ` · extra in manta: ${extraInManta.join(", ")}`
      : ""),
);

console.log(
  "\n| hero | stratz s | manta s | shared | share | P50 | P95 | max | region agree | dead excl | corpse s |",
);
console.log(
  "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
);

const pooled: HeroDiff = {
  heroId: 0,
  stratzSecs: 0,
  mantaSecs: 0,
  shared: 0,
  distances: [],
  regionHits: 0,
  deadExcluded: 0,
  corpseSecs: 0,
  sx: [],
  sy: [],
  mx: [],
  my: [],
};

for (const heroId of heroIds) {
  const player = match.players.find((p) => p.heroId === heroId);
  const excluded = deadSeconds(
    player === undefined ? [] : deathTimesOf(player),
    manta.get(heroId),
    stratz.get(heroId),
    playback.durationSeconds,
  );
  const diff = diffHero(
    heroId,
    stratz.get(heroId)!,
    manta.get(heroId) ?? new Map(),
    excluded,
  );
  console.log(statsLine(`${heroName(heroId)} (${heroId})`, diff));
  pooled.stratzSecs += diff.stratzSecs;
  pooled.mantaSecs += diff.mantaSecs;
  pooled.shared += diff.shared;
  pooled.distances.push(...diff.distances);
  pooled.regionHits += diff.regionHits;
  pooled.deadExcluded += diff.deadExcluded;
  pooled.corpseSecs += diff.corpseSecs;
  pooled.sx.push(...diff.sx);
  pooled.sy.push(...diff.sy);
  pooled.mx.push(...diff.mx);
  pooled.my.push(...diff.my);
}
console.log(statsLine("**pooled**", pooled));

// --- diagnostics ------------------------------------------------------------

const mantaAll = [...manta.values()].flatMap((seconds) => [
  ...seconds.values(),
]);
const min = (xs: number[]): number =>
  xs.reduce((a, b) => Math.min(a, b), Infinity);
const max = (xs: number[]): number =>
  xs.reduce((a, b) => Math.max(a, b), -Infinity);
const mantaX = mantaAll.map((p) => p.x);
const mantaY = mantaAll.map((p) => p.y);
const bias = (ms: number[], ss: number[]): number =>
  ms.length === 0
    ? NaN
    : ms.reduce((acc, m, i) => acc + (m - ss[i]!), 0) / ms.length;

console.log("\n## Diagnostics (transform validation)\n");
console.log(
  `- manta range: x ${fmt(min(mantaX))}..${fmt(max(mantaX))}, ` +
    `y ${fmt(min(mantaY))}..${fmt(max(mantaY))} (expected ≈ inside 58..198)`,
);
console.log(
  `- per-axis bias (manta − stratz): dx ${fmt(bias(pooled.mx, pooled.sx), 3)}, ` +
    `dy ${fmt(bias(pooled.my, pooled.sy), 3)} (expected ≈ 0; constant ⇒ wrong offset)`,
);
console.log(
  `- Pearson r: x ${fmt(pearson(pooled.sx, pooled.mx), 4)}, ` +
    `y ${fmt(pearson(pooled.sy, pooled.my), 4)} (≈ +1; ≈ −1 ⇒ axis flip, small ⇒ wrong scale)`,
);

console.log("\nclock-offset sweep (pooled P50 at manta shifted by Δ):\n");
console.log(`| Δ | ${SWEEP_DELTAS.join(" | ")} |`.replace("Δ |", "Δ →|"));
const sweepCells: string[] = [];
for (const delta of SWEEP_DELTAS) {
  const distances: number[] = [];
  for (const [heroId, stratzSecs] of stratz) {
    const mantaSecs = manta.get(heroId);
    if (mantaSecs === undefined) continue;
    for (const [sec, s] of stratzSecs) {
      const m = mantaSecs.get(sec + delta);
      if (m === undefined) continue;
      distances.push(Math.hypot(s.x - m.x, s.y - m.y));
    }
  }
  distances.sort((a, b) => a - b);
  sweepCells.push(fmt(percentile(distances, 50), 2));
}
console.log(`| P50 | ${sweepCells.join(" | ")} |`);
console.log(
  "(headline metrics are at Δ=0; a winning Δ≠0 is a clock-alignment bug in the Go parser, not a tolerance change)",
);

// --- verdict ------------------------------------------------------------------

const sorted = [...pooled.distances].sort((a, b) => a - b);
const agreement = pooled.shared === 0 ? 0 : pooled.regionHits / pooled.shared;
const p95 = percentile(sorted, 95);
const go = agreement >= GO_REGION_AGREEMENT && p95 <= GO_P95_UNITS;
console.log("\n## Verdict (SPEC-0033 fixed rule)\n");
console.log(
  "| rule | measured | threshold | pass |\n| --- | --- | --- | --- |",
);
console.log(
  `| region agreement (shared alive-seconds) | ${(agreement * 100).toFixed(3)}% | ≥ ${GO_REGION_AGREEMENT * 100}% | ${agreement >= GO_REGION_AGREEMENT ? "✅" : "❌"} |`,
);
console.log(
  `| pooled P95 distance | ${fmt(p95, 2)} | ≤ ${GO_P95_UNITS} grid units | ${p95 <= GO_P95_UNITS ? "✅" : "❌"} |`,
);
console.log(`\n**recommendation: ${go ? "GO" : "NO-GO (for now)"}**`);

await db.$client.end();
