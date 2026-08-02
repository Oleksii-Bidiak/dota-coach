import type { Locale } from "../../i18n/locale";
import type { ProvenancedContent } from "../../mechanics/suspicion";
import type { MechanicRef } from "../../mechanics/types";
import type { Role } from "../../domain/player";
import { MATCHUP_CARDS } from "./matchup-cards";

/**
 * The shipped card set. Re-exported because coverage measurement has to ask
 * what actually ships — a script that kept its own list would rank the next
 * batch against cards that may no longer exist.
 */
export { MATCHUP_CARDS };

/**
 * The finding context a card applies to (SPEC-0005 §2). A tag describes the
 * SITUATION, not the hero: the same enemy teaches different things when it
 * repeatedly killed you in lane versus when it rotated in from another lane.
 *
 * `deaths-from-rotation` is the narrower case (it implies `deaths-in-lane`),
 * so it wins when both match — see `findMatchupCard`.
 */
export type ContextTag = "deaths-from-rotation" | "deaths-in-lane";

/**
 * Human-curated matchup knowledge (SPEC-0005 §2): the mechanism behind a
 * repeated death pattern plus the concrete counter-play. Committed content,
 * never fetched — cards are reviewed like code.
 *
 * `why`/`action` are per-locale because cards are user-facing text
 * (SPEC-0007); the spec predates the language switch and typed them as plain
 * strings. `sourceNote` is provenance for reviewers and never reaches a user.
 */
export interface MatchupCard {
  enemyHeroId: number;
  contextTag: ContextTag;
  /** Absent = any role. Present = the card only makes sense for these roles. */
  appliesToRoles?: readonly Role[];
  /** The mechanism, e.g. "Charge of Darkness tracks you across the whole map". */
  why: Record<Locale, string>;
  /** What to change. MUST carry a number/time (SPEC-0003 rule 2 — enforced by tests). */
  action: Record<Locale, string>;
  /** Why this is true + the patch it was checked against. Reviewer-facing only. */
  sourceNote: string;
  /**
   * The observables this card rests on (SPEC-0020 §A), so a later patch can
   * be asked whether they moved. Non-empty by type: a claim that rests on
   * nothing is not a claim (the seed batch was backfilled 2026-08-03, which
   * is what let this stop being optional).
   */
  dependsOn: readonly [MechanicRef, ...MechanicRef[]];
}

/**
 * The id a card is known by in suspicion reports and in the operator queue.
 *
 * Derived from the two fields that identify a card rather than its position in
 * the array, so inserting a card above it does not rename it in a report
 * somebody is holding.
 */
export function matchupCardId(card: MatchupCard): string {
  return `matchup:${card.enemyHeroId}:${card.contextTag}`;
}

/**
 * Cards shaped for `findSuspicions` — every card, since `dependsOn` became
 * required (2026-08-03 backfill).
 *
 * Lives here, beside the cards, and is used by BOTH the operator report and the
 * eventual withholding path. A second copy of this mapping inside a script is
 * exactly how a measurement starts describing a rule no user ever meets — the
 * mistake `matchupCardCoverage.ts` was written to avoid.
 */
export function provenancedMatchupCards(
  cards: readonly MatchupCard[] = MATCHUP_CARDS,
): ProvenancedContent[] {
  return cards.map((card) => ({
    id: matchupCardId(card),
    provenance: {
      tier: "declared" as const,
      dependsOn: card.dependsOn,
      sourceNote: card.sourceNote,
    },
  }));
}

/** Everything the attachment rule needs from the match being analyzed. */
export interface MatchupContext {
  /** Hero ids in THIS match's opposing draft — attachment rule (a). */
  enemyHeroIds: readonly number[];
  /** The player's role — checked against `appliesToRoles`, rule (c). */
  role?: Role;
}

/**
 * Picks the one card that may attach to a finding (SPEC-0005 §2 attachment
 * rule). All three conditions must hold: (a) the hero is actually in this
 * match's opposing draft, (b) the card's `contextTag` matches the finding's
 * context, (c) the role filter passes.
 *
 * At most one card per insight — the most specific wins: a role-scoped card
 * beats an any-role one. An unresolved player role rejects every role-scoped
 * card (never guess, same conservatism as the §1 rotation rule).
 *
 * `contextTags` is the ordered list of contexts the finding satisfies, most
 * specific first; the first tag with a match wins.
 */
export function findMatchupCard(
  enemyHeroId: number,
  contextTags: readonly ContextTag[],
  ctx: MatchupContext,
  cards: readonly MatchupCard[] = MATCHUP_CARDS,
): MatchupCard | undefined {
  if (!ctx.enemyHeroIds.includes(enemyHeroId)) return undefined;

  for (const tag of contextTags) {
    const candidates = cards.filter(
      (card) =>
        card.enemyHeroId === enemyHeroId &&
        card.contextTag === tag &&
        roleAllows(card, ctx.role),
    );
    // Role-scoped cards are the more specific ones.
    const specific = candidates.find(
      (card) => card.appliesToRoles !== undefined,
    );
    if (specific !== undefined) return specific;
    if (candidates.length > 0) return candidates[0];
  }
  return undefined;
}

function roleAllows(card: MatchupCard, role: Role | undefined): boolean {
  if (card.appliesToRoles === undefined) return true;
  if (role === undefined) return false;
  return card.appliesToRoles.includes(role);
}
