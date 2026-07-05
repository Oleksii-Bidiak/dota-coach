import type { NarrativeRequest } from "@dotacoach/core";

export interface ChatMessage {
  role: "system" | "user";
  content: string;
}

const SYSTEM_PROMPT = `You are the narrator for a post-match Dota 2 coaching report.
You will receive the report's computed findings. Rephrase them into a short coaching narrative.

Hard rules:
- Use ONLY the facts in the findings. Do not add numbers, events, items, heroes, or advice that are not written there. You are phrasing, not coaching.
- 3 to 5 sentences of plain prose. No lists, no headers, no markdown.
- Start with the strength. Then the most important fix. End with the next-game focus.
- Address the player as "you". Constructive and direct, never toxic, never flattering.
- Everything you write is about the finished match. Never phrase anything as live or in-game guidance.`;

/**
 * One prompt for every provider (SPEC-0001 v1b): an adapter changes the
 * transport, never the prompt — otherwise eval results would not transfer
 * between local dev and production models.
 */
export function buildNarrativeMessages(
  request: NarrativeRequest,
): ChatMessage[] {
  const findings = request.insights
    .map(
      (insight, index) =>
        `${index + 1}. [${insight.severity}/${insight.phase}] ${insight.title}\n` +
        `   What the data shows: ${insight.evidence}\n` +
        `   Suggestion: ${insight.suggestion}`,
    )
    .join("\n");

  return [
    { role: "system", content: SYSTEM_PROMPT },
    {
      role: "user",
      content:
        `Player context: ${request.role}, ${request.bracket} bracket.\n\n` +
        `Findings (already verified against the match data):\n${findings}\n\n` +
        `Next-game focus (must be the closing sentence, keep its numbers exact):\n${request.nextGameFocus}`,
    },
  ];
}
