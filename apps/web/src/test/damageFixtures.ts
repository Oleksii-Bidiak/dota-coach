import type { CoveragePair } from "@dotacoach/core";

import type { DamageMatrix } from "../api";

/**
 * `MatchDamageResponse` fixture builders (07.1-07 Task 4), on
 * `effectsFixtures.ts`'s own pattern and extracted for the same reason: three
 * test files construct a damage response by hand — `MatchReportView.test.tsx`,
 * `matchRecordCriterionSix.test.tsx` and `room/RoomPage.test.tsx` — and
 * `matrix` becoming a required field made all three build the same empty
 * literal. That is the third real duplication, which is where
 * `.claude/rules/code-quality.md` says a helper is earned.
 *
 * Kept in its own module rather than added to `effectsFixtures.ts`: the two
 * streams have DIFFERENT holes (the damage matrix has no `unnamed` — a
 * missing inflictor is the plain attack, which is a row) and one file holding
 * both would invite a caller to reach for the wrong `zeroPair` name.
 */

/** Zero on both halves — the same shape `effectsFixtures.ts` mirrors, for this stream's own pairs. */
function zeroPair(stream: string): CoveragePair {
  return { stream, banked: 0, bankedAny: 0, population: 0 };
}

/**
 * Empty but never partially built — the answer `damageService.ts` returns for
 * every `coverage !== "ok"`, which it gets by calling the finder on an empty
 * stream rather than by writing this literal. The stream names below must
 * therefore match `damageMatrix.ts`'s own; if they drift, the service's
 * answer and this fixture describe different responses.
 */
export function emptyDamageMatrix(
  over: Partial<DamageMatrix> = {},
): DamageMatrix {
  return {
    rows: [],
    heroIds: [],
    population: 0,
    noSource: zeroPair("unattributedSource"),
    noTargetHero: zeroPair("nonHeroTarget"),
    illusion: zeroPair("illusionTarget"),
    ...over,
  };
}
