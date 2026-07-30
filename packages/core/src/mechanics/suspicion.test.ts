import { describe, expect, it } from "vitest";

import {
  findSuspicions,
  type PatchSignals,
  type ProvenancedContent,
  withheldContentIds,
} from "./suspicion";
import type { MechanicFacts, MechanicSnapshot } from "./types";

const scythe: MechanicFacts = {
  id: 5310,
  name: "necrolyte_reapers_scythe",
  desc: "Stuns the target enemy hero, then deals damage based on how much life it is missing.",
  behavior: 8,
  immunity: 3,
  dispellable: 2,
  specialValues: { damage_per_health: [0.7, 0.8, 0.9], stun_duration: [1.5] },
};

const desolator: MechanicFacts = {
  id: 168,
  name: "item_desolator",
  desc: "Your attacks reduce the target's armor.",
  behavior: 2,
  immunity: 3,
  dispellable: 2,
  specialValues: { corruption_armor: [7] },
};

function snapshot(
  patch: string,
  abilities: MechanicFacts[],
  items: MechanicFacts[] = [desolator],
): MechanicSnapshot {
  return {
    patch,
    takenAt: "2026-07-30",
    abilities: Object.fromEntries(abilities.map((a) => [a.id, a])),
    items: Object.fromEntries(items.map((i) => [i.id, i])),
  };
}

const quiet: PatchSignals = {
  patch: "7.41d",
  touchedAbilityIds: new Set<number>(),
  touchedItemIds: new Set<number>(),
  generalNotes: [],
  patchOrder: ["7.41c", "7.41d"],
};

/** A patch after the one every emergent fixture below was verified on. */
const nextPatch: Omit<PatchSignals, "generalNotes"> = {
  patch: "7.42",
  touchedAbilityIds: new Set<number>(),
  touchedItemIds: new Set<number>(),
  patchOrder: ["7.41c", "7.41d", "7.42"],
};

const necroCard: ProvenancedContent = {
  id: "matchup:36:deaths-in-lane",
  provenance: {
    tier: "declared",
    dependsOn: [{ kind: "ability", id: 5310, field: "damage_per_health" }],
    sourceNote: "test",
  },
};

describe("findSuspicions — declared content against a snapshot pair", () => {
  it("flags a changed field as direct, naming both values", () => {
    const before = snapshot("7.41c", [scythe]);
    const after = snapshot("7.42", [
      {
        ...scythe,
        specialValues: {
          ...scythe.specialValues,
          damage_per_health: [0.6, 0.7, 0.8],
        },
      },
    ]);

    const findings = findSuspicions([necroCard], before, after, quiet);

    expect(findings).toHaveLength(1);
    expect(findings[0]?.level).toBe("direct");
    expect(findings[0]?.detail).toContain("0.7/0.8/0.9");
    expect(findings[0]?.detail).toContain("0.6/0.7/0.8");
  });

  it("queues rather than withholds when only the tooltip prose changed", () => {
    // Valve rewrites tooltips for style. Withholding on a copy-edit would hide a
    // correct card from users, and withheld content is invisible to the one
    // person who could clear it (founder decision, 2026-07-30).
    const descCard: ProvenancedContent = {
      id: "matchup:36:deaths-in-lane",
      provenance: {
        tier: "declared",
        dependsOn: [{ kind: "ability", id: 5310, field: "desc" }],
        sourceNote: "test",
      },
    };
    const before = snapshot("7.41c", [scythe]);
    const after = snapshot("7.42", [
      { ...scythe, desc: "Stuns the target, then deals damage. Reworded." },
    ]);

    const findings = findSuspicions([descCard], before, after, quiet);

    expect(findings).toHaveLength(1);
    expect(findings[0]?.level).toBe("ambient");
    expect(withheldContentIds(findings).size).toBe(0);
  });

  it("stays silent when the field it depends on is untouched", () => {
    const before = snapshot("7.41c", [scythe]);
    const after = snapshot("7.41d", [scythe]);

    expect(findSuspicions([necroCard], before, after, quiet)).toEqual([]);
  });

  it("does not fire on a dependency the previous snapshot never carried", () => {
    // A card written today depends on a field the last snapshot predates.
    // Treating that as a change would silence every card the day it is written.
    const before = snapshot("7.41c", []);
    const after = snapshot("7.41d", [scythe]);

    expect(findSuspicions([necroCard], before, after, quiet)).toEqual([]);
  });

  it("reports a vanished ability as unverifiable, not as stale", () => {
    const before = snapshot("7.41c", [scythe]);
    const after = snapshot("7.42", []);

    const findings = findSuspicions([necroCard], before, after, quiet);

    expect(findings[0]?.level).toBe("unverifiable");
    expect(findings[0]?.detail).toContain("no such ability");
  });

  it("reports a vanished field as unverifiable", () => {
    const before = snapshot("7.41c", [scythe]);
    const after = snapshot("7.42", [{ ...scythe, specialValues: {} }]);

    const findings = findSuspicions([necroCard], before, after, quiet);

    expect(findings[0]?.level).toBe("unverifiable");
    expect(findings[0]?.detail).toContain("no longer has that field");
  });

  it("downgrades to ambient when the ability moved but the field did not", () => {
    const before = snapshot("7.41c", [scythe]);
    const after = snapshot("7.41d", [scythe]);
    const touched: PatchSignals = {
      ...quiet,
      touchedAbilityIds: new Set([5310]),
    };

    const findings = findSuspicions([necroCard], before, after, touched);

    expect(findings).toHaveLength(1);
    expect(findings[0]?.level).toBe("ambient");
  });
});

describe("findSuspicions — the item id space is not joined on a guess", () => {
  const orbCard: ProvenancedContent = {
    id: "curriculum:orbs",
    provenance: {
      tier: "derived",
      dependsOn: [{ kind: "item", id: 168, field: "behavior" }],
      sourceNote: "test",
    },
  };

  it("still catches an item change through the snapshot diff", () => {
    const before = snapshot("7.41c", [], [desolator]);
    const after = snapshot("7.42", [], [{ ...desolator, behavior: 135176 }]);

    const findings = findSuspicions([orbCard], before, after, quiet);

    expect(findings[0]?.level).toBe("direct");
    expect(findings[0]?.detail).toContain('"2" → "135176"');
  });

  it("never raises ambient for an item from a touched ABILITY id", () => {
    // The two id ranges overlap: 168 is Desolator here and could be some hero's
    // ability id there. A merged set would blame Desolator for a hero change.
    const before = snapshot("7.41c", [], [desolator]);
    const after = snapshot("7.41d", [], [desolator]);
    const touched: PatchSignals = {
      ...quiet,
      touchedAbilityIds: new Set([168]),
    };

    expect(findSuspicions([orbCard], before, after, touched)).toEqual([]);
  });

  it("raises ambient for an item from a touched ITEM id", () => {
    const before = snapshot("7.41c", [], [desolator]);
    const after = snapshot("7.41d", [], [desolator]);
    const touched: PatchSignals = {
      ...quiet,
      touchedItemIds: new Set([168]),
    };

    const findings = findSuspicions([orbCard], before, after, touched);

    expect(findings).toHaveLength(1);
    expect(findings[0]?.level).toBe("ambient");
  });
});

describe("findSuspicions — emergent content has only the keyword watch", () => {
  const towerCard: ProvenancedContent = {
    id: "curriculum:towers:aggro-is-drawn-by-an-attack",
    provenance: {
      tier: "emergent",
      verifiedBy: {
        protocol: "docs/protocols/tower-aggro.md",
        onPatch: "7.41d",
        by: "founder",
        recheckAfterPatches: 4,
      },
      topics: ["tower", "aggro"],
      sourceNote: "test",
    },
  };

  it("matches a general-section note and quotes it back", () => {
    const both = snapshot("7.41d", [scythe]);
    const signals: PatchSignals = {
      ...nextPatch,
      touchedAbilityIds: new Set([5310]),
      generalNotes: ["Tower aggro acquisition delay increased"],
    };

    const findings = findSuspicions([towerCard], both, both, signals);

    expect(findings).toHaveLength(1);
    expect(findings[0]?.level).toBe("ambient");
    expect(findings[0]?.detail).toContain("Tower aggro acquisition delay");
  });

  it("ignores a general note that matches none of its topics", () => {
    // Most of a patch's general section is irrelevant to any one card. Without
    // this, every card would queue on every patch and the queue would be noise.
    const both = snapshot("7.41d", [scythe]);
    const signals: PatchSignals = {
      ...nextPatch,
      generalNotes: ["Roshan now drops an extra cheese"],
    };

    expect(findSuspicions([towerCard], both, both, signals)).toEqual([]);
  });

  it("is never withheld, because no observable can contradict it", () => {
    const both = snapshot("7.41d", [scythe]);
    const signals: PatchSignals = {
      ...nextPatch,
      generalNotes: ["Tower aggro reworked"],
    };

    const findings = findSuspicions([towerCard], both, both, signals);

    expect(withheldContentIds(findings).size).toBe(0);
  });

  it("queues on age alone once the recheck interval has passed", () => {
    // The keyword watch does not cover this tier — over the real 16-patch
    // window the general section said "aggro" zero times, and there is no
    // buildings section for a tower change to appear in. Age is all we have.
    const both = snapshot("7.41d", [scythe]);
    const signals: PatchSignals = {
      ...nextPatch,
      patch: "7.43",
      patchOrder: ["7.41d", "7.42", "7.42a", "7.42b", "7.43"],
      generalNotes: ["Roshan now drops an extra cheese"],
    };

    const findings = findSuspicions([towerCard], both, both, signals);

    expect(findings).toHaveLength(1);
    expect(findings[0]?.level).toBe("ambient");
    expect(findings[0]?.detail).toContain("4 patches ago");
  });

  it("queues a claim verified on a patch the feed does not list", () => {
    const both = snapshot("7.41d", [scythe]);
    const signals: PatchSignals = {
      ...nextPatch,
      patchOrder: ["7.40", "7.41"],
      generalNotes: [],
    };

    const findings = findSuspicions([towerCard], both, both, signals);

    expect(findings).toHaveLength(1);
    expect(findings[0]?.detail).toContain("not in the patch list");
  });

  it("catches the golden case: a whole system announced dead", () => {
    // The most consequential note in seventeen months is one line in the
    // general section, keyed to nothing: "Facets removed from the game" (7.41).
    const facetCard: ProvenancedContent = {
      id: "curriculum:facets:pick-one",
      provenance: {
        tier: "emergent",
        verifiedBy: {
          protocol: "docs/protocols/facets.md",
          onPatch: "7.40c",
          by: "founder",
          recheckAfterPatches: 4,
        },
        topics: ["facet"],
        sourceNote: "test",
      },
    };
    const both = snapshot("7.41", [scythe]);
    const signals: PatchSignals = {
      ...nextPatch,
      patch: "7.41",
      patchOrder: ["7.40c", "7.41"],
      generalNotes: ["Facets removed from the game"],
    };

    const findings = findSuspicions([facetCard], both, both, signals);

    expect(findings).toHaveLength(1);
    expect(findings[0]?.detail).toContain("Facets removed from the game");
  });
});

describe("withheldContentIds", () => {
  it("withholds direct and unverifiable, ships ambient", () => {
    const ids = withheldContentIds([
      { contentId: "a", level: "direct", detail: "" },
      { contentId: "b", level: "unverifiable", detail: "" },
      { contentId: "c", level: "ambient", detail: "" },
    ]);

    expect([...ids].sort()).toEqual(["a", "b"]);
  });
});
