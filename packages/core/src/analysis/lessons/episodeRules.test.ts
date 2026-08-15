import { describe, expect, it } from "vitest";

import type { EpisodeFacts } from "../../domain/episodeFacts";
import { mapHalfOf, regionAt } from "../regions";
import {
  conditionsHold,
  fireEpisodeRules,
  spikeFor,
  type EpisodeRule,
} from "./episodeRules";
import { HERO_SPIKES } from "./episode-rules";

/** A fully-covered episode fixture; tests strip factors to model absence. */
function episode(overrides: Partial<EpisodeFacts> = {}): EpisodeFacts {
  return {
    deathIndex: 0,
    victimHeroId: 1,
    slot: 0,
    timeSeconds: 600,
    clockSeconds: 600,
    preHorn: false,
    presence: {
      enemiesSameRegion: 3,
      alliesSameRegion: 0,
      enemyCorpsesRejected: 0,
      enemiesSampled: 5,
    },
    positioning: { x: 170, y: 170, region: regionAt(170, 170) },
    control: { unionDisabledSeconds: 3, disableCount: 2, kinds: ["stun"] },
    partial: false,
    ...overrides,
  };
}

function rule(overrides: Partial<EpisodeRule> = {}): EpisodeRule {
  return {
    id: "episode:test:rule",
    heroIds: [1],
    conditions: { minEnemiesSameRegion: 2 },
    why: { en: "w", uk: "w" },
    action: { en: "a 1", uk: "a 1" },
    sourceNote: "test",
    verifiedBy: "etalon-corpus",
    status: "shipped",
    ...overrides,
  };
}

describe("fireEpisodeRules", () => {
  it("fires a shipped rule whose conditions hold", () => {
    const verdicts = fireEpisodeRules(
      episode(),
      { heroId: 1, isRadiant: true },
      [rule()],
    );
    expect(verdicts).toHaveLength(1);
  });

  it("never fires draft or validated rules in the product path", () => {
    for (const status of ["draft", "validated"] as const) {
      expect(
        fireEpisodeRules(episode(), { heroId: 1, isRadiant: true }, [
          rule({ status }),
        ]),
      ).toHaveLength(0);
    }
    // Measurement code may opt in explicitly.
    expect(
      fireEpisodeRules(
        episode(),
        { heroId: 1, isRadiant: true },
        [rule({ status: "draft" })],
        { includeUnshipped: true },
      ),
    ).toHaveLength(1);
  });

  it("a condition on an ABSENT factor fails — silence, never a guess", () => {
    const noPresence = episode({ presence: undefined, partial: true });
    expect(
      fireEpisodeRules(noPresence, { heroId: 1, isRadiant: true }, [rule()]),
    ).toHaveLength(0);
  });

  it("a position-scoped rule never fires on an unresolved role", () => {
    const scoped = rule({ positionScope: ["pos1"] });
    expect(
      fireEpisodeRules(episode(), { heroId: 1, isRadiant: true }, [scoped]),
    ).toHaveLength(0);
    expect(
      fireEpisodeRules(
        episode(),
        { heroId: 1, isRadiant: true, role: "pos1" },
        [scoped],
      ),
    ).toHaveLength(1);
  });

  it("a phase-scoped rule needs the phase factor PRESENT and matching", () => {
    const scoped = rule({ phaseScope: "before-spike" });
    // No phase factor (no spike definition) ⇒ no verdict.
    expect(
      fireEpisodeRules(episode(), { heroId: 1, isRadiant: true }, [scoped]),
    ).toHaveLength(0);
    const before = episode({
      phase: {
        label: "before-spike",
        spikeItem: "item_bfury",
        spikeAtSeconds: 900,
      },
    });
    expect(
      fireEpisodeRules(before, { heroId: 1, isRadiant: true }, [scoped]),
    ).toHaveLength(1);
    const after = episode({
      phase: {
        label: "after-spike",
        spikeItem: "item_bfury",
        spikeAtSeconds: 300,
      },
    });
    expect(
      fireEpisodeRules(after, { heroId: 1, isRadiant: true }, [scoped]),
    ).toHaveLength(0);
  });

  it("hero scope is exact", () => {
    expect(
      fireEpisodeRules(episode(), { heroId: 93, isRadiant: true }, [rule()]),
    ).toHaveLength(0);
  });
});

describe("conditionsHold — mapHalf", () => {
  it("reads «enemy» relative to the victim's own side", () => {
    // (170,170) is deep in the dire half by the river rule.
    const deep = episode();
    expect(
      conditionsHold({ mapHalf: "enemy" }, deep, { isRadiant: true }),
    ).toBe(true);
    expect(
      conditionsHold({ mapHalf: "enemy" }, deep, { isRadiant: false }),
    ).toBe(false);
  });

  it("mapHalfOf agrees with regionAt about the river", () => {
    // The jungle split IS the river; the two must never disagree. Points are
    // off the mid diagonal so regionAt answers a jungle, not "mid".
    expect(mapHalfOf(100, 140)).toBe("radiant");
    expect(regionAt(100, 140)).toBe("radiant_jungle");
    expect(mapHalfOf(156, 116)).toBe("dire");
    expect(regionAt(156, 116)).toBe("dire_jungle");
  });
});

describe("conditionsEvaluable — the measurement denominator", () => {
  it("refuses an episode whose referenced factor is absent", async () => {
    const { conditionsEvaluable } = await import("./episodeRules");
    const noControl = episode({ control: undefined, partial: true });
    expect(conditionsEvaluable({ minUnionDisabledSeconds: 2 }, noControl)).toBe(
      false,
    );
    expect(conditionsEvaluable({ minEnemiesSameRegion: 2 }, noControl)).toBe(
      true,
    );
    // nearestAllyDistance is optional INSIDE positioning — a bound on it
    // needs the field, not just the factor.
    expect(conditionsEvaluable({ minNearestAllyDistance: 40 }, episode())).toBe(
      false,
    );
  });
});

describe("spikeFor", () => {
  it("finds the Anti-Mage spike and answers absence honestly", () => {
    expect(spikeFor(1, HERO_SPIKES)?.items).toContain("item_bfury");
    expect(spikeFor(999, HERO_SPIKES)).toBeUndefined();
  });
});
