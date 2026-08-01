import type { Report } from "../domain/report";
import { analyzeMessages } from "../i18n/analyze";

/**
 * The player's story (SPEC-0018, the cheap half): free text the player
 * wrote about their own finished match. It is presentation context — a
 * hypothesis the report ANSWERS with its numbers — and never data: no
 * detector, no analyzer input, no narrator prompt ever sees it (D1,
 * measured: a local model handed the story verdicts it in half the
 * narratives, including refuting claims the data says nothing about).
 */

/**
 * Request cap (D4). 500 fits the longest real story in the golden set
 * (the WK case, ~400 chars) and keeps the quoted acknowledgment readable
 * inside a 3–5 sentence narrative.
 */
export const PLAYER_STORY_MAX_CHARS = 500;

/**
 * Attaches the story to a finished report: `playerStory` verbatim, plus
 * the deterministic acknowledgment sentence prepended to the narrative
 * (D2) — built by the locale catalog, so the groundedness gate can strip
 * the byte-exact same sentence before scanning. Undefined/blank story ⇒
 * the report is returned untouched (byte-identical pipeline).
 */
export function attachPlayerStory(
  report: Report,
  playerStory: string | undefined,
): Report {
  const story = playerStory?.trim();
  if (story === undefined || story.length === 0) return report;
  const m = analyzeMessages[report.locale ?? "en"];
  return {
    ...report,
    playerStory: story,
    narrative: `${m.storyAcknowledgment(story)} ${report.narrative}`,
  };
}
