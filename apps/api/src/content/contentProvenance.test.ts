import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  findSuspicions,
  MATCHUP_CARDS,
  type MechanicSnapshot,
  type PatchSignals,
  provenancedCurriculum,
  provenancedMatchupCards,
  readMechanicField,
  resolveRef,
  withheldContentIds,
} from "@dotacoach/core";
import { describe, expect, it } from "vitest";

/**
 * Does shipped content still resolve against the committed snapshot?
 *
 * This lives in `apps/api` rather than in `packages/core` for one reason: it
 * reads files, and core may not (`.claude/rules/core-portability.md`). The
 * suspicion logic itself is pure and unit-tested next to the code; this is the
 * integration check that the real cards point at real fields — and, for the
 * emergent curriculum tier, at a protocol document that actually exists.
 *
 * A `dependsOn` ref that does not resolve is not a cosmetic problem — SPEC-0020
 * §D treats an unverifiable claim exactly like a stale one and withholds it, so
 * a typo in an id would silently take a card off the air.
 */

const snapshot = JSON.parse(
  readFileSync(
    resolve(import.meta.dirname, "../../../../data/mechanics-snapshot.json"),
    "utf8",
  ),
) as MechanicSnapshot;

describe("matchup card provenance against the committed snapshot", () => {
  it("has a snapshot to check against, stamped with a patch", () => {
    expect(snapshot.patch).toMatch(/^\d+\.\d+/);
    expect(Object.keys(snapshot.abilities).length).toBeGreaterThan(500);
  });

  it.each(
    MATCHUP_CARDS.map(
      (card) => [`${card.enemyHeroId}|${card.contextTag}`, card] as const,
    ),
  )("card %s: every observable it rests on still exists", (_id, card) => {
    for (const ref of card.dependsOn) {
      const facts = resolveRef(snapshot, ref);
      expect(
        facts,
        `${ref.kind} ${ref.id} is not in the ${snapshot.patch} snapshot`,
      ).toBeDefined();
      expect(
        facts === undefined ? undefined : readMechanicField(facts, ref.field),
        `${ref.kind} ${ref.id} has no field "${ref.field}" on ${snapshot.patch}`,
      ).toBeDefined();
    }
  });

  it("a moved number withholds exactly the card resting on it", () => {
    // The gate SPEC-0020 sets before §D withholding may be wired to anything:
    // a mutated snapshot must name ONE card, not a neighbourhood. Run through
    // the same mappings the withholding path will use — matchup AND
    // curriculum — so this cannot pass against a rule the product does not
    // follow, and so a numeric mutation is proven to never touch the
    // emergent curriculum tier.
    const aura = Object.values(snapshot.abilities).find(
      (facts) => facts.name === "necrolyte_heartstopper_aura",
    );
    expect(aura, "the fixture ability must exist to mutate it").toBeDefined();

    const mutated: MechanicSnapshot = {
      ...snapshot,
      patch: "7.42-mutant",
      abilities: {
        ...snapshot.abilities,
        [aura!.id]: {
          ...aura!,
          specialValues: { ...aura!.specialValues, aura_damage: [99] },
        },
      },
    };
    const signals: PatchSignals = {
      patch: "7.42-mutant",
      touchedAbilityIds: new Set<number>(),
      touchedItemIds: new Set<number>(),
      generalNotes: [],
      patchOrder: [snapshot.patch, "7.42-mutant"],
    };

    const withheld = withheldContentIds(
      findSuspicions(
        [...provenancedMatchupCards(), ...provenancedCurriculum()],
        snapshot,
        mutated,
        signals,
      ),
    );

    expect([...withheld]).toEqual(["matchup:36:deaths-in-lane"]);
  });

  it("never lets a card depend on nothing at all", () => {
    // An empty array reads as "checked" while asserting nothing. The
    // non-empty tuple type makes this statically impossible for literals;
    // the runtime sweep stays as the guard against the type ever loosening.
    for (const card of MATCHUP_CARDS) {
      expect(
        card.dependsOn.length,
        `card ${card.enemyHeroId}|${card.contextTag} has an empty dependsOn`,
      ).toBeGreaterThan(0);
    }
  });
});

describe("curriculum provenance (SPEC-0020 §A — the emergent tier)", () => {
  it("content ids are unique across matchup and curriculum", () => {
    const ids = [...provenancedMatchupCards(), ...provenancedCurriculum()].map(
      (item) => item.id,
    );
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("every emergent claim names a protocol document that exists", () => {
    // An emergent claim has no observable — the written lobby procedure IS its
    // provenance, so a path pointing at nothing is the same defect as a
    // dependsOn ref naming a missing ability.
    const repoRoot = resolve(import.meta.dirname, "../../../..");
    for (const item of provenancedCurriculum()) {
      if (item.provenance.tier !== "emergent") continue;
      const protocol = item.provenance.verifiedBy.protocol;
      expect(
        existsSync(resolve(repoRoot, protocol)),
        `${item.id} names a missing protocol: ${protocol}`,
      ).toBe(true);
    }
  });

  it("a matching general note queues curriculum content, never withholds it", () => {
    // "Prose queues, numbers silence" (§D) — and emergent content has no
    // numbers, so nothing a patch note says may ever take it off the air.
    const signals: PatchSignals = {
      patch: "7.42-notes",
      touchedAbilityIds: new Set<number>(),
      touchedItemIds: new Set<number>(),
      generalNotes: ["Backdoor protection no longer regenerates buildings"],
      // The towers content is verified on 7.41d; one patch since is inside
      // its recheck interval, so age stays quiet and the note is isolated.
      patchOrder: ["7.41d", "7.42-notes"],
    };

    const findings = findSuspicions(
      provenancedCurriculum(),
      snapshot,
      snapshot,
      signals,
    );

    const ids = findings.map((finding) => finding.contentId);
    expect(ids).toContain("curriculum:towers:backdoor-protection");
    expect(ids).toContain("curriculum:towers:q-backdoor-push");
    expect(findings.every((finding) => finding.level === "ambient")).toBe(true);
    expect(withheldContentIds(findings).size).toBe(0);
  });
});
