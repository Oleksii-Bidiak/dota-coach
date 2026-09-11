import type { CoveragePair } from "@dotacoach/core";

import type { HealMatrix } from "../api";

/**
 * `MatchHealingResponse` fixture builders (07.1-08), on
 * `damageFixtures.ts`'s pattern and its own module for the same reason: the
 * three streams have DIFFERENT holes, and one file holding all three invites
 * a caller to reach for the wrong `zeroPair` name.
 */

function zeroPair(stream: string): CoveragePair {
  return { stream, banked: 0, bankedAny: 0, population: 0 };
}

/**
 * Empty but never partially built — the answer `healingService.ts` returns
 * for every `coverage !== "ok"`, which it gets by calling the finder on an
 * empty stream rather than by writing this literal. The stream names below
 * must match `healMatrix.ts`'s own.
 */
export function emptyHealMatrix(over: Partial<HealMatrix> = {}): HealMatrix {
  return {
    rows: [],
    heroIds: [],
    population: 0,
    noSource: zeroPair("unattributedHealer"),
    noTargetHero: zeroPair("nonHeroHealed"),
    illusion: zeroPair("illusionEnd"),
    ...over,
  };
}
