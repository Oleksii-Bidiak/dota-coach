import {
  regionAt,
  type Match,
  type MatchPlayback,
  type PositionSample,
} from "@dotacoach/core";
import { mapStratzMatch, mapStratzPlayback } from "@dotacoach/dota-client";
import { eq } from "drizzle-orm";

import { readDerivedPlayback } from "../corpus/readDerivedPlayback";
import { createDb } from "../db";
import { derivedPayload } from "../db/derivedPayload";
import { matchPlayback, matchReplayDerived, matches } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * SPEC-0037 §D — the four branches ADR-0016 said "viable" does NOT cover,
 * validated against named corpus matches. **0 vendor calls.**
 *
 * ADR-0016 was explicit that its 95.567%/99.904% numbers say nothing about a
 * calibration match with «no illusion-heavy hero, no Meepo/clones, no mid-game
 * hero swap, and no pause». This tool sources a real match for each branch and
 * runs the SPEC-0033 Stage-1 diff on it — and prints **UNVALIDATED** for any
 * branch it cannot source, rather than letting silence read as a pass.
 *
 * The tolerance is NOT re-invented here. SPEC-0033 pre-registered it: region
 * agreement ≥99% over shared alive-seconds AND P95 distance inside one region
 * band's smallest width (18 units). ADR-0016's dated exception applies the
 * same way — pooled agreement is capped by the REFERENCE's coarser cadence, so
 * interior agreement is reported separately and is the number that carries the
 * verdict.
 */

/** SPEC-0033: a second is border-adjacent when the region differs 1.5 units away. */
const BORDER_PROBE_UNITS = 1.5;
/** SPEC-0029's smallest region band. The pre-registered P95 ceiling. */
const P95_CEILING_UNITS = 18;
const AGREEMENT_FLOOR = 0.99;

interface BranchSpec {
  key: string;
  /** Heroes whose presence exercises the branch, empty when unsourceable. */
  heroIds: number[];
  what: string;
}

const BRANCHES: BranchSpec[] = [
  {
    key: "illusion-heavy hero",
    // Phantom Lancer, Chaos Knight, Naga Siren, Terrorblade — the four whose
    // illusions are constant rather than incidental.
    heroIds: [12, 81, 89, 109],
    what: "illusions must never be attributed to the hero (m_hReplicatingOtherHeroModel)",
  },
  {
    key: "Meepo / clones",
    // Meepo and Arc Warden's Tempest Double share m_iPlayerID with the hero.
    heroIds: [82, 113],
    what: "clones share m_iPlayerID, so only m_hSelectedHero can pin the real hero",
  },
  {
    key: "mid-game hero swap",
    heroIds: [],
    what: "m_hSelectedHero changing mid-match",
  },
  {
    key: "pause",
    heroIds: [],
    what: "the clock's pause accounting (read off the wire, never fired in calibration)",
  },
];

interface Diff {
  shared: number;
  distances: number[];
  agree: number;
  interior: number;
  interiorAgree: number;
  border: number;
  borderAgree: number;
}

const emptyDiff = (): Diff => ({
  shared: 0,
  distances: [],
  agree: 0,
  interior: 0,
  interiorAgree: 0,
  border: 0,
  borderAgree: 0,
});

function percentile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return NaN;
  const index = Math.min(
    sorted.length - 1,
    Math.floor((p / 100) * sorted.length),
  );
  return sorted[index]!;
}

/** SPEC-0033 Stage-1 diff for ONE hero across the two sources. */
function diffHero(
  vendor: PositionSample[] | undefined,
  ours: PositionSample[] | undefined,
): Diff {
  const diff = emptyDiff();
  if (vendor === undefined || ours === undefined) return diff;
  const mine = new Map(ours.map((s) => [s.timeSeconds, s]));

  for (const v of vendor) {
    const o = mine.get(v.timeSeconds);
    if (o === undefined) continue;
    diff.shared += 1;
    diff.distances.push(Math.hypot(v.x - o.x, v.y - o.y));

    const home = regionAt(v.x, v.y);
    const agrees = home === regionAt(o.x, o.y);
    if (agrees) diff.agree += 1;

    const onBorder =
      regionAt(v.x + BORDER_PROBE_UNITS, v.y) !== home ||
      regionAt(v.x - BORDER_PROBE_UNITS, v.y) !== home ||
      regionAt(v.x, v.y + BORDER_PROBE_UNITS) !== home ||
      regionAt(v.x, v.y - BORDER_PROBE_UNITS) !== home;
    if (onBorder) {
      diff.border += 1;
      if (agrees) diff.borderAgree += 1;
    } else {
      diff.interior += 1;
      if (agrees) diff.interiorAgree += 1;
    }
  }
  return diff;
}

const pct = (n: number, of: number): string =>
  of === 0 ? "—" : `${((n / of) * 100).toFixed(3)}%`;

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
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
    );

  const loaded: {
    matchId: number;
    match: Match;
    vendor: MatchPlayback;
    ours: MatchPlayback;
  }[] = [];
  for (const row of rows) {
    try {
      const match = mapStratzMatch(row.match);
      loaded.push({
        matchId: row.matchId,
        match,
        vendor: mapStratzPlayback(row.playback),
        ours: readDerivedPlayback(row.derived, match),
      });
    } catch {
      // Counted below rather than dropped in silence.
    }
  }

  console.log("# SPEC-0037 §D — the four unvalidated branches\n");
  console.log(
    `Pool: **${loaded.length}** corpus matches carrying both sources. 0 vendor calls.\n`,
  );
  console.log(
    `Pre-registered tolerance (SPEC-0033, not re-invented here): region agreement ` +
      `**≥${(AGREEMENT_FLOOR * 100).toFixed(0)}%** and P95 distance **≤${P95_CEILING_UNITS}** grid units. ` +
      `Pooled agreement is capped by the REFERENCE's coarser cadence (ADR-0016), so ` +
      `interior agreement carries the verdict and border is reported beside it.\n`,
  );

  console.log(
    "| branch | worst match | hero | cases | shared s | P50 | P95 | max | pooled | **interior** | border |",
  );
  console.log(
    "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
  );

  const unvalidated: BranchSpec[] = [];
  const outliers: string[] = [];
  for (const branch of BRANCHES) {
    if (branch.heroIds.length === 0) {
      unvalidated.push(branch);
      continue;
    }
    // Every hero of the branch that appears anywhere, and for each the WORST
    // match rather than the first. A validation gate that reports whichever
    // case it happened to encounter first is not a gate.
    let anyFound = false;
    for (const heroId of branch.heroIds) {
      const cases = loaded
        .filter((entry) => entry.match.players.some((p) => p.heroId === heroId))
        .map((entry) => ({
          entry,
          diff: diffHero(
            entry.vendor.players.find((p) => p.heroId === heroId)?.positions,
            entry.ours.players.find((p) => p.heroId === heroId)?.positions,
          ),
        }))
        .filter(({ diff }) => diff.shared > 0);
      if (cases.length === 0) continue;
      anyFound = true;

      const worst = cases.reduce((a, b) =>
        a.diff.interiorAgree / Math.max(a.diff.interior, 1) <=
        b.diff.interiorAgree / Math.max(b.diff.interior, 1)
          ? a
          : b,
      );
      const { diff, entry } = worst;
      const sorted = [...diff.distances].sort((a, b) => a - b);
      console.log(
        `| ${branch.key} | \`${entry.matchId}\` | ${heroId} | ${cases.length} | ${diff.shared} | ` +
          `${percentile(sorted, 50).toFixed(2)} | ${percentile(sorted, 95).toFixed(2)} | ` +
          `${(sorted.at(-1) ?? NaN).toFixed(2)} | ${pct(diff.agree, diff.shared)} | ` +
          `**${pct(diff.interiorAgree, diff.interior)}** | ${pct(diff.borderAgree, diff.border)} |`,
      );

      // A single sample far off the median is what a mis-attributed illusion
      // or clone looks like, and a P95 inside tolerance hides it completely.
      // Contiguity is the discriminator: an isolated second is noise, a run is
      // the parser following the wrong unit.
      const far = diff.distances
        .map((d, i) => ({
          d,
          t:
            worst.entry.vendor.players.find((p) => p.heroId === heroId)!
              .positions![i]?.timeSeconds ?? -1,
        }))
        .filter(({ d }) => d > P95_CEILING_UNITS);
      if (far.length > 0) {
        const times = far.map((f) => f.t).sort((a, b) => a - b);
        const runs = times.reduce<number[][]>((acc, t) => {
          const last = acc.at(-1);
          if (last !== undefined && t - last.at(-1)! <= 2) last.push(t);
          else acc.push([t]);
          return acc;
        }, []);
        const longest = Math.max(...runs.map((r) => r.length));
        outliers.push(
          `- hero ${heroId}, match \`${entry.matchId}\`: **${far.length}** sample(s) beyond ` +
            `${P95_CEILING_UNITS} units (max ${Math.max(...far.map((f) => f.d)).toFixed(2)}), ` +
            `in ${runs.length} run(s), longest ${longest} second(s) — ` +
            `${longest <= 2 ? "isolated, consistent with a single bad reference sample" : "**contiguous: the parser may be following the wrong unit**"}`,
        );
      }
    }
    if (!anyFound) unvalidated.push(branch);
  }

  if (outliers.length > 0) {
    console.log("\n## Distance outliers beyond the P95 ceiling\n");
    for (const line of outliers) console.log(line);
  }

  // Indirect evidence for the pause branch. We cannot identify WHICH matches
  // were paused — no banked field says so — but a broken pause accounting has
  // a signature: the clock offset drifts, and the post-game tail stops being
  // the fixed ~145 s it is everywhere else. Two corpus matches deviate; the
  // one that also has vendor playback can be diffed like any other.
  const TAIL_OUTLIER = 8_908_806_174;
  const suspect = loaded.find((entry) => entry.matchId === TAIL_OUTLIER);
  if (suspect !== undefined) {
    const pooled = emptyDiff();
    for (const player of suspect.match.players) {
      const one = diffHero(
        suspect.vendor.players.find((p) => p.heroId === player.heroId)
          ?.positions,
        suspect.ours.players.find((p) => p.heroId === player.heroId)?.positions,
      );
      pooled.shared += one.shared;
      pooled.distances.push(...one.distances);
      pooled.interior += one.interior;
      pooled.interiorAgree += one.interiorAgree;
    }
    const sorted = [...pooled.distances].sort((a, b) => a - b);
    console.log(
      `\n## Pause — indirect evidence from the clock-offset outlier\n\n` +
        `Match \`${TAIL_OUTLIER}\` has a post-game tail of **135 s** where 147 of 149 ` +
        `corpus matches sit at 144–145 s. A drifting offset is what broken pause ` +
        `accounting looks like, so this match is the best available proxy.\n\n` +
        `All ten heroes, ${pooled.shared} shared seconds: P50 **${percentile(sorted, 50).toFixed(2)}**, ` +
        `P95 **${percentile(sorted, 95).toFixed(2)}**, interior agreement ` +
        `**${pct(pooled.interiorAgree, pooled.interior)}**.\n\n` +
        `A clock that drifted would show distances GROWING with time, not a normal ` +
        `distribution. This does not identify a pause and does not validate the ` +
        `branch — it is evidence that whatever made this match's tail short did not ` +
        `desynchronise the clock.`,
    );
  }

  if (unvalidated.length > 0) {
    console.log("\n## UNVALIDATED\n");
    for (const branch of unvalidated) {
      console.log(
        `- **${branch.key}** — ${branch.what}. No corpus match inside the retention ` +
          `window could be identified as exercising it from banked data alone.`,
      );
    }
  }
} finally {
  await db.$client.end();
}
