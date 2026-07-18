import { parseArgs } from "node:util";

import {
  bracketPairUp,
  heroName,
  type HeroBenchmark,
  type Report,
} from "@dotacoach/core";
import { mapStratzHeroBenchmark, mapStratzMatch } from "@dotacoach/dota-client";
import { eq } from "drizzle-orm";

import { createPostgresVendorCache } from "../cache/postgresVendorCache";
import { createDb } from "../db";
import { corpusLabels, matches } from "../db/schema";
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
 * "§3 never fired" is not misread as a pipeline property.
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
  focus: string;
  kinds: string;
  severities: string;
  note: string;
}

function describeReport(
  report: Report,
): Omit<
  CandidateRow,
  "matchId" | "hero" | "role" | "result" | "deaths" | "bench"
> {
  const laning = report.insights.find((i) => i.id === "laning.deaths");
  const deaths = report.insights.find((i) => i.id === "macro.deaths");
  const coaching = report.insights.filter((i) => i.kind === "coaching").length;
  const bySeverity = (severity: string): number =>
    report.insights.filter((i) => i.severity === severity).length;
  return {
    s1: laning?.kind === "coaching",
    s3: deaths?.kind === "coaching",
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
  },
});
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

try {
  const cohort = `account:${account}`;
  const rows = await db
    .select({ matchId: corpusLabels.matchId, raw: matches.raw })
    .from(corpusLabels)
    .innerJoin(matches, eq(matches.matchId, corpusLabels.matchId))
    .where(eq(corpusLabels.cohort, cohort));
  console.log(`${rows.length} corpus matches in cohort ${cohort}\n`);

  const benchmarkCache = new Map<string, HeroBenchmark | undefined>();
  async function benchmarkFor(
    heroId: number,
    bracket: Parameters<typeof mapStratzHeroBenchmark>[2],
  ): Promise<HeroBenchmark | undefined> {
    const key = `${heroId}/${bracket}`;
    if (!benchmarkCache.has(key)) {
      const raw = await cache.getBenchmark(
        heroId,
        bracket,
        BENCHMARK_ANY_AGE_MS,
      );
      benchmarkCache.set(
        key,
        raw === undefined
          ? undefined
          : mapStratzHeroBenchmark(raw, heroId, bracket),
      );
    }
    return benchmarkCache.get(key);
  }

  const candidates: CandidateRow[] = [];
  let skipped = 0;
  for (const row of rows) {
    let base: Pick<
      CandidateRow,
      "matchId" | "hero" | "role" | "result" | "deaths" | "bench"
    > = {
      matchId: row.matchId,
      hero: "?",
      role: "?",
      result: "L",
      deaths: undefined,
      bench: "none",
    };
    try {
      const match = mapStratzMatch(row.raw);
      const player = match.players.find((p) => p.steamAccountId === account);
      if (player === undefined || match.bracket === undefined) {
        throw new ReportRequestError(
          player === undefined ? "PLAYER_NOT_IN_MATCH" : "BRACKET_UNRESOLVED",
          "offline candidate skip",
        );
      }
      const benchmark = await benchmarkFor(player.heroId, match.bracket);
      const higherPair = bracketPairUp(match.bracket);
      const higherBenchmark =
        higherPair === undefined
          ? undefined
          : await benchmarkFor(player.heroId, higherPair);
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
      };

      const gate: string[] = [];
      const report = await composeReport({
        match,
        steamAccountId: account,
        benchmark,
        higherBenchmark,
        llm: undefined,
        locale: "uk",
        onLessonGateViolations: (violations) => {
          gate.push(...violations.map((v) => `rule ${v.rule}`));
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

  const header = `${"matchId".padEnd(12)} ${"hero".padEnd(20)} ${"role".padEnd(5)} W/L ${"deaths".padStart(6)} ${"bench".padEnd(5)} §1 §3 ${"focus".padEnd(17)} ${"kinds".padEnd(6)} ${"sev".padEnd(8)} note`;
  console.log(header);
  console.log("-".repeat(header.length));
  for (const c of candidates) {
    console.log(
      `${String(c.matchId).padEnd(12)} ${c.hero.padEnd(20)} ${c.role.padEnd(5)} ${c.result}   ${String(c.deaths ?? "—").padStart(6)} ${c.bench.padEnd(5)} ${c.s1 ? "✓" : "·"}  ${c.s3 ? "✓" : "·"}  ${c.focus.padEnd(17)} ${c.kinds.padEnd(6)} ${c.severities.padEnd(8)} ${c.note}`,
    );
  }

  const s1Count = candidates.filter((c) => c.s1).length;
  const s3Count = candidates.filter((c) => c.s3).length;
  const observationOnly = candidates.filter(
    (c) => !c.s1 && !c.s3 && c.kinds.startsWith("0C"),
  ).length;
  console.log(
    `\n${candidates.length} analyzed: ${s1Count} with a §1 lesson, ${s3Count} with a §3 lesson, ` +
      `${observationOnly} observation-only, ${skipped} skipped. 0 vendor calls made.`,
  );
} finally {
  await db.$client.end();
}
