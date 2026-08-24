import {
  findDeadMapDeaths,
  findRotationDeaths,
  findSpaceCreationRuns,
  heroName,
  type Match,
  type MatchPlayback,
  type PlayerPerformance,
} from "@dotacoach/core";
import { mapStratzMatch, mapStratzPlayback } from "@dotacoach/dota-client";
import { eq, isNotNull } from "drizzle-orm";

import { readDerivedPlayback } from "../corpus/readDerivedPlayback";
import { createDb } from "../db";
import { derivedPayload } from "../db/derivedPayload";
import { matchPlayback, matchReplayDerived, matches } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * SPEC-0037 §E — the corpus-scale fire-rate comparison, **0 vendor calls**.
 *
 * ADR-0016 deferred this here for a reason worth restating: on ONE match,
 * SPEC-0033 found the shipped finders are source-sensitive at the margin —
 * 18/30 runs byte-identical, 9 with shifted evidence, and **3 existence
 * flips**. A 10% flip rate on a sample of one is not a number anybody should
 * point a detector at.
 *
 * This is a MEASUREMENT, not a gate. Nothing here decides whether the parser
 * ships. But if the corpus flip rate lands materially above that 10%, it is a
 * finding for the founder BEFORE any detector is pointed at parser output.
 *
 * Deliberate difference from `replayDiffProbe`, whose harness this reuses:
 * that probe SUBSTITUTED manta positions into the vendor playback and trimmed
 * the post-game tail, to isolate geometry. This one compares the two sources
 * **as a detector would actually receive them**, tail included — because
 * "does the tail ever change a finding?" is precisely the question the mapper
 * deferred to this report, and trimming here would answer it by assumption.
 */

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

const DETECTORS = ["dead-map", "rotation", "space"] as const;
type Detector = (typeof DETECTORS)[number];

/**
 * `--aligned` trims BOTH sources to the span they share, `[0, duration]`.
 *
 * The two sources do not cover the same clock: STRATZ runs from **−89 s**
 * (the pre-horn strategy window) to exactly `durationSeconds`, while ours runs
 * from **0** to `durationSeconds + 145` (a constant post-game tail). So a
 * disagreement can mean either "the sources describe the game differently" or
 * merely "one of them was looking at seconds the other never had".
 *
 * Running both ways separates those. It exists because the founder asked what
 * the tail actually was, and checking rather than answering turned up the
 * pre-horn gap at the other end — which is the real cause of the rotation
 * differences this report first attributed to sampling cadence.
 */
const aligned = process.argv.includes("--aligned");

function clampToSharedSpan(playback: MatchPlayback): MatchPlayback {
  if (!aligned) return playback;
  return {
    ...playback,
    players: playback.players.map((player) =>
      player.positions === undefined
        ? player
        : {
            ...player,
            positions: player.positions.filter(
              (sample) =>
                sample.timeSeconds >= 0 &&
                sample.timeSeconds <= playback.durationSeconds,
            ),
          },
    ),
  };
}

/** How many worked examples to print per detector before summarising. */
const EXAMPLES_PER_DETECTOR = 3;

interface Tally {
  runs: number;
  /** Runs where both sources produced byte-identical output. */
  identical: number;
  /** Same number of findings, different evidence inside them. */
  shifted: number;
  /** Different NUMBER of findings — the flip SPEC-0033 counted. */
  flipped: number;
  firedVendor: number;
  firedReplay: number;
}

const emptyTally = (): Tally => ({
  runs: 0,
  identical: 0,
  shifted: 0,
  flipped: 0,
  firedVendor: 0,
  firedReplay: 0,
});

/** Copy of analyze.ts's internal teamObserverTimesOf (same strictness). */
function teamObserverTimes(
  player: PlayerPerformance,
  match: Match,
): number[] | undefined {
  const team = match.players.filter((p) => p.isRadiant === player.isRadiant);
  if (team.some((p) => p.wardEvents === undefined)) return undefined;
  return team
    .flatMap((p) => p.wardEvents ?? [])
    .filter((w) => w.kind === "observer")
    .map((w) => w.timeSeconds)
    .sort((a, b) => a - b);
}

/** `undefined` = that source could not be judged at all; `[]` = judged, none. */
const count = (found: unknown[] | undefined): string =>
  found === undefined ? "n/a" : String(found.length);

function runFinders(
  playback: MatchPlayback,
  match: Match,
  player: PlayerPerformance,
): Record<Detector, unknown[] | undefined> {
  const viewer = { steamAccountId: player.steamAccountId };
  const deathEvents = player.deathEvents ?? [];
  const playerDeaths = match.players.map((p) => {
    const deathTimes = p.deathTimes ?? p.deathEvents?.map((d) => d.timeSeconds);
    return {
      heroId: p.heroId,
      ...(deathTimes === undefined ? {} : { deathTimes }),
    };
  });
  // `?? []`: the dead-map finder returns undefined when darkness is
  // unknowable. Both sources get the same observer input, so THIS collapse is
  // symmetric and cannot fake an agreement — it only feeds `excludeTimes`. The
  // other two finders keep their `undefined` all the way to the comparison.
  const dead =
    findDeadMapDeaths({
      playback,
      viewer,
      deathEvents,
      teamObserverTimes: teamObserverTimes(player, match),
    }) ?? [];
  return {
    "dead-map": dead,
    rotation: findRotationDeaths({
      playback,
      viewer,
      deathEvents,
      excludeTimes: dead.map((d) => d.timeSeconds),
    }),
    space: findSpaceCreationRuns({ playback, viewer, playerDeaths }),
  };
}

const db = createDb(env.DATABASE_URL);
try {
  const rows = await db
    .select({
      matchId: matches.matchId,
      match: matches.raw,
      playback: matchPlayback.raw,
      derived: derivedPayload(),
    })
    .from(matchReplayDerived)
    .innerJoin(matches, eq(matches.matchId, matchReplayDerived.matchId))
    .innerJoin(
      matchPlayback,
      eq(matchPlayback.matchId, matchReplayDerived.matchId),
    )
    .where(isNotNull(matchPlayback.raw));

  console.log("# SPEC-0037 §E — finder agreement across both sources\n");
  console.log(
    `Matches carrying BOTH vendor playback and our own parse: **${rows.length}**. ` +
      `0 vendor calls.\n`,
  );
  console.log(
    aligned
      ? "Mode: **--aligned** — both sources trimmed to `[0, durationSeconds]`, " +
          "the span they share. Differences that survive are about the GAME.\n"
      : "Mode: **as delivered** — each source over its own span " +
          "(STRATZ −89…duration, ours 0…duration+145). Run with `--aligned` " +
          "to separate span differences from real disagreement.\n",
  );

  const tallies = new Map<Detector, Tally>(
    DETECTORS.map((name) => [name, emptyTally()]),
  );
  const examples = new Map<Detector, string[]>(
    DETECTORS.map((name) => [name, []]),
  );
  let unreadable = 0;
  let viewers = 0;

  for (const row of rows) {
    let match: Match;
    let vendorPlayback: MatchPlayback;
    let replayPlayback: MatchPlayback;
    try {
      match = mapStratzMatch(row.match);
      vendorPlayback = clampToSharedSpan(mapStratzPlayback(row.playback));
      replayPlayback = clampToSharedSpan(
        readDerivedPlayback(row.derived, match),
      );
    } catch {
      // Counted, never dropped silently: a match this tool could not read is
      // a hole in the denominator and must be visible in the report.
      unreadable += 1;
      continue;
    }

    for (const player of match.players) {
      if (player.steamAccountId === 0) continue;
      viewers += 1;
      const fromVendor = runFinders(vendorPlayback, match, player);
      const fromReplay = runFinders(replayPlayback, match, player);

      for (const detector of DETECTORS) {
        const tally = tallies.get(detector)!;
        const a = fromVendor[detector];
        const b = fromReplay[detector];
        tally.runs += 1;
        if (a !== undefined && a.length > 0) tally.firedVendor += 1;
        if (b !== undefined && b.length > 0) tally.firedReplay += 1;

        // `undefined` (this source could not be judged) is not `[]` (judged,
        // nothing qualified). Collapsing the two would score an unjudgeable
        // vendor row as agreeing with a judged-empty replay row — exactly the
        // difference this probe exists to find.
        const same = JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
        if (same) {
          tally.identical += 1;
          continue;
        }
        if (a?.length === b?.length) tally.shifted += 1;
        else tally.flipped += 1;

        const bucket = examples.get(detector)!;
        if (bucket.length < EXAMPLES_PER_DETECTOR) {
          bucket.push(
            `- match \`${row.matchId}\`, ${heroName(player.heroId)} — ` +
              `vendor ${count(a)}, replay ${count(b)}` +
              `${a?.length === b?.length ? " (same count, different evidence)" : " **existence flip**"}\n` +
              `  - vendor: \`${JSON.stringify(a)}\`\n` +
              `  - replay: \`${JSON.stringify(b)}\``,
          );
        }
      }
    }
  }

  if (unreadable > 0) {
    console.log(
      `⚠️ ${unreadable} match(es) could not be mapped from one of the sources and are excluded.\n`,
    );
  }
  console.log(`Viewer-runs compared: **${viewers}** per detector.\n`);

  console.log(
    "| detector | runs | fired (vendor) | fired (replay) | identical | shifted evidence | **existence flips** |",
  );
  console.log("| --- | ---: | ---: | ---: | ---: | ---: | ---: |");
  let totalRuns = 0;
  let totalFlips = 0;
  for (const detector of DETECTORS) {
    const t = tallies.get(detector)!;
    totalRuns += t.runs;
    totalFlips += t.flipped;
    const pct = (n: number): string =>
      t.runs === 0 ? "—" : `${((n / t.runs) * 100).toFixed(1)}%`;
    console.log(
      `| ${detector} | ${t.runs} | ${t.firedVendor} (${pct(t.firedVendor)}) | ${t.firedReplay} (${pct(t.firedReplay)}) | ` +
        `${t.identical} (${pct(t.identical)}) | ${t.shifted} (${pct(t.shifted)}) | ${t.flipped} (${pct(t.flipped)}) |`,
    );
  }

  const flipRate = totalRuns === 0 ? 0 : (totalFlips / totalRuns) * 100;
  console.log(
    `\n**Overall existence-flip rate: ${totalFlips}/${totalRuns} = ${flipRate.toFixed(2)}%** ` +
      `(SPEC-0033, one match: 3/30 = 10%).\n`,
  );
  console.log(
    flipRate > 10
      ? "→ ABOVE the one-match rate. This goes to the founder queue BEFORE any\n" +
          "  detector is pointed at parser output (§E's own rule)."
      : "→ At or below the one-match rate, which was measured on a sample of one\n" +
          "  and is therefore the weaker number of the two.",
  );

  for (const detector of DETECTORS) {
    const bucket = examples.get(detector)!;
    const t = tallies.get(detector)!;
    const differing = t.shifted + t.flipped;
    if (differing === 0) continue;
    console.log(`\n### ${detector} — worked examples\n`);
    for (const line of bucket) console.log(line);
    if (differing > bucket.length) {
      // No silent caps: say what was dropped rather than letting the list
      // read as the whole story.
      console.log(
        `\n_(${differing - bucket.length} further differing run(s) not printed.)_`,
      );
    }
  }
} finally {
  await db.$client.end();
}
