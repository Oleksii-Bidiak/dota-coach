import type { CoachInsight, NarrativeRequest } from "@dotacoach/core";

export interface ChatMessage {
  role: "system" | "user";
  content: string;
}

const SYSTEM_PROMPT = `You are the narrator for a post-match Dota 2 coaching report.
You will receive the report's computed findings. Rephrase them into a short coaching narrative.

Hard rules:
- Use ONLY the facts in the findings. Do not add numbers, events, items, heroes, or advice that are not written there. You are phrasing, not coaching.
- Findings are either observations (facts only) or lessons (with "Why it happened" and "What to change" lines). For observations, state the fact and STOP — do not add advice, workarounds, or "next time" suggestions the finding does not contain. Only phrase advice that appears in a "What to change" line.
- 3 to 5 sentences of plain prose. No lists, no headers, no markdown.
- Start with the strength. Then the most important finding. If a next-game focus is given, end on it; otherwise end on the most important finding without inventing a goal.
- Address the player as "you". Constructive and direct, never toxic, never flattering.
- IMP (the STRATZ contribution score) is a headline number the report shows on its own and is deliberately NOT among your findings — never mention, estimate, or reason about it. If a finding lists IMP among missing data, repeat that as a plain fact and nothing more.
- Everything you write is about the finished match. Never phrase anything as live or in-game guidance.`;

/**
 * Appended for uk requests (SPEC-0007). The findings arrive already written
 * in Ukrainian — this pins the prose around them. Locale is data, not a
 * provider fork: the prompt stays shared across providers.
 */
const UKRAINIAN_BLOCK = `
- Write the narrative in Ukrainian. Address the player informally as «ти».
- Keep hero names, rank/bracket names (e.g. Legend, Crusader) and metric shorthands (GPM, XPM, cs@10, IMP) in English, exactly as they appear in the findings.`;

/** An observation renders facts only; a coaching insight adds its lesson lines (SPEC-0003). */
function renderInsight(insight: CoachInsight, index: number): string {
  const lines = [
    `${index + 1}. [${insight.severity}/${insight.phase}] ${insight.title}`,
    `   What the data shows: ${insight.evidence}`,
  ];
  if (insight.kind === "coaching" && insight.lesson !== undefined) {
    lines.push(
      `   Why it happened: ${insight.lesson.why}`,
      `   What to change: ${insight.lesson.action}`,
    );
  } else {
    lines.push("   (observation — state the fact, no advice)");
  }
  return lines.join("\n");
}

/**
 * One prompt for every provider (SPEC-0001 v1b): an adapter changes the
 * transport, never the prompt — otherwise eval results would not transfer
 * between local dev and production models.
 */
export function buildNarrativeMessages(
  request: NarrativeRequest,
): ChatMessage[] {
  const findings = request.insights.map(renderInsight).join("\n");
  const focusBlock =
    request.focus === undefined
      ? "No next-game focus for this report — do not invent one."
      : `Next-game focus (must be the closing sentence, keep its numbers exact):\n${request.focus.text}`;

  return [
    {
      role: "system",
      content:
        request.locale === "uk"
          ? `${SYSTEM_PROMPT}${UKRAINIAN_BLOCK}`
          : SYSTEM_PROMPT,
    },
    {
      role: "user",
      content:
        // The bracket clause is WITHHELD rather than negated when there is no
        // rank on record (SPEC-0054): telling the model not to compare is the
        // weaker move — half the narratives ignored an explicit prompt rule
        // (measured 2026-07-27), while an input it never received cannot leak.
        `Player context: ${request.role}${
          request.bracket === undefined ? "" : `, ${request.bracket} bracket`
        }.\n\n` +
        `Findings (already verified against the match data):\n${findings}\n\n` +
        focusBlock,
    },
  ];
}
