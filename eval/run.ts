/**
 * eval/run.ts — report quality eval harness (ADR-0004 T1/T2, SPEC-0001 v1b).
 *
 * PARITY WITH PRODUCTION (the point of this file): the runner calls the SAME
 * composeReport pipeline the api serves users with — same detectors, same
 * groundedness gate, same prompt, same local-LLM transport. We measure what
 * users get, not what some other model would produce.
 *
 * FROZEN INPUT: match (and benchmark) payloads live in eval/cases/data/ and
 * are never re-fetched — between runs only the code/prompt changes, so a
 * score delta is a real regression, not input drift.
 *
 * Run:  pnpm eval [-- --label "v1b-first-prompt"]
 * LLM narrative on: set LLM_PROVIDER=local + LLM_MODEL (else template path).
 * Judge on: set JUDGE_MODEL (+ optional JUDGE_BASE_URL).
 *
 * Discipline: every prompt change → eval run (compare against latest.json).
 */
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  stripRenderRefs,
  bracketPairUp,
  formatMatchClock,
  type LlmCoach,
  type Report,
} from "@dotacoach/core";
import { mapStratzHeroBenchmark, mapStratzMatch } from "@dotacoach/dota-client";
import { z } from "zod";

import { loadEnvFiles } from "../apps/api/src/env";
import { createLocalLlmCoach } from "../apps/api/src/llm/localLlm";
import { composeReport } from "../apps/api/src/services/reportService";
import { judgeReport, weightedScore, type MatchContext } from "./judge";
import { runHardChecks, type HardCheckResult } from "./hardChecks";
import { passThreshold } from "./rubric";

const HERE = dirname(fileURLToPath(import.meta.url));
const CASES_DIR = join(HERE, "cases");
const DATA_DIR = join(CASES_DIR, "data");
const RESULTS_DIR = join(HERE, "results");
/**
 * A case's judge-score drop beyond this is listed as a regression SIGNAL in
 * the report (never an exit code — measured per-case retest noise is ±1.5,
 * so single-case drops are for human eyes, not automation).
 */
const REGRESSION_DELTA = 0.3;

const caseSchema = z.object({
  matchId: z.number().int().positive(),
  steamAccountId: z.number().int().positive(),
  note: z.string().optional(),
  knownIssues: z.array(z.string()).optional(),
  /**
   * The player's own memory of the game (Ukrainian, a few sentences) — a
   * hypothesis for the report to confirm or refute, never ground truth
   * (see cases/README.md). Fed to the judge alongside knownIssues.
   */
  playerStory: z.string().optional(),
  /**
   * Machine-checkable expectations (SPEC-0003): asserted as hard checks so
   * a migration that flips an insight's kind or breaks the focus fails the
   * run, not just the judge's mood.
   */
  expect: z
    .object({
      insightKinds: z
        .record(z.string(), z.enum(["coaching", "observation"]))
        .optional(),
      focus: z
        .object({
          metricId: z.string(),
          comparator: z.enum(["<=", ">="]),
          target: z.number(),
          insightId: z.string(),
        })
        .optional(),
    })
    .optional(),
});
type EvalCase = z.infer<typeof caseSchema>;

/** Compares a report against the case's machine expectations (SPEC-0003). */
function checkExpectations(c: EvalCase, report: Report): string[] {
  const failures: string[] = [];
  const expectations = c.expect;
  if (expectations === undefined) return failures;
  for (const [insightId, kind] of Object.entries(
    expectations.insightKinds ?? {},
  )) {
    const insight = report.insights.find((i) => i.id === insightId);
    if (insight === undefined) {
      failures.push(`expected insight "${insightId}" missing from the report`);
    } else if (insight.kind !== kind) {
      failures.push(
        `insight "${insightId}" is ${insight.kind}, expected ${kind}`,
      );
    }
  }
  if (expectations.focus !== undefined) {
    const got = report.focus;
    const want = expectations.focus;
    if (
      got === undefined ||
      got.metricId !== want.metricId ||
      got.comparator !== want.comparator ||
      got.target !== want.target ||
      got.insightId !== want.insightId
    ) {
      failures.push(
        `focus ${JSON.stringify(got ?? null)} != expected ${JSON.stringify(want)}`,
      );
    }
  }
  return failures;
}

interface CaseResult {
  matchId: number;
  narrativeSource: Report["narrativeSource"] | "ERROR";
  hard: HardCheckResult;
  judgeScores: Record<string, number>;
  weightedScore: number;
  judgeNote: string;
}

function loadCases(): EvalCase[] {
  const files = readdirSync(CASES_DIR).filter((f) => f.endsWith(".case.json"));
  if (files.length === 0) {
    console.error(
      "No *.case.json in eval/cases/ — freeze one with pnpm --filter @dotacoach/eval freeze",
    );
    process.exit(1);
  }
  return files.map((file) =>
    caseSchema.parse(JSON.parse(readFileSync(join(CASES_DIR, file), "utf8"))),
  );
}

function buildLlm(): LlmCoach | undefined {
  if (process.env.LLM_PROVIDER !== "local") return undefined;
  const model = process.env.LLM_MODEL;
  if (model === undefined || model === "") return undefined;
  return createLocalLlmCoach({
    baseUrl: process.env.LLM_BASE_URL ?? "http://127.0.0.1:1234/v1",
    model,
    timeoutMs: Number(process.env.LLM_TIMEOUT_MS ?? 20000),
  });
}

function buildJudgeConfig() {
  const model = process.env.JUDGE_MODEL;
  if (model === undefined || model === "") return undefined;
  return {
    baseUrl:
      process.env.JUDGE_BASE_URL ??
      process.env.LLM_BASE_URL ??
      "http://127.0.0.1:1234/v1",
    model,
    timeoutMs: Number(process.env.LLM_TIMEOUT_MS ?? 60000),
  };
}

function buildMatchContext(
  raw: unknown,
  c: EvalCase,
  report: Report,
): MatchContext {
  const match = mapStratzMatch(raw);
  const me = match.players.find((p) => p.steamAccountId === c.steamAccountId);
  return {
    matchSummary:
      `Duration ${formatMatchClock(match.durationSeconds)}, ` +
      `player hero id ${me?.heroId}, ${report.role}, ${report.bracket} bracket, ` +
      `KDA ${me?.kills}/${me?.deaths}/${me?.assists}, ` +
      `${me?.won === true ? "won" : "lost"}.` +
      (c.note !== undefined ? ` Case note: ${c.note}` : ""),
    knownIssues: c.knownIssues,
    playerStory: c.playerStory,
  };
}

async function runCase(
  c: EvalCase,
  llm: LlmCoach | undefined,
  judge: ReturnType<typeof buildJudgeConfig>,
): Promise<CaseResult> {
  const raw = JSON.parse(
    readFileSync(join(DATA_DIR, `${c.matchId}.json`), "utf8"),
  ) as unknown;
  const match = mapStratzMatch(raw);
  const me = match.players.find((p) => p.steamAccountId === c.steamAccountId);

  const benchmarkFile = join(DATA_DIR, `${c.matchId}.benchmark.json`);
  const benchmark =
    existsSync(benchmarkFile) && me !== undefined && match.bracket !== undefined
      ? mapStratzHeroBenchmark(
          JSON.parse(readFileSync(benchmarkFile, "utf8")),
          me.heroId,
          match.bracket,
          me.role,
        )
      : undefined;

  // One pair up (SPEC-0005 §3) — frozen next to the own-pair benchmark, and
  // read as the SAME role, or §3's pool-symmetry guard silences it.
  const higherBracket =
    match.bracket === undefined ? undefined : bracketPairUp(match.bracket);
  const higherFile = join(DATA_DIR, `${c.matchId}.benchmark-higher.json`);
  const higherBenchmark =
    existsSync(higherFile) && me !== undefined && higherBracket !== undefined
      ? mapStratzHeroBenchmark(
          JSON.parse(readFileSync(higherFile, "utf8")),
          me.heroId,
          higherBracket,
          me.role,
        )
      : undefined;

  // PARITY: the exact production pipeline over the frozen payload. Production
  // degrades on a lesson-gate violation (sanitizeReportLessons), so the
  // sanitized report always passes validateReportLessonGate — the callback is
  // the only way eval can see the violation and fail the case (SPEC-0003
  // release gate: fail, not warn).
  const gateViolations: string[] = [];
  const report = await composeReport({
    match,
    steamAccountId: c.steamAccountId,
    benchmark,
    higherBenchmark,
    // The product default (SPEC-0007): eval measures what the first users
    // see. Judged runs before the uk switch are not comparable.
    // EVAL_LOCALE=en runs a DIAGNOSTIC pass (judge language-sensitivity
    // measurements) — never the baseline.
    locale: process.env["EVAL_LOCALE"] === "en" ? "en" : "uk",
    // SPEC-0018: the case's story enters the pipeline the way a user's
    // would — acknowledged in the narrative, never seen by the narrator.
    // Judged runs before this wave are not comparable.
    playerStory: c.playerStory,
    llm,
    warn: (message) => console.warn(`  [warn] ${message}`),
    onLessonGateViolations: (violations) => {
      gateViolations.push(
        ...violations.map(
          (v) => `lesson gate rule ${v.rule} (degraded in prod): ${v.detail}`,
        ),
      );
    },
  });

  // SPEC-0031: refs are persistence plumbing — the judged/checked shape is
  // the SERVED one, byte-identical to the pre-refactor report.
  const served = stripRenderRefs(report);
  const hard = runHardChecks(served, match.durationSeconds);
  const expectationFailures = [
    ...gateViolations,
    ...checkExpectations(c, served),
  ];
  if (expectationFailures.length > 0) {
    hard.failures.push(...expectationFailures);
    hard.passed = false;
  }
  let judgeScores: Record<string, number> = {};
  let judgeNote =
    judge === undefined ? "judge skipped (JUDGE_MODEL unset)" : "";
  let ws = 0;
  if (judge !== undefined) {
    const verdict = await judgeReport(
      judge,
      served,
      buildMatchContext(raw, c, served),
    );
    judgeScores = verdict.scores;
    judgeNote = verdict.overallNote;
    ws = weightedScore(verdict.scores);
  }
  return {
    matchId: c.matchId,
    narrativeSource: report.narrativeSource,
    hard,
    judgeScores,
    weightedScore: ws,
    judgeNote,
  };
}

async function main(): Promise<void> {
  loadEnvFiles(join(HERE, ".."));
  const labelIndex = process.argv.indexOf("--label");
  const label =
    (labelIndex > -1 ? process.argv[labelIndex + 1] : undefined) ??
    new Date().toISOString().slice(0, 19).replace(/[T:]/g, "-");

  const llm = buildLlm();
  const judge = buildJudgeConfig();
  console.log(
    `eval: narrative=${llm !== undefined ? "llm" : "template"}, judge=${judge?.model ?? "off"}\n`,
  );

  const results: CaseResult[] = [];
  for (const c of loadCases()) {
    process.stdout.write(`> ${c.matchId} ... `);
    try {
      const result = await runCase(c, llm, judge);
      results.push(result);
      console.log(
        `${result.hard.passed ? "hard ok" : "HARD FAIL"}` +
          (judge !== undefined
            ? ` | score ${result.weightedScore.toFixed(2)}`
            : "") +
          ` | narrative: ${result.narrativeSource}`,
      );
    } catch (error) {
      results.push({
        matchId: c.matchId,
        narrativeSource: "ERROR",
        hard: {
          passed: false,
          failures: [`run error: ${(error as Error).message}`],
        },
        judgeScores: {},
        weightedScore: 0,
        judgeNote: "RUN ERROR",
      });
      console.log(`ERROR: ${(error as Error).message}`);
    }
  }

  const hardFails = results.filter((r) => !r.hard.passed);
  const judged = judge !== undefined;
  const avg = judged
    ? results.reduce((s, r) => s + r.weightedScore, 0) / results.length
    : undefined;
  // The judge is a SIGNAL, not a gate (founder decision 2026-07-18): with the
  // 12-case set the local 9B judge's retest noise measured ±1.5 per case and
  // ~0.2 on the average for identical code — an absolute threshold decides by
  // lottery. PASS/FAIL comes from the deterministic layer only (hard checks +
  // per-case expect blocks); the judge's average, per-case scores and
  // regressions are reported for humans to read. passThreshold remains as the
  // reference line the signal is printed against.
  const overallPass = hardFails.length === 0;

  // Regressions vs the previous run (judge scores only make sense when judged).
  const latestFile = join(RESULTS_DIR, "latest.json");
  let regressions: { matchId: number; prev: number; now: number }[] = [];
  if (judged && existsSync(latestFile)) {
    const prev = JSON.parse(readFileSync(latestFile, "utf8")) as {
      results?: CaseResult[];
    };
    const prevById = new Map(
      (prev.results ?? [])
        .filter((r) => Object.keys(r.judgeScores).length > 0)
        .map((r) => [r.matchId, r.weightedScore]),
    );
    regressions = results
      .filter((r) => {
        const before = prevById.get(r.matchId);
        return (
          before !== undefined && r.weightedScore < before - REGRESSION_DELTA
        );
      })
      .map((r) => ({
        matchId: r.matchId,
        prev: prevById.get(r.matchId) ?? 0,
        now: r.weightedScore,
      }));
  }

  if (!existsSync(RESULTS_DIR)) mkdirSync(RESULTS_DIR, { recursive: true });
  writeFileSync(
    latestFile,
    JSON.stringify(
      { label, ranAt: new Date().toISOString(), avg, overallPass, results },
      null,
      2,
    ),
  );

  const lines = [
    `# Report eval — ${label}`,
    ``,
    `**Verdict (deterministic gate):** ${overallPass ? "PASS" : "FAIL"}`,
    avg !== undefined
      ? `**Judge signal (not a gate):** avg ${avg.toFixed(2)} / 5 (reference ${passThreshold}; measured retest noise ±1.5/case, ~0.2 on the average)`
      : `**Judge:** skipped (hard checks only)`,
    `**Hard fails:** ${hardFails.length} / ${results.length}`,
    ``,
    `## Judge-score drops vs previous run (signal)`,
    regressions.length > 0
      ? regressions
          .map(
            (r) =>
              `- ${r.matchId}: ${r.prev.toFixed(2)} -> ${r.now.toFixed(2)}`,
          )
          .join("\n")
      : "_None._",
    ``,
    `## Cases`,
    `| Match | Narrative | Hard | Score | Note |`,
    `|---|---|:---:|---:|---|`,
    ...results.map(
      (r) =>
        `| ${r.matchId} | ${r.narrativeSource} | ${r.hard.passed ? "ok" : `FAIL: ${r.hard.failures.join("; ")}`} | ${
          judged ? r.weightedScore.toFixed(2) : "—"
        } | ${r.judgeNote} |`,
    ),
  ];
  const reportFile = join(
    RESULTS_DIR,
    `report-${label.replace(/[^a-z0-9_-]/gi, "_")}.md`,
  );
  writeFileSync(reportFile, lines.join("\n"));

  console.log(
    `\n${overallPass ? "PASS" : "FAIL"} (deterministic gate)` +
      (avg !== undefined
        ? ` — judge signal avg ${avg.toFixed(2)}${regressions.length > 0 ? `, ${regressions.length} case drop(s) > ${REGRESSION_DELTA}` : ""}`
        : " — hard checks only") +
      `\nreport: ${reportFile}`,
  );
  if (!overallPass) process.exit(1);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
