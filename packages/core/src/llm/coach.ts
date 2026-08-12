import { CONTEXT_INSIGHT_IDS } from "../analysis/detectors";
import type { Bracket, Role } from "../domain/player";
import type { CoachInsight, GameFocus } from "../domain/report";
import type { Locale } from "../i18n/locale";

/**
 * Everything the LLM is allowed to know: the computed findings and the focus.
 * The narrative layer rephrases THIS — it never sees raw match data, so it
 * cannot author facts the analyzer didn't compute (ADR-0004).
 */
export interface NarrativeRequest {
  role: Role;
  /**
   * Absent for an uncalibrated player (SPEC-0054). The prompt then omits the
   * bracket clause entirely: WITHHOLDING the input beats instructing the
   * model not to use it (measured 2026-07-27 — half the narratives ignored an
   * explicit prompt rule).
   */
  bracket?: Bracket;
  /**
   * Language the narrative must be written in (SPEC-0007); absent = "en".
   * The findings are already rendered in this language — the instruction
   * pins the prose around them.
   */
  locale?: Locale;
  /** Ordered as they appear in the report: strengths first, then major → minor. */
  insights: CoachInsight[];
  /**
   * At most one measurable goal — when present, the narrative must end on
   * focus.text. Absent when the report has no measurable target (SPEC-0003).
   */
  focus?: GameFocus;
  /**
   * The player's story, for the GATE only (SPEC-0018 D1): the groundedness
   * gate strips the byte-exact acknowledgment sentence built from it before
   * scanning. Prompt builders MUST ignore this field — a hypothesis the
   * model cannot see is one it cannot verdict — and the story's numbers are
   * never whitelisted.
   */
  playerStory?: string;
}

/**
 * The findings a narrative may be written about — everything in the report
 * except match context.
 *
 * Match context (SPEC-0019) is withheld because, handed "the enemy mid killed
 * twice in your lane", a model writes the causal sentence that explains the
 * player's game by someone else's — a tier-4 counterfactual the insight ladder
 * bans on this data, and an excuse besides. The facts stay in
 * `Report.insights` where the player reads them with their timestamps; only
 * the narrator stops seeing them.
 *
 * This function also withheld the IMP headline until SPEC-0051 removed that
 * insight from the report altogether. The precedent it set is why the rule
 * above is enforced by withholding rather than by prompt: in the judged run of
 * 2026-07-27 six of twelve narratives wove IMP into a causal claim despite an
 * explicit prompt rule, costing half the reports their LLM phrasing.
 */
export function narratableInsights(
  insights: readonly CoachInsight[],
): CoachInsight[] {
  return insights.filter(
    (insight) => !CONTEXT_INSIGHT_IDS.includes(insight.id),
  );
}

/**
 * LLM narrative port (ADR-0002). Adapters live in the app layer (local
 * LM Studio/Ollama, Anthropic, BYOK later); core only defines the seam.
 * Implementations reject with a typed error — callers degrade to the
 * deterministic template narrative, never fail the report.
 */
export interface LlmCoach {
  /** Rephrase the findings into a 3–5 sentence coaching narrative. */
  phraseNarrative(request: NarrativeRequest): Promise<string>;
}
