import { describe, expect, it } from "vitest";

import type { EpisodeFacts } from "../../domain/episodeFacts";
import { mapHalfOf, regionAt } from "../regions";
import {
  conditionsEvaluable,
  conditionsHold,
  fireEpisodeRules,
  spikeFor,
  type EpisodeRule,
  type EpisodeRuleConditions,
} from "./episodeRules";
import { EPISODE_RULES, HERO_SPIKES } from "./episode-rules";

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
    resources: { healthFraction: 0.2, manaFraction: 0.5 },
    availability: {
      options: [
        {
          className: "CDOTA_Item_BlinkDagger",
          slot: 0,
          cooldownSecondsRemaining: 4.5,
        },
      ],
      onCooldownCount: 1,
      unreadableCandidates: 0,
      abilityCandidatesExcluded: 0,
    },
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

describe("the availability knobs (Phase 1.1)", () => {
  const ctx = { heroId: 1, isRadiant: true } as const;

  it("does not fire a health-bounded rule on an episode with no resources", () => {
    const bare = episode({ resources: undefined, partial: true });
    expect(conditionsHold({ maxHealthFraction: 0.35 }, bare, ctx)).toBe(false);
    expect(conditionsEvaluable({ maxHealthFraction: 0.35 }, bare)).toBe(false);
    // …and the SAME rule is evaluable, and holds, once the factor is there.
    expect(conditionsEvaluable({ maxHealthFraction: 0.35 }, episode())).toBe(
      true,
    );
  });

  it("bounds the health fraction inclusively, like every other numeric knob", () => {
    const at = (healthFraction: number) =>
      episode({ resources: { healthFraction, manaFraction: 0.5 } });
    expect(conditionsHold({ maxHealthFraction: 0.35 }, at(0.2), ctx)).toBe(
      true,
    );
    expect(conditionsHold({ maxHealthFraction: 0.35 }, at(0.5), ctx)).toBe(
      false,
    );
    expect(conditionsHold({ maxHealthFraction: 0.35 }, at(0.35), ctx)).toBe(
      true,
    );
    expect(conditionsHold({ minHealthFraction: 0.35 }, at(0.35), ctx)).toBe(
      true,
    );
    expect(conditionsHold({ minHealthFraction: 0.35 }, at(0.2), ctx)).toBe(
      false,
    );
  });

  it("reads the on-cooldown count, and absence is «we could not tell» — never «nothing was down»", () => {
    const nothingDown = episode({
      availability: {
        options: [],
        onCooldownCount: 0,
        unreadableCandidates: 0,
        abilityCandidatesExcluded: 0,
      },
    });
    expect(conditionsHold({ maxItemsOnCooldown: 0 }, nothingDown, ctx)).toBe(
      true,
    );
    expect(conditionsHold({ maxItemsOnCooldown: 0 }, episode(), ctx)).toBe(
      false,
    );
    const blind = episode({ availability: undefined, partial: true });
    expect(conditionsHold({ maxItemsOnCooldown: 0 }, blind, ctx)).toBe(false);
    expect(conditionsEvaluable({ maxItemsOnCooldown: 0 }, blind)).toBe(false);
    expect(conditionsHold({ minItemsOnCooldown: 1 }, episode(), ctx)).toBe(
      true,
    );
  });

  it("leaves every SHIPPED rule firing identically with and without the new factors", () => {
    const withFactors = episode();
    const withoutFactors = episode({
      resources: undefined,
      availability: undefined,
      partial: true,
    });
    for (const shipped of EPISODE_RULES) {
      const before = fireEpisodeRules(
        withFactors,
        { heroId: shipped.heroIds[0] ?? 1, isRadiant: true },
        [shipped],
      ).length;
      const after = fireEpisodeRules(
        withoutFactors,
        { heroId: shipped.heroIds[0] ?? 1, isRadiant: true },
        [shipped],
      ).length;
      expect(`${shipped.id}:${after}`).toBe(`${shipped.id}:${before}`);
    }
    // Anti-vacuity: the loop above proves nothing over an empty knowledge base.
    expect(EPISODE_RULES.length).toBeGreaterThan(10);
  });

  it("carries NO mana knob — `m_flMana` is a banked corpse, not a condition", () => {
    // SPEC-0080 §B4 (64.8% against a 0.75 bar) and its frozen licensing line,
    // «NOT licensed: anything resting on `m_flMana`». The fraction is BANKED
    // as a fact; nothing may judge a player on it.
    //
    // Pinned in the TYPE because a runtime check cannot see a knob that does
    // not exist: adding one makes `ManaKnobs` inhabited, which flips the
    // conditional to `false` and fails `pnpm typecheck` at this line.
    type ManaKnobs = Extract<
      keyof EpisodeRuleConditions,
      `${string}Mana${string}`
    >;
    const manaKnobsAreAbsent: [ManaKnobs] extends [never] ? true : false = true;
    expect(manaKnobsAreAbsent).toBe(true);
    // Anti-vacuity: the same machinery over a knob that DOES exist reads false.
    type HealthKnobs = Extract<
      keyof EpisodeRuleConditions,
      `${string}Health${string}`
    >;
    const healthKnobsAreAbsent: [HealthKnobs] extends [never] ? true : false =
      false;
    expect(healthKnobsAreAbsent).toBe(false);
  });
});
