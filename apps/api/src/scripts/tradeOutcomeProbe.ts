import { parseArgs } from "node:util";

import { and, eq, like, sql } from "drizzle-orm";

import {
  anyPlayerStatsArrayNonEmpty,
  anyPlayerStatsKeyPresent,
  jsonbArrayFieldNonEmpty,
} from "../corpus/jsonbArrayPresence";
import {
  bucketOfStream,
  CANDIDATE_STREAMS,
  formatTradeOutcomeTable,
  summarizeTradeOutcomeCoverage,
  type TradeOutcomeCoverageRow,
} from "../corpus/tradeOutcomeCoverage";
import { createDb } from "../db";
import {
  corpusLabels,
  matchEpisodeFacts,
  matchReplayDerived,
  matches,
} from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";

/**
 * ```
 * pnpm probe:trade-outcome -- --coverage                  # the intersection table, 0 vendor calls
 * pnpm probe:trade-outcome -- --coverage --cohort public   # cohort-prefix filtered
 * pnpm probe:trade-outcome -- --coverage --match <id>      # one match's own row
 * pnpm probe:trade-outcome -- --coverage --json             # the same report as JSON on stdout
 * ```
 *
 * Phase 1 "A Sixth Teaching Source", Plan 01 — the tracer. Measures which of
 * `trade-outcome`'s join ingredients (a death anchor, an episode row, and at
 * least one per-player economic series) actually co-exist on the SAME match,
 * BEFORE any bar is written (D-13). If the intersection is empty or trivially
 * small, that is a coverage kill in the SPEC-0067 §B.2 shape, reported as
 * coverage — never as truth.
 *
 * **0 vendor calls, structurally**: no vendor client is constructed in this
 * file. It reads `corpus_labels`, the `matches` jsonb cache, and the derived
 * stores (`match_replay_derived`, `match_episode_facts`) only.
 *
 * **Memory-safe by construction (D pattern, `damageEnumProbe.ts:498`)**: the
 * one select below returns keyed/boolean columns computed IN SQL —
 * `jsonb_exists` / `jsonb_path_exists` / `->>` predicates — never a full
 * `raw` jsonb payload. No per-match record this script holds carries a whole
 * cached STRATZ or parser payload at once.
 */

function log(message: string): void {
  console.log(message);
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    coverage: { type: "boolean" },
    cohort: { type: "string" },
    match: { type: "string" },
    json: { type: "boolean" },
  },
});

if (values.coverage !== true) {
  fail(
    "pnpm probe:trade-outcome requires --coverage — no other mode is implemented yet " +
      "(Phase 1 Plan 01, D-12a: this is the intersection pass, not a per-detector run).",
  );
}

let onlyMatch: number | undefined;
if (values.match !== undefined) {
  // Guarded exactly like reportCandidates.ts:216-220 — the house pattern for
  // a positive-integer CLI id.
  onlyMatch = Number(values.match);
  if (!Number.isInteger(onlyMatch) || onlyMatch <= 0) {
    fail("--match must be a positive integer match id");
  }
}

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  fail(
    "DATABASE_URL is not set — this probe reads the corpus tables (0 vendor calls)",
  );
}
const db = createDb(env.DATABASE_URL!);

try {
  const cohortPrefix = values.cohort;
  const rawRows = await db
    .select({
      matchId: corpusLabels.matchId,
      cohort: corpusLabels.cohort,
      // --- deaths: cache half (matches.raw, per-player deathEvents) --------
      // Fixed 2026-08-21 (adversarial verification pass): the previous
      // `jsonb_path_exists(x, '$.players[*].stats.deathEvents[0]')` form
      // reads a JSON null as present under PostgreSQL's default LAX
      // jsonpath mode — see `jsonbArrayPresence.ts` for the proof. The
      // keyKnown half also moves off `$.players[0]...` (player index 0
      // only) to "any player", per the same review.
      deathsCachePresent: anyPlayerStatsArrayNonEmpty(
        matches.raw,
        "deathEvents",
      ),
      deathsCacheKeyKnown: anyPlayerStatsKeyPresent(matches.raw, "deathEvents"),
      // --- deaths: derived half (match_replay_derived.raw.heroDeaths) ------
      deathsDerivedPresent: jsonbArrayFieldNonEmpty(
        matchReplayDerived.raw,
        "heroDeaths",
      ),
      deathsDerivedKeyKnown: sql<boolean>`coalesce(jsonb_path_exists(${matchReplayDerived.raw}, '$.heroDeaths'), false)`,
      // --- episodes: a match_episode_facts row exists -----------------------
      // keyKnown is its OWN signal (2026-08-21 fix, D-12b): a match with a
      // match_replay_derived row (we looked — computeMatchEpisodes had
      // input to try) but no match_episode_facts row is `absent`, not
      // `pre-stream`. Previously this reused `episodesPresent` for both
      // fields, which made `bucketOfStream` structurally unable to ever
      // return `absent` for episodes — its printed `absent: 0` was a
      // definition, not a measurement.
      episodesPresent: sql<boolean>`(${matchEpisodeFacts.matchId} IS NOT NULL)`,
      episodesKeyKnown: sql<boolean>`(${matchReplayDerived.matchId} IS NOT NULL)`,
      // --- killEvents: matches.raw, per-player stats.killEvents -------------
      killEventsPresent: anyPlayerStatsArrayNonEmpty(matches.raw, "killEvents"),
      killEventsKeyKnown: anyPlayerStatsKeyPresent(matches.raw, "killEvents"),
      // --- networthSeries: matches.raw, per-player stats.networthPerMinute -
      networthPresent: anyPlayerStatsArrayNonEmpty(
        matches.raw,
        "networthPerMinute",
      ),
      networthKeyKnown: anyPlayerStatsKeyPresent(
        matches.raw,
        "networthPerMinute",
      ),
      // --- laneReport: matches.raw, top-level field (STRATZ's own parse) ---
      // Unaffected by the LAX-mode bug: `->>'laneReport'` and `jsonb_exists`
      // never navigate an array-index accessor into a scalar. Left as-is.
      laneReportPresent: sql<boolean>`((${matches.raw}->>'laneReport') IS NOT NULL)`,
      laneReportKeyKnown: sql<boolean>`jsonb_exists(${matches.raw}, 'laneReport')`,
      // --- goldLostSteps: match_replay_derived.raw.goldLostSteps (SPEC-0067)
      goldLostPresent: jsonbArrayFieldNonEmpty(
        matchReplayDerived.raw,
        "goldLostSteps",
      ),
      goldLostKeyKnown: sql<boolean>`coalesce(jsonb_path_exists(${matchReplayDerived.raw}, '$.goldLostSteps'), false)`,
    })
    .from(corpusLabels)
    .innerJoin(matches, eq(matches.matchId, corpusLabels.matchId))
    .leftJoin(
      matchReplayDerived,
      eq(matchReplayDerived.matchId, corpusLabels.matchId),
    )
    .leftJoin(
      matchEpisodeFacts,
      eq(matchEpisodeFacts.matchId, corpusLabels.matchId),
    )
    .where(
      and(
        cohortPrefix === undefined
          ? undefined
          : like(corpusLabels.cohort, `${cohortPrefix}%`),
        onlyMatch === undefined
          ? undefined
          : eq(corpusLabels.matchId, onlyMatch),
      ),
    );

  if (rawRows.length === 0 && cohortPrefix !== undefined) {
    const known = (
      await db
        .selectDistinct({ cohort: corpusLabels.cohort })
        .from(corpusLabels)
    )
      .map((row) => row.cohort)
      .sort();
    fail(
      `No corpus matches for cohort prefix "${cohortPrefix}".\n` +
        `The corpus has: ${known.join(", ")}`,
    );
  }

  const rows: TradeOutcomeCoverageRow[] = rawRows.map((row) => ({
    matchId: row.matchId,
    cohort: row.cohort,
    signals: {
      deaths: {
        present: row.deathsCachePresent || row.deathsDerivedPresent,
        keyKnown: row.deathsCacheKeyKnown || row.deathsDerivedKeyKnown,
      },
      episodes: {
        present: row.episodesPresent,
        keyKnown: row.episodesKeyKnown || row.episodesPresent,
      },
      killEvents: {
        present: row.killEventsPresent,
        keyKnown: row.killEventsKeyKnown,
      },
      networthSeries: {
        present: row.networthPresent,
        keyKnown: row.networthKeyKnown,
      },
      laneReport: {
        present: row.laneReportPresent,
        keyKnown: row.laneReportKeyKnown,
      },
      goldLostSteps: {
        present: row.goldLostPresent,
        keyKnown: row.goldLostKeyKnown,
      },
    },
  }));

  const report = summarizeTradeOutcomeCoverage(rows);

  if (values.json === true) {
    log(JSON.stringify(report));
  } else {
    log(
      `window: cohort ${cohortPrefix ?? "ALL"}${onlyMatch === undefined ? "" : ` · match ${onlyMatch}`} · ` +
        `${rows.length} labelled rows read`,
    );
    log(formatTradeOutcomeTable(report));

    // The founder's own account vs. the public cohorts, per-family — Task 4
    // reads this split directly rather than reconstructing it by hand.
    const families = ["account:", "public:", "high-mmr"] as const;
    log("\nby cohort family, core join intersection:");
    for (const family of families) {
      const familyRows = rows.filter((row) => row.cohort.startsWith(family));
      const familyReport = summarizeTradeOutcomeCoverage(familyRows);
      log(
        `  ${family.padEnd(10)} ${familyReport.coreIntersectionSize} of ${familyReport.denominator}`,
      );
    }

    // A per-stream sanity print of the actual signal that feeds
    // `bucketOfStream` — useful for spot-checking a single --match run.
    if (onlyMatch !== undefined && rows.length === 1) {
      log(`\nmatch ${onlyMatch}, per-stream bucket:`);
      for (const stream of CANDIDATE_STREAMS) {
        log(`  ${stream.padEnd(15)} ${bucketOfStream(rows[0]!, stream)}`);
      }
    }
  }
} finally {
  await db.$client.end();
}
