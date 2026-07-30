import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  findSuspicions,
  MATCHUP_CARDS,
  type MechanicSnapshot,
  type PatchSignals,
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
 * reads a file, and core may not (`.claude/rules/core-portability.md`). The
 * suspicion logic itself is pure and unit-tested next to the code; this is the
 * integration check that the real cards point at real fields.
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

const withProvenance = MATCHUP_CARDS.filter(
  (card) => card.dependsOn !== undefined,
);

describe("matchup card provenance against the committed snapshot", () => {
  it("has a snapshot to check against, stamped with a patch", () => {
    expect(snapshot.patch).toMatch(/^\d+\.\d+/);
    expect(Object.keys(snapshot.abilities).length).toBeGreaterThan(500);
  });

  it.each(
    withProvenance.map(
      (card) => [`${card.enemyHeroId}|${card.contextTag}`, card] as const,
    ),
  )("card %s: every observable it rests on still exists", (_id, card) => {
    for (const ref of card.dependsOn ?? []) {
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

  it("pins how many cards still carry no provenance at all", () => {
    // THIS IS A GAP, deliberately pinned rather than hidden. The 17 seed cards
    // predate SPEC-0020 and were founder-reviewed on 7.39 under the older
    // "checked against patch X" convention; the 9 batch-2 cards carry refs.
    // Backfilling the seed batch is queued in docs/BACKLOG.md — when it lands,
    // this number goes to 0 and the field becomes required on the type.
    const missing = MATCHUP_CARDS.filter(
      (card) => card.dependsOn === undefined,
    );

    expect(missing).toHaveLength(17);
    expect(withProvenance).toHaveLength(9);
  });

  it("a moved number withholds exactly the card resting on it", () => {
    // The gate SPEC-0020 sets before §D withholding may be wired to anything:
    // a mutated snapshot must name ONE card, not a neighbourhood. Run through
    // `provenancedMatchupCards` — the same mapping the withholding path will
    // use — so this cannot pass against a rule the product does not follow.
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
      findSuspicions(provenancedMatchupCards(), snapshot, mutated, signals),
    );

    expect([...withheld]).toEqual(["matchup:36:deaths-in-lane"]);
  });

  it("never lets a card depend on nothing at all", () => {
    // An empty array reads as "checked" while asserting nothing — worse than
    // the honest absence the seed cards carry.
    for (const card of withProvenance) {
      expect(
        card.dependsOn?.length,
        `card ${card.enemyHeroId}|${card.contextTag} has an empty dependsOn`,
      ).toBeGreaterThan(0);
    }
  });
});
