import type { Bracket, Role } from "../domain/player";
import type { CoachInsight, GameFocus } from "../domain/report";

/**
 * Everything the LLM is allowed to know: the computed findings and the focus.
 * The narrative layer rephrases THIS — it never sees raw match data, so it
 * cannot author facts the analyzer didn't compute (ADR-0004).
 */
export interface NarrativeRequest {
  role: Role;
  bracket: Bracket;
  /** Ordered as they appear in the report: strengths first, then major → minor. */
  insights: CoachInsight[];
  /**
   * At most one measurable goal — when present, the narrative must end on
   * focus.text. Absent when the report has no measurable target (SPEC-0003).
   */
  focus?: GameFocus;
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
