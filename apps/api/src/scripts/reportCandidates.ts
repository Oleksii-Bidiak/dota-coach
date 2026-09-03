import { parseArgs } from "node:util";

import {
  bracketPairUp,
  findGiftedSpaceWindows,
  toGiftedSpaceDeaths,
  heroName,
  type HeroBenchmark,
  type MatchPlayback,
  type ParsedReplay,
  type Report,
  type Role,
} from "@dotacoach/core";
import {
  DotaClientError,
  mapStratzHeroBenchmark,
  mapStratzMatch,
  mapStratzPlayback,
} from "@dotacoach/dota-client";
import { eq } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";

import { createPostgresVendorCache } from "../cache/postgresVendorCache";
import { readParsedReplay } from "../corpus/readDerivedPlayback";
import {
  DERIVED_STREAMS,
  type DerivedStreamKey,
} from "../corpus/streamManifest";
import { createDb } from "../db";
import { derivedStreamColumn, rawResidueColumn } from "../db/derivedPayload";
import {
  corpusLabels,
  matches,
  matchPlayback,
  matchReplayDerived,
} from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";
import { composeReport, ReportRequestError } from "../services/reportService";

/**
 * `pnpm report:candidates` — golden-set candidate finder (BACKLOG: grow the
 * eval set to ≥10). Runs the REAL composeReport pipeline offline over every
 * corpus-labelled match and prints which lessons fire, so eval cases can be
 * picked for diversity (coaching-firing §1/§3, observation-only, wins and
 * losses) instead of guessed.
 *
 * ZERO vendor calls by construction: no STRATZ client is ever created —
 * matches come from the corpus cache, benchmarks from the `benchmarks` table
 * only (any age: selection needs direction, not freshness; `eval/freeze.ts`
 * fetches fresh ones for the cases that get frozen). `llm: undefined` keeps
 * the LLM out too. A missing benchmark row shows up in the `bench` column so
 * "§3 never fired" is not misread as a pipeline property — `pnpm
 * benchmarks:warm` fills them.
 *
 * `--pooled` reads every benchmark role-blind, the way the pipeline did before
 * SPEC-0009. Same cache, same matches, one variable changed: it answers "did
 * role filtering thin the pools enough to cost us lessons?" — the regression
 * the eval judge cannot see.
 */

/** "Any age" for offline benchmark reads — must stay a valid Date offset. */
const BENCHMARK_ANY_AGE_MS = 100 * 365 * 24 * 60 * 60 * 1000;

const FOUNDER_STEAM32 = 1088267496;

interface CandidateRow {
  matchId: number;
  hero: string;
  role: string;
  result: "W" | "L";
  deaths: number | undefined;
  bench: "both" | "own" | "none";
  s1: boolean;
  s3: boolean;
  /**
   * Does ANY insight in this report carry a mechanism (SPEC-0044 Wave 0)?
   *
   * `s1` and `s3` are each one insight id — `laning.deaths` and `macro.deaths`
   * — so neither can be moved by a detector that fires anywhere else. That is
   * a fact about the metric and not about the product, and it was found while
   * pricing the Phase C trigger against `laning.deaths`: an item detector
   * emits `items.*` and could not have moved §1 no matter how good it was.
   *
   * This generalizes them without loosening anything. The numerator is a
   * COACHING insight whose lesson comes from somewhere other than a bracket
   * comparison — the one `LessonSource` that `analysis-quality.md` already
   * calls out as «a bracket comparison restated as an imperative». The union
   * is closed and typed, so this classification cannot be bought by moving a
   * threshold; only a new teaching source moves it, which is the rule's own
   * admissible lever.
   */
  mech: boolean;
  /**
   * WHICH sources produced this report's mechanisms, deduplicated.
   *
   * Printed as a per-source breakdown because the trigger's second clause —
   * «at least one feeding source is new and item-based» — is otherwise an
   * assertion nobody can check. It is also what caught the reading that
   * prompted it: the metric's first run landed on exactly the §3 count, and a
   * headline that coincides with a number it is supposed to exclude has to be
   * able to prove it is a coincidence.
   */
  mechSources: readonly string[];
  farm: boolean;
  /** Praise inflation is a trust risk — the split has to stay visible. */
  farmSeverity: string;
  cs10: boolean;
  /** SPEC-0024: the two detectors added on already-cached data. */
  flatline: boolean;
  laneDiff: boolean;
  /** SPEC-0025: supports only, so the denominator that matters is support games. */
  support: boolean;
  visionGap: boolean;
  visionGapSeverity: string;
  rotations: boolean;
  wardData: boolean;
  /** SPEC-0028: tier-3 coverage and the detector it feeds. */
  hasPlayback: boolean;
  deadMap: boolean;
  /** SPEC-0029: the second assertive tier-3 detector. */
  rotDeath: boolean;
  /** SPEC-0030: the positional strength — counted OUTSIDE the coaching-rate. */
  space: boolean;
  /** SPEC-0034 Stage B: the mirror — an observation, also outside the rate. */
  gifted: boolean;
  /** The mirror FIRED, whether or not the 7-insight cap let it through. */
  giftedFired: boolean;
  /** SPEC-0039: the first detector on our own parse. */
  duel: boolean;
  nonHeroDeath: boolean;
  /** SPEC-0043: an observation — counted OUTSIDE the coaching-rate. */
  tpZero: boolean;
  /** Whether this match has a parse at all — the duel's denominator. */
  hasParse: boolean;
  /** Displacement can only happen at the 7-insight cap, so count it directly. */
  insightCount: number;
  focus: string;
  kinds: string;
  severities: string;
  note: string;
}

function describeReport(
  report: Report,
): Omit<
  CandidateRow,
  | "matchId"
  | "hero"
  | "role"
  | "result"
  | "deaths"
  | "bench"
  | "support"
  | "wardData"
  | "hasPlayback"
  | "hasParse"
  | "giftedFired"
> {
  const laning = report.insights.find((i) => i.id === "laning.deaths");
  const deaths = report.insights.find((i) => i.id === "macro.deaths");
  const has = (id: string): boolean => report.insights.some((i) => i.id === id);
  const farmInsight = report.insights.find((i) => i.id === "mid.farm");
  const coaching = report.insights.filter((i) => i.kind === "coaching").length;
  // `lesson` is present iff kind === "coaching" (SPEC-0003 rule 1) and the gate
  // enforces it — the explicit check stays because this metric is read as a
  // number by a business decision, and a metric that leans on an invariant it
  // does not state is how one silently changes meaning.
  const mechSources = [
    ...new Set(
      report.insights.flatMap((i) =>
        i.kind === "coaching" &&
        i.lesson !== undefined &&
        i.lesson.source !== "bracket-comparison"
          ? [i.lesson.source]
          : [],
      ),
    ),
  ];
  const bySeverity = (severity: string): number =>
    report.insights.filter((i) => i.severity === severity).length;
  return {
    s1: laning?.kind === "coaching",
    s3: deaths?.kind === "coaching",
    // `lesson` is present iff kind === "coaching" (SPEC-0003 rule 1), and the
    // gate enforces it — the explicit check is here anyway because this metric
    // is read as a number by a business decision, and a metric that trusts an
    // invariant it does not state is how one silently changes meaning.
    mech: mechSources.length > 0,
    mechSources,
    farm: has("mid.farm"),
    farmSeverity: farmInsight?.severity ?? "—",
    cs10: has("laning.last-hits"),
    flatline: has("mid.farm-flatline"),
    laneDiff: has("laning.lane-cs-diff"),
    rotations: has("macro.rotations"),
    deadMap: has("macro.dead-map-death"),
    rotDeath: has("macro.rotation-death"),
    space: has("macro.space-creation"),
    gifted: has("macro.gifted-space"),
    duel: has("laning.ranged-creep-duel"),
    nonHeroDeath: has("deaths.non-hero-killer"),
    tpZero: has("items.tp-discipline"),
    visionGap: has("macro.vision-gap"),
    visionGapSeverity:
      report.insights.find((i) => i.id === "macro.vision-gap")?.severity ?? "—",
    insightCount: report.insights.length,
    focus: report.focus?.metricId ?? "—",
    kinds: `${coaching}C/${report.insights.length - coaching}O`,
    severities: `${bySeverity("strength")}S/${bySeverity("major")}M/${bySeverity("minor")}m`,
    note: "",
  };
}

const args = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    account: { type: "string" },
    pooled: { type: "boolean" },
  },
});
const pooled = args.values.pooled === true;
const account = Number(args.values.account ?? FOUNDER_STEAM32);
if (!Number.isInteger(account) || account <= 0) {
  console.error(`--account must be a positive steam32 id`);
  process.exit(1);
}

loadEnvFiles();
const env = loadEnv();
if (env.DATABASE_URL === undefined) {
  console.error("DATABASE_URL is not set — candidates are read from the DB");
  process.exit(1);
}
const db = createDb(env.DATABASE_URL);
const cache = createPostgresVendorCache(db);

/**
 * Every registered stream as its OWN selected column, plus the `raw` residue
 * — never `derivedPayload()`'s composed `||` chain (fixed 2026-09-03).
 *
 * The composed SELECT builds one jsonb value per row out of all 28 columns.
 * Run across a whole cohort in a single statement that is not a per-row cost
 * but a per-RESULT-SET one: the founder's cohort is 176 derived rows holding
 * 974 MB of streams COMPRESSED on disk, and Postgres has to detoast, compose
 * and materialise all of it before the first row reaches the client.
 * Measured 2026-09-03: the local dev backend was `signal 9: Killed`
 * mid-query, the client saw `write CONNECTION_CLOSED`, and the script printed
 * nothing at all (see the close comment at the bottom of this file for the
 * second half of that silence). Same class as the `putDerived` doubling
 * fixed in 327393e and the `--refresh-stale` failure in
 * `.planning/debug/resolved/`.
 *
 * Built by REDUCING over `DERIVED_STREAMS`, exactly as `derivedPayload()`
 * itself is — a stream registered there joins this read with no edit here, so
 * this projection cannot silently fall behind the composition it replaces.
 */
const derivedSelection: Record<"raw" | DerivedStreamKey, AnyPgColumn> = {
  raw: rawResidueColumn(),
  ...(Object.fromEntries(
    DERIVED_STREAMS.map(({ key }) => [key, derivedStreamColumn(key)]),
  ) as Record<DerivedStreamKey, AnyPgColumn>),
};

/**
 * ONE match's derived row, folded back into the payload shape
 * `readParsedReplay` reads — the JS equivalent of `derivedPayload()`'s SQL
 * fold, and deliberately equivalent rather than merely similar:
 *
 * - it starts from `raw` (the whole payload on a legacy row, only the residue
 *   on a decomposed one), so both shapes reconstruct through one path;
 * - a NULL column contributes NOTHING, mirroring the `case when ... is null
 *   then '{}'::jsonb` arm — never a key holding `null`, which
 *   `readParsedReplay`'s absence rule would read as a present-but-empty
 *   stream;
 * - a non-null column OVERWRITES a same-named key in `raw`, mirroring `||`'s
 *   right-hand precedence.
 *
 * `null` out (rather than `undefined`) when the match has no derived row at
 * all, because `hasParse` and the `readParsedReplay` guard below both already
 * test `=== null` — the same answer `derivedPayload()` gave for a missed left
 * join, reached without the join.
 */
async function readDerivedStreams(
  matchId: number,
): Promise<Record<string, unknown> | null> {
  const [row] = await db
    .select(derivedSelection)
    .from(matchReplayDerived)
    .where(eq(matchReplayDerived.matchId, matchId));
  if (row === undefined) return null;
  const payload: Record<string, unknown> = {
    ...(row.raw as Record<string, unknown>),
  };
  for (const { key } of DERIVED_STREAMS) {
    const value = (row as Record<string, unknown>)[key];
    if (value !== null && value !== undefined) payload[key] = value;
  }
  return payload;
}

/**
 * At most this many characters of any ONE error message reach the console.
 *
 * A postgres.js `Failed query` carries the entire statement text in its
 * message, and the statement this script used to run was the 28-column
 * composed payload — thousands of characters of SQL burying the one line
 * that says what went wrong. The bound is on each message separately, and
 * what it cut is always stated, so a truncation can never be mistaken for
 * the whole message.
 *
 * Declared ABOVE the `try` below rather than beside the helpers a hoisted
 * function declaration would allow: a `const` read from the `catch` clause
 * before its own line has executed is a temporal-dead-zone ReferenceError,
 * which would replace the real failure with a second, sillier one at exactly
 * the moment this repair exists to make the first one visible.
 */
const MAX_ERROR_CHARS = 600;

function truncate(text: string): string {
  return text.length <= MAX_ERROR_CHARS
    ? text
    : `${text.slice(0, MAX_ERROR_CHARS)}… [+${text.length - MAX_ERROR_CHARS} chars]`;
}

/**
 * A thrown value as bounded text, cause chain included — the cause is where
 * the real reason lives (`write CONNECTION_CLOSED` under a `Failed query`),
 * and printing only the outermost message is a second way to lose it.
 */
function describeFailure(error: unknown): string {
  const lines: string[] = [];
  let current: unknown = error;
  for (let depth = 0; current !== undefined && current !== null; depth += 1) {
    const message =
      current instanceof Error
        ? `${current.name}: ${current.message}`
        : String(current);
    lines.push(
      depth === 0
        ? `report:candidates failed — ${truncate(message)}`
        : `  caused by: ${truncate(message)}`,
    );
    current =
      current instanceof Error
        ? (current as { cause?: unknown }).cause
        : undefined;
  }
  return lines.join("\n");
}

try {
  const cohort = `account:${account}`;
  // Ids only. The payloads are read one match at a time inside the loop
  // below; this query exists to fix the population and its order, and it
  // keeps the `innerJoin` the old composed query had — a label whose match
  // payload was never cached is not a candidate, and never was.
  const labelled = await db
    .select({ matchId: corpusLabels.matchId })
    .from(corpusLabels)
    .innerJoin(matches, eq(matches.matchId, corpusLabels.matchId))
    .where(eq(corpusLabels.cohort, cohort));
  console.log(`${labelled.length} corpus matches in cohort ${cohort}\n`);

  // Keyed by role too: one payload carries every position, and reading it as
  // pos1 or as the pooled series yields different numbers (SPEC-0009).
  const benchmarkCache = new Map<string, HeroBenchmark | undefined>();
  async function benchmarkFor(
    heroId: number,
    bracket: Parameters<typeof mapStratzHeroBenchmark>[2],
    role: Role | undefined,
  ): Promise<HeroBenchmark | undefined> {
    const key = `${heroId}/${bracket}/${role ?? "all"}`;
    if (!benchmarkCache.has(key)) {
      const raw = await cache.getBenchmark(
        heroId,
        bracket,
        BENCHMARK_ANY_AGE_MS,
      );
      let benchmark: HeroBenchmark | undefined;
      try {
        benchmark =
          raw === undefined
            ? undefined
            : mapStratzHeroBenchmark(raw, heroId, bracket, role);
      } catch (error) {
        // Mirrors reportService: a payload the current mapper cannot read is
        // "no benchmark", not a crash. Sweeping a cache left over from an
        // older query shape has to report `bench: none`, not stop.
        if (!(error instanceof DotaClientError)) throw error;
        benchmark = undefined;
      }
      benchmarkCache.set(key, benchmark);
    }
    return benchmarkCache.get(key);
  }

  const candidates: CandidateRow[] = [];
  let skipped = 0;
  for (const { matchId } of labelled) {
    // The two vendor payloads for THIS match. Left join on playback for the
    // same reason the composed query used one: tier-3 coverage is partial by
    // nature (SPEC-0026 window) and a match without playback still produces
    // its tier-1/2 report.
    const [vendor] = await db
      .select({ raw: matches.raw, playbackRaw: matchPlayback.raw })
      .from(matches)
      .leftJoin(matchPlayback, eq(matchPlayback.matchId, matches.matchId))
      .where(eq(matches.matchId, matchId));
    if (vendor === undefined) {
      // The id query inner-joined `matches`, so this is impossible rather
      // than rare — and a `continue` here would quietly shrink every
      // denominator this tool prints. A measurement instrument that drops
      // rows silently is the defect this whole repair is about.
      throw new Error(
        `match ${matchId} is corpus-labelled and was joined to a cached ` +
          "payload moments ago, but its row is gone — the corpus changed mid-run",
      );
    }
    const row = {
      matchId,
      raw: vendor.raw,
      playbackRaw: vendor.playbackRaw,
      // Much sparser than the other two: 176 of the 1,633 labels in the
      // founder's cohort have a parsed replay (measured 2026-09-03). That
      // 10.8% is what bounds any coaching-rate movement this source can
      // produce, so it is stated rather than inferred from a small delta.
      derivedRaw: await readDerivedStreams(matchId),
    };
    // A stored payload the current mapper cannot read counts as "no
    // playback" — the same degradation the report service applies.
    let playback: MatchPlayback | undefined;
    try {
      playback =
        row.playbackRaw === null
          ? undefined
          : mapStratzPlayback(row.playbackRaw);
    } catch {
      playback = undefined;
    }
    let base: Pick<
      CandidateRow,
      | "matchId"
      | "hero"
      | "role"
      | "result"
      | "deaths"
      | "bench"
      | "support"
      | "wardData"
      | "hasPlayback"
      | "hasParse"
      | "giftedFired"
    > = {
      matchId: row.matchId,
      hero: "?",
      role: "?",
      result: "L",
      deaths: undefined,
      bench: "none",
      support: false,
      wardData: false,
      hasPlayback: playback !== undefined,
      hasParse: row.derivedRaw !== null,
      giftedFired: false,
    };
    try {
      const match = mapStratzMatch(row.raw);
      const player = match.players.find((p) => p.steamAccountId === account);
      if (player === undefined) {
        throw new ReportRequestError(
          "PLAYER_NOT_IN_MATCH",
          "offline candidate skip",
        );
      }
      // An unresolved bracket no longer skips the candidate (SPEC-0054) — it
      // composes a report with no benchmark on either side, exactly as the
      // live path now does.
      // Mirrors reportService: the same role on both sides of the comparison.
      const role = pooled ? undefined : player.role;
      const benchmark =
        match.bracket === undefined
          ? undefined
          : await benchmarkFor(player.heroId, match.bracket, role);
      const higherPair =
        match.bracket === undefined ? undefined : bracketPairUp(match.bracket);
      const higherBenchmark =
        higherPair === undefined
          ? undefined
          : await benchmarkFor(player.heroId, higherPair, role);
      base = {
        matchId: row.matchId,
        hero: heroName(player.heroId),
        role: player.role ?? "?",
        result: player.won ? "W" : "L",
        deaths: player.deaths,
        bench:
          benchmark === undefined
            ? "none"
            : higherBenchmark === undefined
              ? "own"
              : "both",
        support: player.role === "pos4" || player.role === "pos5",
        // The same all-or-nothing rule the analyzer applies (SPEC-0025 §A):
        // one teammate short and the vision detectors have to stay quiet.
        wardData: match.players
          .filter((p) => p.isRadiant === player.isRadiant)
          .every((p) => p.wardEvents !== undefined),
        hasPlayback: playback !== undefined,
        hasParse: row.derivedRaw !== null,
        // Whether the mirror FIRED, which is not the same question as whether
        // it reached the reader: `macro.gifted-space` is a context insight, so
        // `selectInsights` appends it last and the 7-insight cap can trim it.
        // Printing both numbers is the point — a detector's rate and its reach
        // are different facts, and only the second one a user ever sees.
        giftedFired:
          playback !== undefined &&
          findGiftedSpaceWindows({
            playback,
            viewer: { steamAccountId: account },
            playerDeaths: toGiftedSpaceDeaths(match.players),
          }).length > 0,
      };

      const gate: string[] = [];
      // Our own parse, through the SAME door the live path uses
      // (`readParsedReplay`, SPEC-0043 §D). This harness once re-implemented
      // the narrowing and dropped every stream whenever `creepDeaths` was
      // absent — a finding could ship, work on the route, and still read as
      // "no change" from the tool that measures the floor. One shared
      // function is what makes that divergence impossible now; the only
      // policy kept here is degradation (a row the reader cannot narrow
      // counts as no parse, never a crash).
      let parsedReplay: ParsedReplay | undefined;
      try {
        parsedReplay =
          row.derivedRaw === null
            ? undefined
            : readParsedReplay(row.derivedRaw, match);
      } catch {
        parsedReplay = undefined;
      }
      const report = await composeReport({
        match,
        steamAccountId: account,
        benchmark,
        higherBenchmark,
        llm: undefined,
        locale: "uk",
        playback,
        parsedReplay,
        onLessonGateViolations: (violations) => {
          // Name the insight, not just the rule: «GATE: rule 2» says a lesson
          // was degraded but not by whom, which is one grep away from being
          // actionable and was worth closing the moment it cost a diagnosis.
          gate.push(
            ...violations.map(
              (v) =>
                `rule ${v.rule}${v.insightId === undefined ? "" : ` @${v.insightId}`}`,
            ),
          );
        },
      });
      candidates.push({
        ...base,
        ...describeReport(report),
        note: gate.length > 0 ? `GATE: ${gate.join(",")}` : "",
      });
    } catch (error) {
      if (error instanceof ReportRequestError) {
        candidates.push({
          ...base,
          s1: false,
          s3: false,
          mech: false,
          mechSources: [],
          farm: false,
          farmSeverity: "—",
          cs10: false,
          flatline: false,
          laneDiff: false,
          visionGap: false,
          visionGapSeverity: "—",
          rotations: false,
          deadMap: false,
          rotDeath: false,
          space: false,
          gifted: false,
          giftedFired: false,
          duel: false,
          nonHeroDeath: false,
          tpZero: false,
          insightCount: 0,
          focus: "—",
          kinds: "—",
          severities: "—",
          note: error.code,
        });
        skipped += 1;
      } else {
        throw error;
      }
    }
  }

  // Coaching-firing rows first — they are the rare, valuable cases.
  candidates.sort((a, b) => {
    const weight = (c: CandidateRow): number => (c.s1 ? 2 : 0) + (c.s3 ? 1 : 0);
    return weight(b) - weight(a) || b.matchId - a.matchId;
  });

  const header = `${"matchId".padEnd(12)} ${"hero".padEnd(20)} ${"role".padEnd(5)} W/L ${"deaths".padStart(6)} ${"bench".padEnd(5)} §1 §3 farm cs10 vis dm rot sp ${"focus".padEnd(17)} ${"kinds".padEnd(6)} ${"sev".padEnd(8)} note`;
  console.log(header);
  console.log("-".repeat(header.length));
  for (const c of candidates) {
    console.log(
      `${String(c.matchId).padEnd(12)} ${c.hero.padEnd(20)} ${c.role.padEnd(5)} ${c.result}   ${String(c.deaths ?? "—").padStart(6)} ${c.bench.padEnd(5)} ${c.s1 ? "✓" : "·"}  ${c.s3 ? "✓" : "·"}  ${c.farm ? "✓" : "·"}    ${c.cs10 ? "✓" : "·"}   ${c.visionGap ? "✓" : "·"}  ${c.deadMap ? "✓" : "·"}  ${c.rotDeath ? "✓" : "·"}   ${c.space ? "✓" : "·"}  ${c.focus.padEnd(17)} ${c.kinds.padEnd(6)} ${c.severities.padEnd(8)} ${c.note}`,
    );
  }

  const s1Count = candidates.filter((c) => c.s1).length;
  const s3Count = candidates.filter((c) => c.s3).length;
  const farmCount = candidates.filter((c) => c.farm).length;
  const cs10Count = candidates.filter((c) => c.cs10).length;
  const flatlineCount = candidates.filter((c) => c.flatline).length;
  const laneDiffCount = candidates.filter((c) => c.laneDiff).length;
  const visionGapCount = candidates.filter((c) => c.visionGap).length;
  const rotationsCount = candidates.filter((c) => c.rotations).length;
  const supportCount = candidates.filter((c) => c.support).length;
  const supportWithWards = candidates.filter(
    (c) => c.support && c.wardData,
  ).length;
  const withBenchmark = candidates.filter((c) => c.bench !== "none").length;
  const withBothBenchmarks = candidates.filter(
    (c) => c.bench === "both",
  ).length;
  const observationOnly = candidates.filter(
    (c) => !c.s1 && !c.s3 && c.kinds.startsWith("0C"),
  ).length;
  // The floor metric (analysis-quality.md "The floor"): a report with zero
  // coaching insights is a product defect to count, not an error to hide.
  // Only new teaching sources or higher data tiers may move this number —
  // never loosened thresholds.
  const coachingReports = candidates.filter(
    (c) => c.kinds !== "—" && !c.kinds.startsWith("0C"),
  ).length;
  // The Phase C trigger metric, on its two denominators. "Covered" is playback
  // OR our own parse, not either alone: both carry mechanism sources today
  // (SPEC-0028/0029 read playback, SPEC-0039/0041 read the parse), so a slice
  // named after one of them would understate the other's reports.
  const mechReports = candidates.filter((c) => c.mech).length;
  const tier3Covered = candidates.filter(
    (c) => c.hasPlayback || c.hasParse,
  ).length;
  const mechCovered = candidates.filter(
    (c) => c.mech && (c.hasPlayback || c.hasParse),
  ).length;
  // The coaching-rate's own covered slice (Phase 1 "A Sixth Teaching Source",
  // Plan 01 Task 2 — 01-BASELINE.md needs this as its own figure, and this
  // tool printed the corpus half plus BOTH mechanism halves but never this
  // one). Same denominator and same "covered" definition as `mechCovered`
  // above, applied to the floor metric instead of the mechanism metric.
  const coachingCovered = candidates.filter(
    (c) =>
      c.kinds !== "—" &&
      !c.kinds.startsWith("0C") &&
      (c.hasPlayback || c.hasParse),
  ).length;
  // Reports per feeding source. Shares sum to MORE than the metric: one report
  // can carry two sources, and that overlap is the interesting part — it says
  // whether a new source reached reports the old ones already covered.
  const mechBySource = new Map<string, number>();
  for (const c of candidates) {
    for (const source of c.mechSources) {
      mechBySource.set(source, (mechBySource.get(source) ?? 0) + 1);
    }
  }
  const skipReasons = new Map<string, number>();
  for (const c of candidates) {
    if (c.kinds !== "—") continue;
    skipReasons.set(c.note, (skipReasons.get(c.note) ?? 0) + 1);
  }
  const pct = (n: number, of: number): string =>
    of === 0 ? "—" : `${((n / of) * 100).toFixed(1)}%`;
  console.log(
    [
      "",
      `${candidates.length} analyzed (${pooled ? "POOLED benchmarks — pre-SPEC-0009 population" : "role-aware benchmarks"}), 0 vendor calls made.`,
      `coaching-rate: ${coachingReports}/${candidates.length} (${pct(coachingReports, candidates.length)}) reports with ≥1 coaching insight — the floor metric`,
      `             ${coachingCovered}/${tier3Covered} (${pct(coachingCovered, tier3Covered)}) of the tier-3-covered reports — the coaching-rate's own covered slice, same "covered" definition as the mechanism line below`,
      // The Phase C trigger metric (2026-08-11). Printed on BOTH denominators
      // every run, because quoting the covered one alone is the flattering
      // half of exactly the pair `analysis-quality.md` says to quote whole.
      //
      // The corpus figure is bounded by something no detector can fix: five
      // years of the founder's matches whose replays and playback windows
      // expired years before either pipeline existed. The covered figure is
      // what a report looks like for a match we actually hold tier-3 data
      // for — i.e. what a beta tester's recent game will look like.
      `mechanism:   ${mechReports}/${candidates.length} (${pct(mechReports, candidates.length)}) reports with ≥1 coaching insight whose lesson is NOT a bracket comparison`,
      `             ${mechCovered}/${tier3Covered} (${pct(mechCovered, tier3Covered)}) of the tier-3-covered reports (vendor playback or our own parse) — the Phase C trigger reads THIS number, with the corpus one above it`,
      `             by source: ${[...mechBySource.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([source, n]) => `${source} ${n}`)
        .join(", ")} — sums past the metric because one report can carry two`,
      // Tier-3 lines are read against the playback-covered denominator: the
      // corpus-wide number is bounded by capture coverage, not detector
      // quality, and every NEW weekly-captured match gets the covered rate.
      `dead-map:    ${candidates.filter((c) => c.deadMap).length} — ${pct(
        candidates.filter((c) => c.deadMap).length,
        candidates.filter((c) => c.hasPlayback).length,
      )} of the ${candidates.filter((c) => c.hasPlayback).length} playback-covered reports (SPEC-0028)`,
      `rot-death:   ${candidates.filter((c) => c.rotDeath).length} — ${pct(
        candidates.filter((c) => c.rotDeath).length,
        candidates.filter((c) => c.hasPlayback).length,
      )} of the ${candidates.filter((c) => c.hasPlayback).length} playback-covered reports (SPEC-0029)`,
      `space:       ${candidates.filter((c) => c.space).length} — ${pct(
        candidates.filter((c) => c.space).length,
        candidates.filter((c) => c.hasPlayback).length,
      )} of the ${candidates.filter((c) => c.hasPlayback).length} playback-covered reports (SPEC-0030, a strength — never merged into the coaching-rate)`,
      `gifted:      ${candidates.filter((c) => c.gifted).length} — ${pct(
        candidates.filter((c) => c.gifted).length,
        candidates.filter((c) => c.hasPlayback).length,
      )} of the ${candidates.filter((c) => c.hasPlayback).length} playback-covered reports (SPEC-0034 Stage B, an observation — never merged into the coaching-rate)` +
        `, FIRED on ${candidates.filter((c) => c.giftedFired).length}` +
        ` — the gap is the 7-insight cap trimming a context insight, which is reach vs rate and both are facts`,
      // Read against the PARSED denominator for the same reason the tier-3
      // lines use the playback one — and it is much smaller, which is the
      // whole story of this detector's corpus-wide contribution (SPEC-0039).
      `lane-duel:   ${candidates.filter((c) => c.duel).length} — ${pct(
        candidates.filter((c) => c.duel).length,
        candidates.filter((c) => c.hasParse).length,
      )} of the ${candidates.filter((c) => c.hasParse).length} reports with a parsed replay (SPEC-0039), which is ${pct(
        candidates.filter((c) => c.hasParse).length,
        candidates.length,
      )} of the corpus`,
      // Against the PARSED denominator, like the duel above. An OBSERVATION,
      // so it never reaches the coaching-rate — printed anyway, because the
      // alternative is a finding whose reach nothing measures (SPEC-0041).
      `non-hero:    ${candidates.filter((c) => c.nonHeroDeath).length} — ${pct(
        candidates.filter((c) => c.nonHeroDeath).length,
        candidates.filter((c) => c.hasParse).length,
      )} of the ${candidates.filter((c) => c.hasParse).length} reports with a parsed replay (SPEC-0041, an observation — never merged into the coaching-rate)`,
      // Same parsed denominator; the stream is younger than the parse itself
      // (only rows banked after SPEC-0042 carry purchases), so this line is
      // expected near 0 on the founder's cohort until new matches are parsed.
      `tp-zero:     ${candidates.filter((c) => c.tpZero).length} — ${pct(
        candidates.filter((c) => c.tpZero).length,
        candidates.filter((c) => c.hasParse).length,
      )} of the ${candidates.filter((c) => c.hasParse).length} reports with a parsed replay (SPEC-0043, an observation — never merged into the coaching-rate)`,
      `skipped ${skipped}: ${[...skipReasons].map(([reason, n]) => `${reason} ${n}`).join(", ")}`,
      `benchmarks present: own+higher ${withBothBenchmarks}, own only ${withBenchmark - withBothBenchmarks}, none ${candidates.length - withBenchmark}`,
      `§1 lesson:   ${s1Count} (${pct(s1Count, candidates.length)})`,
      `§3 lesson:   ${s3Count} (${pct(s3Count, candidates.length)}) — ${pct(s3Count, withBothBenchmarks)} of the reports that had both benchmarks`,
      `farm:        ${farmCount} (${pct(farmCount, candidates.length)}) — ${pct(farmCount, withBenchmark)} of the reports that had a benchmark` +
        ` [${["major", "minor", "strength"].map((s) => `${s} ${candidates.filter((c) => c.farmSeverity === s).length}`).join(", ")}]`,
      `cs@10:       ${cs10Count} (${pct(cs10Count, candidates.length)})`,
      `flatline:    ${flatlineCount} (${pct(flatlineCount, candidates.length)}) — ${pct(flatlineCount, withBenchmark)} of the reports that had a benchmark`,
      `lane cs:     ${laneDiffCount} (${pct(laneDiffCount, candidates.length)})`,
      // The cap number is the one that matters here: `macro.rotations` is
      // context, so a report already full of the player's own problems must
      // not lose one to it (SPEC-0019).
      `rotations:   ${rotationsCount} (${pct(rotationsCount, candidates.length)})` +
        `, at the 7-insight cap: ${candidates.filter((c) => c.rotations && c.insightCount >= 7).length}`,
      // Supports-only detector: the honest denominator is support games with
      // ward data, and the two narrower ones are printed so a low headline
      // percentage cannot be misread as "it barely fires".
      `vision gap:  ${visionGapCount} (${pct(visionGapCount, candidates.length)}) — ` +
        `${pct(visionGapCount, supportWithWards)} of the ${supportWithWards} support games with ward data ` +
        `(${supportCount} support games, ${supportCount - supportWithWards} without ward data)` +
        ` [major ${candidates.filter((c) => c.visionGapSeverity === "major").length},` +
        ` minor ${candidates.filter((c) => c.visionGapSeverity === "minor").length}]` +
        `, at the 7-insight cap: ${candidates.filter((c) => c.visionGap && c.insightCount >= 7).length}`,
      `observation-only: ${observationOnly}`,
    ].join("\n"),
  );
} catch (error) {
  // Printed HERE, before the `finally` below, and BOUNDED (2026-09-03).
  //
  // What this replaces: the whole body used to be a bare `try { ... }
  // finally { await db.$client.end() }`. When a query failed because the
  // server died mid-statement, postgres.js was left with nothing to wait for
  // that would ever settle, the unbounded `end()` hung, and Node killed the
  // process with "Detected unsettled top-level await ... exit 13" — pointing
  // at the CLOSE, while the real error (`write CONNECTION_CLOSED`) was still
  // queued behind that same `finally` and never printed. The tool reported
  // no numbers and no reason. `replayAcquire.ts` (327393e) fixed the
  // identical shape; this is the same fix, in the tool that measures the
  // floor.
  console.error(describeFailure(error));
  process.exitCode = 1;
} finally {
  // Bounded for the reason above: a plain `end()` waits INDEFINITELY for
  // in-flight queries to settle, which is exactly what cannot happen when
  // the connection itself is what died. 5 s forces it closed either way, so
  // the message above always reaches the console and the process always
  // exits.
  await db.$client.end({ timeout: 5 });
}
