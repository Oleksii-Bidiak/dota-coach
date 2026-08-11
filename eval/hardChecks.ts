/**
 * eval/hardChecks.ts — deterministic checks (ADR-0004 T1), no LLM, run on
 * every case. A failure here fails the case regardless of judge scores.
 * SPEC-0003 rules 1-3/6 are enforced by calling the core
 * validateReportLessonGate — one home for the rules, eval stays a thin
 * consumer.
 */
import {
  validateReportLessonGate,
  verifyNarrativeGrounded,
  type NarrativeRequest,
  type Report,
} from "@dotacoach/core";

import { bannedGenericPhrases, constraints } from "./rubric";

/** Dota's pre-game lasts 90s; deaths before the horn carry negative clocks. */
const PREGAME_FLOOR_SECONDS = -90;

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

  // SPEC-0003 rules 1-3 and 6: coaching ⇔ complete lesson, action carries a
  // number/trigger, observations carry zero advice, focus resolves to a
  // shipped insight. An ABSENT focus is valid (silence beats a fake goal).
  const gateResult = validateReportLessonGate(report);
  failures.push(
    ...gateResult.violations.map(
      (v) => `lesson gate rule ${v.rule}: ${v.detail}`,
    ),
  );

  for (const [index, insight] of report.insights.entries()) {
    const tag = `insight[${index}] (${insight.id})`;
    if (insight.evidence.trim().length === 0) {
      failures.push(`${tag}: empty evidence`);
    }
    // Banal filler is filler even when a number is present — stricter than
    // the pre-0003 digit escape, per «урок або мовчання». Swept over
    // title/evidence of EVERY insight (the pre-0003 coverage) and lesson
    // text; the lesson gate's rule 3 covers only its own 8-phrase blacklist.
    const insightText = [
      insight.title,
      insight.evidence,
      insight.lesson?.why ?? "",
      insight.lesson?.action ?? "",
    ]
      .join(" ")
      .toLowerCase();
    const banal = bannedGenericPhrases.find((p) =>
      insightText.includes(p.toLowerCase()),
    );
    if (banal !== undefined) {
      failures.push(`${tag}: banal insight text ("${banal}")`);
    }
    for (const t of insight.timestamps) {
      // Dota's clock runs negative before the horn (pre-game is 90s) — a
      // death at -23s is real data, not corruption. Found by the golden set
      // 2026-07-18: two frozen matches carry pre-horn deaths.
      if (t < PREGAME_FLOOR_SECONDS || t > durationSeconds) {
        failures.push(
          `${tag}: timestamp ${t}s outside [${PREGAME_FLOOR_SECONDS}, ${durationSeconds}]`,
        );
      }
    }
  }

  // The narrative must pass the SAME gate production uses — for the template
  // path too (a template that invents numbers is just as broken). Deliberately
  // the FULL insight set, not the narrator's payload: production withholds
  // match context from the LLM (`narratableInsights`), but the template
  // narrative may legitimately state it, and filtering here would fail it as
  // an ungrounded number. For the LLM path the full set is strictly more
  // permissive, so nothing production rejected can slip through here.
  // (Until SPEC-0051 the withheld finding this described was the IMP headline;
  // the reasoning is unchanged, only the example is gone.)
  const request: NarrativeRequest = {
    role: report.role,
    bracket: report.bracket,
    // SPEC-0018: locale + story let the gate strip the byte-exact
    // acknowledgment sentence — the quoted story is the player's words. Any
    // OTHER story echo (numbers included) still fails, same as production.
    ...(report.locale === undefined ? {} : { locale: report.locale }),
    ...(report.playerStory === undefined
      ? {}
      : { playerStory: report.playerStory }),
    insights: report.insights,
    focus: report.focus,
  };
  const gate = verifyNarrativeGrounded(report.narrative, request);
  if (!gate.grounded) {
    failures.push(
      ...gate.violations.map((v) => `narrative ${v.kind}: ${v.detail}`),
    );
  }

  return { passed: failures.length === 0, failures };
}
