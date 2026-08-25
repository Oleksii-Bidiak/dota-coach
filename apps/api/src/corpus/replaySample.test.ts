import { describe, expect, it } from "vitest";

import {
  deriveFamilies,
  FAMILY_PREDICATES,
  randomControlSample,
  selectReplaySample,
  UnresolvableHeroShortNameError,
  type DatafeedEntry,
  type FamilyRoster,
  type MatchCandidate,
  type ReplaySampleDatafeed,
} from "./replaySample";

// ---------------------------------------------------------------------------
// fixtures
// ---------------------------------------------------------------------------

function entry(
  id: number,
  name: string,
  displayName: string,
  desc = "",
): DatafeedEntry {
  return { id, name, displayName, desc };
}

function candidate(
  matchId: number,
  heroIds: number[],
  opts: Partial<
    Pick<MatchCandidate, "bracket" | "onDisk" | "startDateTime" | "itemIds">
  > = {},
): MatchCandidate {
  return {
    matchId,
    startDateTime: opts.startDateTime ?? matchId,
    bracket: opts.bracket,
    heroIds,
    itemIds: opts.itemIds ?? [],
    onDisk: opts.onDisk ?? false,
  };
}

const EMPTY_FAMILIES: FamilyRoster[] = [
  { family: "summoners", heroes: [], items: [] },
  { family: "dominators", heroes: [], items: [] },
  { family: "illusionists", heroes: [], items: [] },
];

// ---------------------------------------------------------------------------
// FAMILY_PREDICATES — sanity over the two named examples
// ---------------------------------------------------------------------------

describe("FAMILY_PREDICATES", () => {
  it("matches the two named summoner examples (natural-language form)", () => {
    // The raw regex is applied post-normalization inside matchField (`_` -> `
    // `), so this asserts it against the SPACED form the module actually
    // tests — the underscore-normalization itself is covered below via
    // deriveFamilies against the real snake_case `name` field.
    expect(FAMILY_PREDICATES.summoners.test("warlock eldritch summoning")).toBe(
      true,
    );
    expect(FAMILY_PREDICATES.summoners.test("Summons a Spirit Bear")).toBe(
      true,
    );
    expect(FAMILY_PREDICATES.summoners.test("visage summon familiars")).toBe(
      true,
    );
  });

  it("the illusionist predicate is creation-shaped, not mention-shaped", () => {
    // Ringmaster's "Spotlight" — mentions illusions without creating any.
    const spotlightDesc =
      "sweep over an area. Illusions hit by the beam fade away, losing health.";
    expect(FAMILY_PREDICATES.illusionists.test(spotlightDesc)).toBe(false);
    // Terrorblade's "Conjure Image" — creates one.
    expect(
      FAMILY_PREDICATES.illusionists.test(
        "Creates an illusion of Terrorblade that deals damage.",
      ),
    ).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// deriveFamilies
// ---------------------------------------------------------------------------

describe("deriveFamilies", () => {
  it("resolves an ability's hero via the longest matching short-name prefix", () => {
    const datafeed: ReplaySampleDatafeed = {
      patch: "7.41e",
      takenAt: "2026-07-30",
      abilities: {
        "1": entry(
          1,
          "lone_druid_spirit_bear",
          "Summon Spirit Bear",
          "Summons a powerful Spirit Bear companion.",
        ),
      },
      items: {},
    };
    // "lone" would be a WRONG shorter prefix if it existed; it doesn't here,
    // but "druid" is deliberately present as a decoy to prove the longer
    // "lone_druid" wins rather than a naive first-underscore split.
    const heroShortNames = { 80: "lone_druid", 999: "druid" };

    const [summoners] = deriveFamilies(datafeed, heroShortNames);
    expect(summoners!.heroes).toHaveLength(1);
    expect(summoners!.heroes[0]).toMatchObject({
      heroId: 80,
      heroShortName: "lone_druid",
      abilityName: "lone_druid_spirit_bear",
    });
  });

  it("excludes ^item_recipe_ entries from the item roster", () => {
    const datafeed: ReplaySampleDatafeed = {
      patch: "7.41e",
      takenAt: "2026-07-30",
      abilities: {},
      items: {
        "163": entry(
          163,
          "item_recipe_helm_of_the_dominator",
          "Helm of the Dominator Recipe",
        ),
        "164": entry(
          164,
          "item_helm_of_the_dominator",
          "Helm of the Dominator",
          "Active: Dominate — takes control of one neutral unit.",
        ),
      },
    };
    const [, dominators] = deriveFamilies(datafeed, {});
    expect(dominators!.items.map((i) => i.itemId)).toEqual([164]);
  });

  it("raises a named error carrying the short name when no id resolves it", () => {
    const datafeed: ReplaySampleDatafeed = {
      patch: "7.41e",
      takenAt: "2026-07-30",
      abilities: {
        "1": entry(
          1,
          "unknownhero_summon_thing",
          "Summon Thing",
          "Summons a thing.",
        ),
      },
      items: {},
    };
    // Deliberately empty — the fixture's ability's prefix resolves to nothing.
    expect(() => deriveFamilies(datafeed, {})).toThrow(
      UnresolvableHeroShortNameError,
    );
    expect(() => deriveFamilies(datafeed, {})).toThrow(/unknownhero/);
  });

  it("matches the snake_case `name` field too — underscores are not a word boundary Valve respects", () => {
    const datafeed: ReplaySampleDatafeed = {
      patch: "7.41e",
      takenAt: "2026-07-30",
      abilities: {
        "1": entry(1, "visage_summon_familiars", "", ""),
      },
      items: {},
    };
    const [summoners] = deriveFamilies(datafeed, { 92: "visage" });
    expect(summoners!.heroes).toHaveLength(1);
    expect(summoners!.heroes[0]?.matchedField).toBe("name");
  });

  it("matches over BOTH abilities and items, and against name/displayName/desc", () => {
    const datafeed: ReplaySampleDatafeed = {
      patch: "7.41e",
      takenAt: "2026-07-30",
      abilities: {
        "1": entry(
          1,
          "chen_holy_persuasion",
          "Holy Persuasion",
          "Chen takes control of an enemy or neutral creep.",
        ),
      },
      items: {
        "635": entry(
          635,
          "item_helm_of_the_overlord",
          "Helm of the Overlord",
          "Active: Dominate.",
        ),
      },
    };
    const [, dominators] = deriveFamilies(datafeed, { 66: "chen" });
    expect(dominators!.heroes.map((h) => h.heroId)).toEqual([66]);
    expect(dominators!.items.map((i) => i.itemId)).toEqual([635]);
  });
});

// ---------------------------------------------------------------------------
// selectReplaySample
// ---------------------------------------------------------------------------

describe("selectReplaySample — greedy", () => {
  it("picks the candidate adding the most uncovered heroes each round", () => {
    const candidates = [
      candidate(1, [1, 2, 3]),
      candidate(2, [1, 2, 3, 4, 5]),
      candidate(3, [6, 7, 8]),
    ];
    const result = selectReplaySample({
      candidates,
      families: EMPTY_FAMILIES,
      minNewHeroesPerMatch: 3,
      maxGreedyMatches: 12,
    });
    // Match 2 (5 new heroes) beats match 1 (3 new heroes) on round one.
    expect(result.picks[0]?.matchId).toBe(2);
    expect(result.picks[0]?.newHeroIds).toEqual([1, 2, 3, 4, 5]);
  });

  it("never picks a candidate that would add zero new heroes", () => {
    const candidates = [
      candidate(1, [1, 2, 3, 4]),
      candidate(2, [1, 2, 3, 4]), // fully redundant once match 1 is picked
    ];
    const result = selectReplaySample({
      candidates,
      families: EMPTY_FAMILIES,
      minNewHeroesPerMatch: 0, // deliberately permissive — the floor must still hold
      maxGreedyMatches: 12,
    });
    expect(result.picks.map((p) => p.matchId)).toEqual([1]);
    expect(result.boundBy).toBe("stopping-rule");
  });

  it("binds on MAX_GREEDY_MATCHES (the ceiling) when the pool keeps adding heroes", () => {
    // 15 candidates, each contributing 3 brand-new heroes — never exhausted,
    // never below the stopping threshold, so the ceiling must fire first.
    const candidates = Array.from({ length: 15 }, (_, i) =>
      candidate(i + 1, [i * 3 + 1, i * 3 + 2, i * 3 + 3]),
    );
    const result = selectReplaySample({
      candidates,
      families: EMPTY_FAMILIES,
      minNewHeroesPerMatch: 3,
      maxGreedyMatches: 12,
    });
    expect(result.picks).toHaveLength(12);
    expect(result.boundBy).toBe("ceiling");
  });

  it("binds on MIN_NEW_HEROES_PER_MATCH (the stopping rule) on a redundant pool", () => {
    const candidates = [
      candidate(1, [1, 2, 3, 4, 5]),
      candidate(2, [1, 2, 6]), // only 1 new hero after match 1 — below the floor of 3
      candidate(3, [1, 2, 3]), // 0 new heroes — never picked at all
    ];
    const result = selectReplaySample({
      candidates,
      families: EMPTY_FAMILIES,
      minNewHeroesPerMatch: 3,
      maxGreedyMatches: 12,
    });
    expect(result.picks.map((p) => p.matchId)).toEqual([1]);
    expect(result.boundBy).toBe("stopping-rule");
  });
});

describe("selectReplaySample — §E tie-break order", () => {
  const BASE = { minNewHeroesPerMatch: 1, maxGreedyMatches: 1 };

  it("(2) on-disk beats an equally good paid candidate", () => {
    const candidates = [
      candidate(1, [1, 2], { onDisk: false }),
      candidate(2, [1, 2], { onDisk: true }),
    ];
    const result = selectReplaySample({
      candidates,
      families: EMPTY_FAMILIES,
      ...BASE,
    });
    expect(result.picks[0]?.matchId).toBe(2);
  });

  it("(3) the under-represented bracket wins among equal, equally-on-disk candidates", () => {
    // Round 1's clear winner (5 new heroes, criterion 1) seeds "herald" —
    // deliberately NOT one of the two tied candidates, so the seed's own
    // selection is not itself a test of criterion 3.
    const seed = candidate(100, [200, 201, 202, 203, 204], {
      bracket: "herald",
      startDateTime: 1,
    });
    const tiedHerald = candidate(10, [1, 2], {
      bracket: "herald",
      startDateTime: 100,
    });
    const tiedImmortal = candidate(20, [1, 2], {
      bracket: "immortal",
      startDateTime: 100,
    });
    const result = selectReplaySample({
      candidates: [seed, tiedHerald, tiedImmortal],
      families: EMPTY_FAMILIES,
      minNewHeroesPerMatch: 1,
      maxGreedyMatches: 2,
    });
    expect(result.picks[0]?.matchId).toBe(100); // round 1: most new heroes, seeds "herald"
    expect(result.picks[1]?.matchId).toBe(20); // round 2: "immortal" is now under-represented
  });

  it("(4) oldest startDateTime wins when heroes/on-disk/bracket all tie", () => {
    const candidates = [
      candidate(1, [1, 2], { startDateTime: 500 }),
      candidate(2, [1, 2], { startDateTime: 100 }),
    ];
    const result = selectReplaySample({
      candidates,
      families: EMPTY_FAMILIES,
      ...BASE,
    });
    expect(result.picks[0]?.matchId).toBe(2);
  });

  it("(5) ascending match id is the final tiebreak", () => {
    const candidates = [
      candidate(30, [1, 2], { startDateTime: 100 }),
      candidate(10, [1, 2], { startDateTime: 100 }),
    ];
    const result = selectReplaySample({
      candidates,
      families: EMPTY_FAMILIES,
      ...BASE,
    });
    expect(result.picks[0]?.matchId).toBe(10);
  });
});

describe("selectReplaySample — §C family force-inclusion", () => {
  it("force-includes a family member reachable only by ITEM, and records the item text", () => {
    const dominatorRoster: FamilyRoster = {
      family: "dominators",
      heroes: [],
      items: [
        {
          itemId: 164,
          itemName: "item_helm_of_the_dominator",
          matchedField: "desc",
          matchedText: "Dominate",
        },
      ],
    };
    const candidates = [
      candidate(1, [1, 2, 3]), // greedy would pick this — no dominator signal
      candidate(2, [4, 5], { itemIds: [164] }), // fewer new heroes, but carries the item
    ];
    const result = selectReplaySample({
      candidates,
      families: [dominatorRoster],
      minNewHeroesPerMatch: 1,
      maxGreedyMatches: 1, // greedy alone can only afford match 1
    });
    expect(result.picks.map((p) => p.matchId)).toEqual([1, 2]);
    const forced = result.picks.find((p) => p.matchId === 2);
    expect(forced?.reason).toBe("family");
    expect(forced?.basis).toMatchObject({
      kind: "item",
      text: expect.stringContaining("item_helm_of_the_dominator"),
    });
    expect(result.families[0]).toMatchObject({
      family: "dominators",
      status: "forced",
      satisfiedBy: 2,
    });
  });

  it("reports «family unmet» by name when zero candidates carry the family, never a throw", () => {
    const dominatorRoster: FamilyRoster = {
      family: "dominators",
      heroes: [
        {
          heroId: 66,
          heroShortName: "chen",
          abilityId: 1,
          abilityName: "chen_holy_persuasion",
          matchedField: "desc",
          matchedText: "control",
        },
      ],
      items: [],
    };
    const candidates = [candidate(1, [1, 2, 3])]; // no Chen anywhere
    expect(() =>
      selectReplaySample({
        candidates,
        families: [dominatorRoster],
        minNewHeroesPerMatch: 1,
        maxGreedyMatches: 12,
      }),
    ).not.toThrow();
    const result = selectReplaySample({
      candidates,
      families: [dominatorRoster],
      minNewHeroesPerMatch: 1,
      maxGreedyMatches: 12,
    });
    expect(result.families[0]).toMatchObject({
      family: "dominators",
      status: "unmet",
    });
    expect(result.families[0]?.satisfiedBy).toBeUndefined();
  });

  it("does not force a second pick when greedy already covers the family", () => {
    const summonerRoster: FamilyRoster = {
      family: "summoners",
      heroes: [
        {
          heroId: 37,
          heroShortName: "warlock",
          abilityId: 1,
          abilityName: "warlock_eldritch_summoning",
          matchedField: "name",
          matchedText: "summon",
        },
      ],
      items: [],
    };
    const candidates = [candidate(1, [37, 2, 3])];
    const result = selectReplaySample({
      candidates,
      families: [summonerRoster],
      minNewHeroesPerMatch: 1,
      maxGreedyMatches: 12,
    });
    expect(result.picks).toHaveLength(1);
    expect(result.families[0]).toMatchObject({
      family: "summoners",
      status: "covered-by-greedy",
      satisfiedBy: 1,
    });
  });
});

describe("selectReplaySample — determinism and edge cases", () => {
  it("the same input twice yields deep-equal output, including array order", () => {
    const candidates = [
      candidate(3, [1, 2]),
      candidate(1, [3, 4, 5]),
      candidate(2, [1, 6]),
    ];
    const run = () =>
      selectReplaySample({
        candidates,
        families: EMPTY_FAMILIES,
        minNewHeroesPerMatch: 1,
        maxGreedyMatches: 12,
      });
    expect(run()).toEqual(run());
  });

  it("an empty pool yields an empty selection with a stated reason, not a crash", () => {
    const result = selectReplaySample({
      candidates: [],
      families: EMPTY_FAMILIES,
      minNewHeroesPerMatch: 3,
      maxGreedyMatches: 12,
    });
    expect(result.picks).toEqual([]);
    expect(result.boundBy).toBe("empty-pool");
    expect(result.families.every((f) => f.status === "unmet")).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// randomControlSample
// ---------------------------------------------------------------------------

describe("randomControlSample", () => {
  const candidates = Array.from({ length: 20 }, (_, i) =>
    candidate(i + 1, [i, i + 1]),
  );

  it("returns a sample of the requested size from the same pool", () => {
    const result = randomControlSample(candidates, 5, 42);
    expect(result.matchIds).toHaveLength(5);
    for (const id of result.matchIds) {
      expect(candidates.some((c) => c.matchId === id)).toBe(true);
    }
  });

  it("is reproducible across calls given the same seed and input order", () => {
    const first = randomControlSample(candidates, 5, 42);
    const second = randomControlSample(candidates, 5, 42);
    expect(first).toEqual(second);
  });

  it("a different seed can produce a different sample", () => {
    const a = randomControlSample(candidates, 5, 1);
    const b = randomControlSample(candidates, 5, 2);
    expect(a.matchIds).not.toEqual(b.matchIds);
  });
});
