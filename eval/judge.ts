/**
 * eval/judge.ts — LLM-as-judge (ADR-0004 T2).
 *
 * A separate layer from the product: the judge is never the same call that
 * produced the report. With no Anthropic budget (founder, 2026-07-05) the
 * judge runs on the local OpenAI-compatible server through the SAME transport
 * the product uses (chatComplete — parity of code paths). An 8–9B judge is a
 * weak grader: treat its scores as regression signal between prompt versions,
 * not absolute truth; final quality checks happen interactively on real
 * Claude per ADR-0002.
 *
 * Configure with JUDGE_MODEL (+ optional JUDGE_BASE_URL). Unset → judge
 * skipped, hard checks still run.
 */
import type { Report } from "@dotacoach/core";
import { z } from "zod";

import { chatComplete } from "../apps/api/src/llm/localLlm";
import { judgeDimensions } from "./rubric";

export interface MatchContext {
  /** Human-readable digest so the judge can verify correctness. */
  matchSummary: string;
  /** Known real issues in this match (case md) — recall check. */
  knownIssues?: string[];
  /** Player's own memory of the game — a hypothesis, never ground truth. */
  playerStory?: string;
}

export interface JudgeVerdict {
  scores: Record<string, number>;
  overallNote: string;
}

export interface JudgeConfig {
  baseUrl: string;
  model: string;
  timeoutMs: number;
}

const verdictSchema = z.object({
  scores: z.record(z.string(), z.number().min(1).max(5)),
  overallNote: z.string(),
});

/** Exported so judge-comparison experiments can feed IDENTICAL prompts to other graders. */
export function buildJudgePrompt(report: Report, ctx: MatchContext): string {
  const dims = judgeDimensions
    .map((d) => `- ${d.key} (weight ${d.weight}): ${d.description}`)
    .join("\n");
  const known =
    ctx.knownIssues !== undefined && ctx.knownIssues.length > 0
      ? `\nKnown real issues in this match (check the report surfaces them):\n${ctx.knownIssues
          .map((issue) => `- ${issue}`)
          .join("\n")}\n`
      : "";
  const story =
    ctx.playerStory !== undefined && ctx.playerStory.length > 0
      ? `\nPlayer's own memory of this match (a HYPOTHESIS, not ground truth — reward a report whose numbers confirm, refute, or sharpen it; do not reward mere agreement with the player):\n${ctx.playerStory}\n`
      : "";
  const language = (report.locale ?? "en") === "uk" ? "Ukrainian" : "English";
  return `You are grading a post-match Dota 2 coaching report.
The report's user-facing text is written in ${language} (hero names and rank/bracket names stay in English). Grade the content against the rubric; do not penalize the language choice.

Match context:
${ctx.matchSummary}
${known}${story}
Report under review (JSON):
${JSON.stringify(report, null, 2)}

Score each dimension 1-5 (integers):
${dims}

Answer with ONLY this JSON, no markdown fences, no extra text:
{"scores":{${judgeDimensions.map((d) => `"${d.key}":<1-5>`).join(",")}},"overallNote":"<one blunt sentence on the report's biggest weakness or strength>"}`;
}

export async function judgeReport(
  config: JudgeConfig,
  report: Report,
  ctx: MatchContext,
): Promise<JudgeVerdict> {
  const raw = await chatComplete(
    {
      baseUrl: config.baseUrl,
      model: config.model,
      timeoutMs: config.timeoutMs,
    },
    [{ role: "user", content: buildJudgePrompt(report, ctx) }],
  );
  // Small local models love to wrap JSON in fences anyway — strip and parse.
  const stripped = raw.replace(/```(?:json)?/g, "").trim();
  const start = stripped.indexOf("{");
  const end = stripped.lastIndexOf("}");
  if (start === -1 || end <= start) {
    throw new Error(`Judge answered with no JSON object: ${raw.slice(0, 120)}`);
  }
  const verdict = verdictSchema.parse(
    JSON.parse(stripped.slice(start, end + 1)),
  );
  return verdict;
}

/** Weighted 1–5 score across the rubric dimensions (missing key = 0). */
export function weightedScore(scores: Record<string, number>): number {
  return judgeDimensions.reduce(
    (sum, d) => sum + (scores[d.key] ?? 0) * d.weight,
    0,
  );
}
