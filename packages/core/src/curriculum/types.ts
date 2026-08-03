import type { ContentProvenance } from "../mechanics/types";
import type { Locale } from "../i18n/locale";

/**
 * User-facing text in every product locale (SPEC-0007). Same convention as
 * `MatchupCard.why` — a missing language is a compile error, never a runtime
 * fallback to the other one.
 */
export type LocalizedText = Record<Locale, string>;

/**
 * One piece of static game knowledge (SPEC-0016 §B).
 *
 * A card is NOT a `Lesson` and never passes `validateReportLessonGate`: the
 * gate exists to stop a detector prescribing without a mechanism, and a card
 * IS the mechanism — it prescribes nothing about any particular match.
 */
export interface CurriculumCard {
  id: string;
  title: LocalizedText;
  /** The mechanism, in prose. Stable rules only — no patch-volatile numbers. */
  body: LocalizedText;
  /**
   * Why we believe this and how a patch can put it in doubt (SPEC-0020 §A).
   * Carries the full union — unlike `MatchupCard`, which predates it and keeps
   * a flat `dependsOn` + `sourceNote` that its adapter reassembles — because
   * curriculum claims span tiers: the towers topic is engine behaviour with no
   * feed observable (`emergent`), a future neutral-camp table would be
   * `declared`. Reviewer-facing only; never shown to a user.
   */
  provenance: ContentProvenance;
}

export interface QuizOption {
  id: string;
  text: LocalizedText;
}

export interface QuizQuestion {
  id: string;
  stem: LocalizedText;
  /** Two to four; order is fixed and never shuffled (SPEC-0016 §B). */
  options: readonly QuizOption[];
  correctOptionId: string;
  /**
   * Why the right answer is right. Shown AFTER answering — including after a
   * correct one, because guessing is the common case in a four-option question
   * and a quiz that only explains failures teaches the guesser nothing.
   */
  explanation: LocalizedText;
  /** Same contract as `CurriculumCard.provenance`. */
  provenance: ContentProvenance;
}

/**
 * A sequenced unit of the curriculum: read the cards, then answer the
 * questions. Topic-agnostic by requirement — SPEC-0021 renders freeze-frame
 * questions through the same shell, with stems drawn from a real match.
 */
export interface CurriculumTopic {
  id: string;
  title: LocalizedText;
  cards: readonly CurriculumCard[];
  questions: readonly QuizQuestion[];
}
