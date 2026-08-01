/**
 * eval/storyProbe.ts — wave-12 pre-spec probe (SPEC-0018, the cheap half).
 *
 * Question: does letting the report ENGAGE the player's story close the
 * measured judge penalty («не відповів на гіпотезу» — 3 of 4 score drops,
 * 2026-07-27), and at what cost? Three variants over the 12 frozen cases,
 * two passes each (judge noise is ±1.5/case — single-run deltas are for
 * direction, not decimals):
 *
 * - V0 — today: the story reaches only the JUDGE; the report never sees it.
 * - V1 — the narrator receives the story as context with explicit
 *   acknowledge-don't-adopt rules; the shipped report carries `playerStory`.
 *   Risks measured: the model echoing story numbers (groundedness kill) and
 *   adopting the player's explanation as fact (printed for eyeballing).
 * - V2 — the narrator never sees the story; a deterministic acknowledgment
 *   sentence quoting it is prepended to the narrative, and the report
 *   carries `playerStory`. Zero new LLM behavior, zero gate risk.
 *
 * 0 vendor calls: frozen payloads + local LLM (narrator AND judge). Run
 * from eval/: `npx tsx storyProbe.ts`. Requires LM Studio loaded (RUNBOOK).
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  bracketPairUp,
  narratableInsights,
  verifyNarrativeGrounded,
  type NarrativeRequest,
  type Report,
} from "@dotacoach/core";
import { mapStratzHeroBenchmark, mapStratzMatch } from "@dotacoach/dota-client";
import { z } from "zod";

import { chatComplete } from "../apps/api/src/llm/localLlm";
import { buildNarrativeMessages } from "../apps/api/src/llm/prompt";
import { loadEnvFiles } from "../apps/api/src/env";
import { composeReport } from "../apps/api/src/services/reportService";
import { judgeReport, weightedScore, type MatchContext } from "./judge";

const HERE = dirname(fileURLToPath(import.meta.url));
const CASES_DIR = join(HERE, "cases");
const DATA_DIR = join(HERE, "cases", "data");
const PASSES = 2;

const caseSchema = z.object({
  matchId: z.number().int().positive(),
  steamAccountId: z.number().int().positive(),
  note: z.string().optional(),
  knownIssues: z.array(z.string()).optional(),
  playerStory: z.string().optional(),
});
type ProbeCase = z.infer<typeof caseSchema>;

// V1 candidate prompt block — the spec will freeze the final wording; the
// probe exists to measure THIS shape's behaviour.
const STORY_SYSTEM_RULES = `
- The player wrote their own account of this match. It is a HYPOTHESIS, not a finding: acknowledge it in at most one sentence and let the findings confirm, refute, or sharpen it. Never present the player's claims as facts, never adopt their explanations (internet, teammates, stronger opponents) unless a finding states the same thing, and never repeat numbers from their account — only numbers from the findings.`;

const ukAck = (story: string): string =>
  `Твоя версія гри: «${story}» — нижче те, що показують цифри цього матчу.`;

interface LlmConfig {
  baseUrl: string;
  model: string;
  timeoutMs: number;
}

function narratorConfig(): LlmConfig {
  const model = process.env.LLM_MODEL;
  if (process.env.LLM_PROVIDER !== "local" || model === undefined) {
    console.error("LLM_PROVIDER=local + LLM_MODEL required for this probe");
    process.exit(1);
  }
  return {
    baseUrl: process.env.LLM_BASE_URL ?? "http://127.0.0.1:1234/v1",
    model,
    timeoutMs: Number(process.env.LLM_TIMEOUT_MS ?? 20000),
  };
}

function judgeConfig(): LlmConfig {
  const model = process.env.JUDGE_MODEL;
  if (model === undefined || model === "") {
    console.error("JUDGE_MODEL required for this probe — it measures scores");
    process.exit(1);
  }
  return {
    baseUrl:
      process.env.JUDGE_BASE_URL ??
      process.env.LLM_BASE_URL ??
      "http://127.0.0.1:1234/v1",
    model,
    timeoutMs: Number(process.env.LLM_TIMEOUT_MS ?? 60000),
  };
}

/** The frozen-payload compose path, mirrored from eval/run.ts (template only —
 * the probe drives narrator calls itself, per variant). */
async function baseReport(c: ProbeCase): Promise<{
  report: Report;
  request: NarrativeRequest;
  matchSummary: string;
}> {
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

  const report = await composeReport({
    match,
    steamAccountId: c.steamAccountId,
    benchmark,
    higherBenchmark,
    locale: "uk",
  });
  const request: NarrativeRequest = {
    role: report.role,
    bracket: report.bracket,
    locale: report.locale,
    insights: narratableInsights(report.insights),
    focus: report.focus,
  };
  const matchSummary =
    `Duration ${Math.floor(match.durationSeconds / 60)}:${String(match.durationSeconds % 60).padStart(2, "0")}, ` +
    `player hero id ${me?.heroId}, ${report.role}, ${report.bracket} bracket, ` +
    `KDA ${me?.kills}/${me?.deaths}/${me?.assists}, ` +
    `${me?.won === true ? "won" : "lost"}.` +
    (c.note !== undefined ? ` Case note: ${c.note}` : "");
  return { report, request, matchSummary };
}

interface NarrationOutcome {
  narrative: string;
  source: "llm" | "template";
  gateKills: string[];
}

async function narrate(
  llm: LlmConfig,
  request: NarrativeRequest,
  template: string,
  story: string | undefined,
): Promise<NarrationOutcome> {
  const messages = buildNarrativeMessages(request);
  if (story !== undefined) {
    messages[0]!.content += STORY_SYSTEM_RULES;
    messages[1]!.content += `\n\nPlayer's own account of this match (hypothesis, not data):\n${story}`;
  }
  try {
    const narrative = await chatComplete(llm, messages);
    const gate = verifyNarrativeGrounded(narrative, request);
    if (!gate.grounded) {
      return {
        narrative: template,
        source: "template",
        gateKills: gate.violations.map((v) => `${v.kind}: ${v.detail}`),
      };
    }
    return { narrative: narrative.trim(), source: "llm", gateKills: [] };
  } catch (error) {
    return {
      narrative: template,
      source: "template",
      gateKills: [`llm error: ${(error as Error).message}`],
    };
  }
}

const avg = (xs: number[]): number =>
  xs.length === 0 ? NaN : xs.reduce((a, b) => a + b, 0) / xs.length;

async function main(): Promise<void> {
  loadEnvFiles(join(HERE, ".."));
  const llm = narratorConfig();
  const judge = judgeConfig();
  console.log(`storyProbe: narrator=${llm.model}, judge=${judge.model}\n`);

  const cases = readdirSync(CASES_DIR)
    .filter((f) => f.endsWith(".case.json"))
    .map((f) =>
      caseSchema.parse(JSON.parse(readFileSync(join(CASES_DIR, f), "utf8"))),
    );

  console.log("==== Story digit audit (gate-collision surface) ====");
  for (const c of cases) {
    const digits = c.playerStory?.match(/\d+/g) ?? [];
    if (digits.length > 0)
      console.log(
        `  ${c.matchId}: story carries numbers [${digits.join(", ")}]`,
      );
  }
  console.log(
    `  ${cases.filter((c) => (c.playerStory?.match(/\d+/g) ?? []).length > 0).length}/${cases.length} stories contain digits\n`,
  );

  const scores: Record<string, number[]> = { V0: [], V1: [], V2: [] };
  const gateKills: Record<string, number> = { V0: 0, V1: 0, V2: 0 };
  const printedNarratives: string[] = [];

  for (let pass = 1; pass <= PASSES; pass += 1) {
    console.log(`==== Pass ${pass}/${PASSES} ====`);
    console.log(
      "case          V0       V1       V2      (weighted judge score)",
    );
    for (const c of cases) {
      const story = c.playerStory;
      const { report, request, matchSummary } = await baseReport(c);
      const template = report.narrative;
      const ctx: MatchContext = {
        matchSummary,
        ...(c.knownIssues === undefined ? {} : { knownIssues: c.knownIssues }),
        ...(story === undefined ? {} : { playerStory: story }),
      };

      // V0 — today's pipeline.
      const v0 = await narrate(llm, request, template, undefined);
      gateKills.V0 += v0.gateKills.length > 0 ? 1 : 0;
      const v0Report: Report = {
        ...report,
        narrative: v0.narrative,
        narrativeSource: v0.source,
      };

      // V1 — narrator sees the story; report carries it.
      const v1 = await narrate(llm, request, template, story);
      gateKills.V1 += v1.gateKills.length > 0 ? 1 : 0;
      const v1Report = {
        ...report,
        narrative: v1.narrative,
        narrativeSource: v1.source,
        ...(story === undefined ? {} : { playerStory: story }),
      } as Report;
      if (pass === 1 && story !== undefined) {
        printedNarratives.push(
          `--- ${c.matchId} (${v1.source}${v1.gateKills.length > 0 ? `; GATE: ${v1.gateKills.join(" | ")}` : ""})\n` +
            `story: ${story}\n` +
            `V1: ${v1.narrative}`,
        );
      }

      // V2 — deterministic acknowledgment, narrator unchanged (reuse V0's).
      const v2Narrative =
        story === undefined ? v0.narrative : `${ukAck(story)} ${v0.narrative}`;
      const v2Report = {
        ...report,
        narrative: v2Narrative,
        narrativeSource: v0.source,
        ...(story === undefined ? {} : { playerStory: story }),
      } as Report;

      const [s0, s1, s2] = [
        weightedScore((await judgeReport(judge, v0Report, ctx)).scores),
        weightedScore((await judgeReport(judge, v1Report, ctx)).scores),
        weightedScore((await judgeReport(judge, v2Report, ctx)).scores),
      ];
      scores.V0!.push(s0);
      scores.V1!.push(s1);
      scores.V2!.push(s2);
      console.log(
        `${String(c.matchId).padEnd(12)}  ${s0.toFixed(2)}    ${s1.toFixed(2)}    ${s2.toFixed(2)}`,
      );
    }
  }

  console.log("\n==== Averages over all passes ====");
  for (const v of ["V0", "V1", "V2"] as const) {
    console.log(
      `${v}: avg ${avg(scores[v]!).toFixed(2)}  (n=${scores[v]!.length}, gate-kills ${gateKills[v]})`,
    );
  }

  console.log("\n==== V1 narratives (pass 1) — eyeball adoption/echo ====");
  for (const block of printedNarratives) console.log(`${block}\n`);
}

void main();
