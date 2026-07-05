/**
 * eval/hardChecks.ts — deterministic checks (ADR-0004 T1), no LLM, run on
 * every case. A failure here fails the case regardless of judge scores.
 */
import {
  verifyNarrativeGrounded,
  type NarrativeRequest,
  type Report,
} from "@dotacoach/core";

import { bannedGenericPhrases, constraints } from "./rubric";

export interface HardCheckResult {
  passed: boolean;
  failures: string[];
}

export function runHardChecks(
  report: Report,
  durationSeconds: number,
): HardCheckResult {
  const failures: string[] = [];

  const n = report.insights.length;
  if (n < constraints.minInsights || n > constraints.maxInsights) {
    failures.push(
      `insight count ${n} outside ${constraints.minInsights}-${constraints.maxInsights}`,
    );
  }
  const strengths = report.insights.filter(
    (i) => i.severity === "strength",
  ).length;
  if (strengths < constraints.minStrengths) {
    failures.push(`only ${strengths} strengths (schema wants >= 1)`);
  }
  if (report.nextGameFocus.trim().length === 0) {
    failures.push("nextGameFocus is empty");
  }

  for (const [index, insight] of report.insights.entries()) {
    const tag = `insight[${index}] (${insight.id})`;
    if (insight.evidence.trim().length === 0) {
      failures.push(`${tag}: empty evidence`);
    }
    const text = `${insight.suggestion} ${insight.title}`.toLowerCase();
    const banal = bannedGenericPhrases.find((p) =>
      text.includes(p.toLowerCase()),
    );
    // A banned phrase with no concrete number next to it = filler.
    if (banal !== undefined && !/\d/.test(insight.suggestion)) {
      failures.push(`${tag}: banal suggestion ("${banal}") without a number`);
    }
    for (const t of insight.timestamps) {
      if (t < 0 || t > durationSeconds) {
        failures.push(
          `${tag}: timestamp ${t}s outside [0, ${durationSeconds}]`,
        );
      }
    }
  }

  // The narrative must pass the SAME gate production uses — for the template
  // path too (a template that invents numbers is just as broken).
  const request: NarrativeRequest = {
    role: report.role,
    bracket: report.bracket,
    insights: report.insights,
    nextGameFocus: report.nextGameFocus,
  };
  const gate = verifyNarrativeGrounded(report.narrative, request);
  if (!gate.grounded) {
    failures.push(
      ...gate.violations.map((v) => `narrative ${v.kind}: ${v.detail}`),
    );
  }

  return { passed: failures.length === 0, failures };
}
