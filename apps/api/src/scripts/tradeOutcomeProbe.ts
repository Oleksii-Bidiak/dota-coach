import { parseArgs } from "node:util";

import { bracketFromRankTier, type MatchEpisodes } from "@dotacoach/core";
import { and, eq, like, or, sql } from "drizzle-orm";

import {
  anyPlayerStatsArrayNonEmpty,
  anyPlayerStatsKeyPresent,
  jsonbArrayFieldNonEmpty,
} from "../corpus/jsonbArrayPresence";
import {
  formatBarReport,
  LANING_PHASE_CUTOFF_SECONDS,
  summarizeBar,
  type AllySeries,
  type TradeOutcomeEpisode,
} from "../corpus/tradeOutcomeBar";
import {
  bucketOfStream,
  CANDIDATE_STREAMS,
  coreJoinPresent,
  formatTradeOutcomeTable,
  summarizeTradeOutcomeCoverage,
  type TradeOutcomeCoverageRow,
} from "../corpus/tradeOutcomeCoverage";
import { createDb } from "../db";
import { derivedPayload } from "../db/derivedPayload";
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
 * pnpm probe:trade-outcome -- --bar                        # the pre-registered bar (Plan 03)
 * pnpm probe:trade-outcome -- --bar --json                 # the bar report as JSON on stdout
 * ```
 *
 * Phase 1 "A Sixth Teaching Source". `--coverage` (Plan 01, the tracer)
 * measures which of `trade-outcome`'s join ingredients actually co-exist on
 * the SAME match, BEFORE any bar is written (D-13). `--bar` (Plan 03) runs
 * the pre-registered bar itself, on the SAME core-join select `--coverage`
 * already publishes (`coreJoinPresent`, imported rather than re-derived),
 * restricted to the mechanism population's own pooled cohorts (`account:` +
 * `public:` — never `high-mmr`, per `docs/specs/0079-trade-outcome.md`
 * §The bar (D-04)).
 *
 * **0 vendor calls, structurally**: no vendor client is constructed in this
 * file. It reads `corpus_labels`, the `matches` jsonb cache, and the derived
 * stores (`match_replay_derived`, `match_episode_facts`) only.
 *
 * **Memory-safe by construction (D pattern, `damageEnumProbe.ts:498`)**: the
 * population SELECT below returns keyed/boolean columns computed IN SQL —
 * `jsonb_exists` / `jsonb_path_exists` / `->>` predicates — never a full
 * `raw` jsonb payload. `--bar` DOES need the full `matches.raw` and
 * `match_episode_facts.raw` payloads to compute price/payoff, and reads them
 * ONE MATCH AT A TIME (never a bulk `IN (...)` fetch) for exactly the reason
 * `damageEnumProbe.ts:527-529` states: a match payload held sixteen-wide has
 * OOM'd this repo before.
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
    bar: { type: "boolean" },
    cohort: { type: "string" },
    match: { type: "string" },
    json: { type: "boolean" },
    "shuffle-seed": { type: "string" },
    "placebo-seed": { type: "string" },
  },
});

const mode: "coverage" | "bar" =
  values.bar === true
    ? "bar"
    : values.coverage === true
      ? "coverage"
      : fail(
          "pnpm probe:trade-outcome requires --coverage or --bar " +
            "(Phase 1 Plan 01's intersection pass, or Plan 03's pre-registered bar).",
        );

let onlyMatch: number | undefined;
if (values.match !== undefined) {
  // Guarded exactly like reportCandidates.ts:216-220 — the house pattern for
  // a positive-integer CLI id.
  onlyMatch = Number(values.match);
  if (!Number.isInteger(onlyMatch) || onlyMatch <= 0) {
    fail("--match must be a positive integer match id");
  }
}

function positiveIntArg(
  name: string,
  raw: string | undefined,
): number | undefined {
  if (raw === undefined) return undefined;
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0)
    fail(`${name} must be a positive integer`);
  return value;
}
const shuffleSeed = positiveIntArg("--shuffle-seed", values["shuffle-seed"]);
const placeboSeed = positiveIntArg("--placebo-seed", values["placebo-seed"]);

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  fail(
    "DATABASE_URL is not set — this probe reads the corpus tables (0 vendor calls)",
  );
}
const db = createDb(env.DATABASE_URL!);

// ---------------------------------------------------------------- --bar I/O

/** STRATZ's own vendor field name; local so a full match zod schema is never
 * required to just read two per-player stats arrays and a rank. */
interface RawKillEvent {
  time?: number | null;
}
interface RawPlayerStats {
  networthPerMinute?: (number | null)[] | null;
  killEvents?: (RawKillEvent | null)[] | null;
}
interface RawPlayer {
  isRadiant?: boolean | null;
  /** `CORE` | `LIGHT_SUPPORT` | `HARD_SUPPORT` | others — STRATZ's own
   * coarse-role enum (the same source `laneRoleFromVendor` in
   * `packages/dota-client/src/stratz/map.ts` reads, reproduced here rather
   * than routed through the full match mapper, which does not map
   * `killEvents`/`networthPerMinute` at all). */
  role?: string | null;
  stats?: RawPlayerStats | null;
}
interface RawMatch {
  rank?: number | null;
  didRadiantWin?: boolean | null;
  durationSeconds?: number | null;
  players?: (RawPlayer | null)[] | null;
}

function roleOf(
  raw: string | null | undefined,
): "core" | "support" | undefined {
  if (raw === "CORE") return "core";
  if (raw === "LIGHT_SUPPORT" || raw === "HARD_SUPPORT") return "support";
  return undefined;
}

function killTimesOf(
  stats: RawPlayerStats | null | undefined,
): number[] | undefined {
  const events = stats?.killEvents;
  if (!Array.isArray(events)) return undefined;
  return events
    .map((event) => event?.time)
    .filter((time): time is number => typeof time === "number");
}

function networthSeriesOf(
  stats: RawPlayerStats | null | undefined,
): number[] | undefined {
  const nw = stats?.networthPerMinute;
  if (!Array.isArray(nw) || nw.length === 0) return undefined;
  if (!nw.every((v) => typeof v === "number")) return undefined;
  return nw as number[];
}

/**
 * The mechanism population's match ids — the SAME `coreJoinPresent` select
 * `--coverage` already publishes, restricted to `account:`/`public:`
 * cohorts, deduplicated (a match dual-labelled `account:` AND `public:`
 * — the founder playing a game a public band also drew — must not enter
 * the episode extraction below twice).
 */
async function selectBarMatchIds(): Promise<number[]> {
  const rawRows = await db
    .select({
      matchId: corpusLabels.matchId,
      cohort: corpusLabels.cohort,
      deathsCachePresent: anyPlayerStatsArrayNonEmpty(
        matches.raw,
        "deathEvents",
      ),
      deathsCacheKeyKnown: anyPlayerStatsKeyPresent(matches.raw, "deathEvents"),
      // Since SPEC-0085 (01.3-07) heroDeaths may live in its own column
      // rather than in `raw` on a decomposed row — `derivedPayload()`
      // composes both shapes back into one object first, so this predicate
      // (and the manifest-first keyKnown one below) reads correctly on
      // either.
      deathsDerivedPresent: jsonbArrayFieldNonEmpty(
        derivedPayload(),
        "heroDeaths",
      ),
      // Manifest-first (SPEC-0085, 01.3-07): true when `stream_manifest`
      // names `heroDeaths`, whatever the column holds. A legacy row (no
      // manifest) can only answer from its own keys, so it falls back to
      // the payload-key test — "we cannot tell" is still the honest output
      // when even that is absent.
      deathsDerivedKeyKnown: sql<boolean>`coalesce((${matchReplayDerived.streamManifest} -> 'streams') ? 'heroDeaths', jsonb_path_exists(${derivedPayload()}, '$.heroDeaths'), false)`,
      episodesPresent: sql<boolean>`(${matchEpisodeFacts.matchId} IS NOT NULL)`,
      episodesKeyKnown: sql<boolean>`(${matchReplayDerived.matchId} IS NOT NULL)`,
      killEventsPresent: anyPlayerStatsArrayNonEmpty(matches.raw, "killEvents"),
      killEventsKeyKnown: anyPlayerStatsKeyPresent(matches.raw, "killEvents"),
      networthPresent: anyPlayerStatsArrayNonEmpty(
        matches.raw,
        "networthPerMinute",
      ),
      networthKeyKnown: anyPlayerStatsKeyPresent(
        matches.raw,
        "networthPerMinute",
      ),
      goldLostPresent: jsonbArrayFieldNonEmpty(
        derivedPayload(),
        "goldLostSteps",
      ),
      // Manifest-first, same reasoning as deathsDerivedKeyKnown above.
      goldLostKeyKnown: sql<boolean>`coalesce((${matchReplayDerived.streamManifest} -> 'streams') ? 'goldLostSteps', jsonb_path_exists(${derivedPayload()}, '$.goldLostSteps'), false)`,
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
      or(
        like(corpusLabels.cohort, "account:%"),
        like(corpusLabels.cohort, "public:%"),
      ),
    );

  const byMatch = new Map<number, TradeOutcomeCoverageRow>();
  for (const row of rawRows) {
    if (byMatch.has(row.matchId)) continue; // dual-labelled match, first row wins
    byMatch.set(row.matchId, {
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
        // Not one of D-13's join ingredients (`coreJoinPresent` never reads
        // it) — filled with an honest "never checked" pair rather than a
        // real query, since --bar has no use for this stream.
        laneReport: { present: false, keyKnown: false },
        goldLostSteps: {
          present: row.goldLostPresent,
          keyKnown: row.goldLostKeyKnown,
        },
      },
    });
  }
  return [...byMatch.values()]
    .filter(coreJoinPresent)
    .map((row) => row.matchId);
}

async function runBar(): Promise<void> {
  log(
    "selecting the mechanism population — account:+public:, core join (Plan 01's own select) …",
  );
  const matchIds = await selectBarMatchIds();
  log(
    `${matchIds.length} match(es) qualify for the core join, pooled account:+public:`,
  );

  const episodes: TradeOutcomeEpisode[] = [];
  let matchesRead = 0;
  let matchesContributingNone = 0;
  let matchesMissingAPayload = 0;

  // ONE match's full payloads in memory at a time — the OOM precedent this
  // plan's own read_first list names (`damageEnumProbe.ts:483-527`).
  for (const matchId of matchIds) {
    const [matchRow] = await db
      .select({ raw: matches.raw })
      .from(matches)
      .where(eq(matches.matchId, matchId))
      .limit(1);
    const [episodesRow] = await db
      .select({ raw: matchEpisodeFacts.raw })
      .from(matchEpisodeFacts)
      .where(eq(matchEpisodeFacts.matchId, matchId))
      .limit(1);
    if (matchRow === undefined || episodesRow === undefined) {
      matchesMissingAPayload += 1;
      continue;
    }
    matchesRead += 1;

    const raw = matchRow.raw as RawMatch;
    const facts = episodesRow.raw as MatchEpisodes;
    const players = raw.players ?? [];
    const bracket = bracketFromRankTier(raw.rank ?? undefined);
    const didRadiantWin = raw.didRadiantWin;

    let contributedAny = false;
    for (const episode of facts.episodes ?? []) {
      if (episode.timeSeconds >= LANING_PHASE_CUTOFF_SECONDS) continue;
      const victim = players[episode.slot];
      if (
        victim === undefined ||
        victim === null ||
        victim.isRadiant === undefined ||
        victim.isRadiant === null ||
        didRadiantWin === undefined ||
        didRadiantWin === null
      ) {
        continue;
      }
      const allies: AllySeries[] = players
        .map((player, index) => ({ player, index }))
        .filter(
          ({ player, index }) =>
            index !== episode.slot &&
            player !== null &&
            player !== undefined &&
            player.isRadiant === victim.isRadiant,
        )
        .map(({ player }) => {
          const networthPerMinute = networthSeriesOf(player!.stats);
          const killTimesSeconds = killTimesOf(player!.stats);
          return {
            ...(networthPerMinute === undefined ? {} : { networthPerMinute }),
            ...(killTimesSeconds === undefined ? {} : { killTimesSeconds }),
          };
        });

      const victimNetworthPerMinute = networthSeriesOf(victim.stats);
      const role = roleOf(victim.role);
      episodes.push({
        matchId,
        ...(bracket === undefined ? {} : { bracket }),
        ...(role === undefined ? {} : { role }),
        timeSeconds: episode.timeSeconds,
        durationSeconds: raw.durationSeconds ?? 0,
        y: didRadiantWin === victim.isRadiant,
        ...(episode.price?.goldLost === undefined
          ? {}
          : { goldLost: episode.price.goldLost }),
        ...(victimNetworthPerMinute === undefined
          ? {}
          : { victimNetworthPerMinute }),
        allies,
      });
      contributedAny = true;
    }
    if (!contributedAny) matchesContributingNone += 1;
  }

  log(
    `${matchesRead} match(es) read (${matchesMissingAPayload} missing a payload, skipped); ` +
      `${episodes.length} laning-phase (< ${LANING_PHASE_CUTOFF_SECONDS}s) episode(s) extracted; ` +
      `${matchesContributingNone} match(es) contributed none.`,
  );

  const report = summarizeBar(episodes, {
    ...(shuffleSeed === undefined ? {} : { shuffleSeed }),
    ...(placeboSeed === undefined ? {} : { placeboSeed }),
  });

  if (values.json === true) {
    log(JSON.stringify(report));
  } else {
    log("");
    log(formatBarReport(report));
  }
}

// ------------------------------------------------------------ --coverage I/O

async function runCoverage(): Promise<void> {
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
      // Since SPEC-0085 (01.3-07) heroDeaths may live in its own column
      // rather than in `raw` on a decomposed row — `derivedPayload()`
      // composes both shapes back into one object first, so this predicate
      // (and the manifest-first keyKnown one below) reads correctly on
      // either.
      deathsDerivedPresent: jsonbArrayFieldNonEmpty(
        derivedPayload(),
        "heroDeaths",
      ),
      // Manifest-first (SPEC-0085, 01.3-07): true when `stream_manifest`
      // names `heroDeaths`, whatever the column holds. A legacy row (no
      // manifest) can only answer from its own keys, so it falls back to
      // the payload-key test — "we cannot tell" is still the honest output
      // when even that is absent.
      deathsDerivedKeyKnown: sql<boolean>`coalesce((${matchReplayDerived.streamManifest} -> 'streams') ? 'heroDeaths', jsonb_path_exists(${derivedPayload()}, '$.heroDeaths'), false)`,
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
        derivedPayload(),
        "goldLostSteps",
      ),
      // Manifest-first, same reasoning as deathsDerivedKeyKnown above.
      goldLostKeyKnown: sql<boolean>`coalesce((${matchReplayDerived.streamManifest} -> 'streams') ? 'goldLostSteps', jsonb_path_exists(${derivedPayload()}, '$.goldLostSteps'), false)`,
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
}

try {
  if (mode === "bar") {
    await runBar();
  } else {
    await runCoverage();
  }
} finally {
  await db.$client.end();
}
