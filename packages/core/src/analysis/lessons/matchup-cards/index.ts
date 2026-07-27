import type { MatchupCard } from "../matchupCards";

/**
 * Human-curated matchup knowledge (SPEC-0005 §2) — committed content, never
 * fetched or generated at runtime. Cards are reviewed like code and validated
 * by `matchup-cards/cards.test.ts` (every action carries a number, no banal
 * filler, no advice phrasing that the lesson gate rejects).
 *
 * Scope rule: a card teaches a STABLE mechanism (how an ability works and
 * what beats it), never patch-volatile numbers (cooldowns, damage values) —
 * that keeps the content honest between patches. `sourceNote` records the
 * patch each card was checked against.
 */
export const MATCHUP_CARDS: readonly MatchupCard[] = [];
