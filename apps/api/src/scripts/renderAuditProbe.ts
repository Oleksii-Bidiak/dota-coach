import { parseArgs } from "node:util";

import type {
  HeroBenchmark,
  MatchPlayback,
  Report,
  Role,
} from "@dotacoach/core";
import {
  DotaClientError,
  mapStratzHeroBenchmark,
  mapStratzMatch,
  mapStratzPlayback,
} from "@dotacoach/dota-client";
import { eq } from "drizzle-orm";

import { createDb } from "../db";
import { corpusLabels, matches, matchPlayback } from "../db/schema";
import { loadEnv, loadEnvFiles } from "../env";
import { createPostgresVendorCache } from "../cache/postgresVendorCache";
import {
  canonicalJson,
  renderStructuredReport,
  stripRenderRefs,
  structureReport,
} from "@dotacoach/core";

import { composeReport, ReportRequestError } from "../services/reportService";

/**
 * Render/size audit probe (wave 13, pre-ADR-0011). The decision on the
 * table: how to remove the «generated in the wrong language → pay to
 * regenerate» edge. Options price differently depending on facts this
 * probe measures over the corpus, 0 vendor calls:
 *
 * 1. How big is a stored report, and what share of it is RENDERED text
 *    (narrative + titles + evidence + lessons + focus)? — the cost of
 *    storing a second locale's strings (option C) is bounded by this.
 * 2. Is the report structure locale-invariant? Compose the same match in
 *    uk and en and diff everything EXCEPT strings (ids, kinds, severities,
 *    timestamps, metrics, focus numbers). If anything structural differs,
 *    both C and any params-based re-render (option E) are unsound.
 * 3. Is the template pipeline byte-deterministic? Compose the same match
 *    twice and byte-compare — render-at-display in ANY form assumes it.
 */

const FOUNDER_STEAM32 = 1_088_267_496;
// 100 years — "any age" without overflowing the pg timestamp math
// (Number.MAX_SAFE_INTEGER makes `new Date(now - maxAge)` invalid).
const BENCHMARK_ANY_AGE_MS = 100 * 365 * 24 * 60 * 60 * 1000;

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
const cache = createPostgresVendorCache(db);

const bytes = (value: unknown): number =>
  Buffer.byteLength(JSON.stringify(value), "utf8");

/** Every user-visible rendered string in a report, concatenated. */
function renderedText(report: Report): string {
  const parts: string[] = [report.narrative];
  if (report.focus !== undefined) parts.push(report.focus.text);
  for (const insight of report.insights) {
    parts.push(insight.title, insight.evidence);
    if (insight.lesson !== undefined) {
      parts.push(insight.lesson.why, insight.lesson.action);
    }
  }
  return parts.join("");
}

/** The report with every rendered string blanked — the structural skeleton. */
function skeleton(report: Report): unknown {
  return {
    ...report,
    locale: undefined,
    narrative: "",
    focus:
      report.focus === undefined ? undefined : { ...report.focus, text: "" },
    insights: report.insights.map((insight) => ({
      ...insight,
      title: "",
      evidence: "",
      lesson: undefined,
      // Lesson SOURCE is structural; its text is not.
      lessonSource: insight.lesson?.source,
    })),
  };
}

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
  return `n=${sorted.length}  p25=${percentile(sorted, 25).toFixed(0)}  p50=${percentile(sorted, 50).toFixed(0)}  p75=${percentile(sorted, 75).toFixed(0)}  max=${sorted[sorted.length - 1]}`;
};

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
    .leftJoin(matchPlayback, eq(matchPlayback.matchId, corpusLabels.matchId))
    .where(eq(corpusLabels.cohort, cohort));
  console.log(`${rows.length} corpus matches in cohort ${cohort}\n`);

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
        if (!(error instanceof DotaClientError)) throw error;
        benchmark = undefined;
      }
      benchmarkCache.set(key, benchmark);
    }
    return benchmarkCache.get(key);
  }

  const reportBytesAll: number[] = [];
  const renderedBytesAll: number[] = [];
  const altRenderedBytesAll: number[] = [];
  let composed = 0;
  let skipped = 0;
  let structuralMismatches = 0;
  let nonDeterministic = 0;
  let roundTripMismatches = 0;
  const mismatchExamples: string[] = [];

  for (const row of rows) {
    let playback: MatchPlayback | undefined;
    try {
      playback =
        row.playbackRaw === null
          ? undefined
          : mapStratzPlayback(row.playbackRaw);
    } catch {
      playback = undefined;
    }
    try {
      const match = mapStratzMatch(row.raw);
      const me = match.players.find((p) => p.steamAccountId === account);
      if (me === undefined || match.bracket === undefined) {
        skipped += 1;
        continue;
      }
      const benchmark = await benchmarkFor(me.heroId, match.bracket, me.role);
      const compose = (locale: "uk" | "en"): Promise<Report> =>
        composeReport({
          match,
          steamAccountId: account,
          benchmark,
          locale,
          playback,
        });

      const uk1 = await compose("uk");
      const uk2 = await compose("uk");
      const en = await compose("en");
      composed += 1;

      if (JSON.stringify(uk1) !== JSON.stringify(uk2)) nonDeterministic += 1;
      // SPEC-0031 corpus-wide equality gate: the structured round-trip must
      // reproduce the served report exactly.
      if (
        canonicalJson(renderStructuredReport(structureReport(uk1), "uk")) !==
        canonicalJson(stripRenderRefs(uk1))
      ) {
        roundTripMismatches += 1;
      }
      if (JSON.stringify(skeleton(uk1)) !== JSON.stringify(skeleton(en))) {
        structuralMismatches += 1;
        if (mismatchExamples.length < 3) {
          mismatchExamples.push(String(row.matchId));
        }
      }

      reportBytesAll.push(bytes(uk1));
      renderedBytesAll.push(Buffer.byteLength(renderedText(uk1), "utf8"));
      altRenderedBytesAll.push(Buffer.byteLength(renderedText(en), "utf8"));
    } catch (error) {
      if (error instanceof ReportRequestError) {
        skipped += 1;
        continue;
      }
      throw error;
    }
  }

  const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);
  console.log(`composed ${composed}, skipped ${skipped} (ineligible)\n`);
  console.log(`report JSON bytes (uk):      ${summarize(reportBytesAll)}`);
  console.log(`rendered-string bytes (uk):  ${summarize(renderedBytesAll)}`);
  console.log(`rendered-string bytes (en):  ${summarize(altRenderedBytesAll)}`);
  console.log(
    `rendered share of the row:   ${((sum(renderedBytesAll) / sum(reportBytesAll)) * 100).toFixed(1)}% (aggregate)`,
  );
  console.log(
    `option C storage cost:       +${((sum(altRenderedBytesAll) / sum(reportBytesAll)) * 100).toFixed(1)}% per row (aggregate; the en strings next to a uk report)`,
  );
  console.log(
    `\nstructure locale-invariant:  ${structuralMismatches === 0 ? "YES — every skeleton identical across uk/en" : `NO — ${structuralMismatches}/${composed} differ (e.g. ${mismatchExamples.join(", ")})`}`,
  );
  console.log(
    `structured round-trip:       ${roundTripMismatches === 0 ? "YES — render(structure(r)) canonical-identical on every report" : `NO — ${roundTripMismatches}/${composed} mismatch`}`,
  );
  console.log(
    `template byte-determinism:   ${nonDeterministic === 0 ? "YES — every uk double-compose byte-identical" : `NO — ${nonDeterministic}/${composed} differ`}`,
  );
} finally {
  await db.$client.end();
}
