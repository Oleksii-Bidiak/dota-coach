import { describe, expect, it } from "vitest";

import type { MatchFacts } from "../domain/period";
import {
  focusCatalogGroups,
  focusOffersFor,
  FOCUS_TARGET_WINDOW,
} from "./catalog";

const facts = (index: number, over: Partial<MatchFacts> = {}): MatchFacts => ({
  matchId: 9_000_000_000 + index,
  heroId: 1,
  won: false,
  startDateTime: 1_751_000_000 + index * 3600,
  durationSeconds: 2400,
  kills: 5,
  deaths: 6,
  assists: 9,
  goldPerMinute: 420,
  lastHitsAtTen: 40,
  killParticipation: 0.5,
  laningDeaths: 1,
  ...over,
});

const history = Array.from({ length: FOCUS_TARGET_WINDOW }, (_, i) => facts(i));

describe("focusCatalogGroups (SPEC-0071 §A)", () => {
  it("always renders all six groups, in position order", () => {
    for (const role of [undefined, "pos1", "pos4"] as const) {
      expect(focusCatalogGroups(role, history).map((g) => g.groupId)).toEqual([
        "general",
        "pos1",
        "pos2",
        "pos3",
        "pos4",
        "pos5",
      ]);
    }
  });

  it("gives every entry a non-empty curated description, both locales", () => {
    for (const locale of ["en", "uk"] as const) {
      for (const group of focusCatalogGroups("pos1", history, locale)) {
        for (const entry of group.entries) {
          expect(entry.description).not.toBe("");
        }
      }
    }
  });

  it("curates per position: the same metric reads differently by group", () => {
    // «csAtTen reads differently under pos1 than under pos3» — the spec's own
    // example of what "curated" buys over one shared blurb.
    const byGroup = new Map(
      focusCatalogGroups("pos1", history, "uk").map((g) => [
        g.groupId,
        g.entries,
      ]),
    );
    const csPos1 = byGroup.get("pos1")?.find((e) => e.metricId === "csAtTen");
    const csPos3 = byGroup.get("pos3")?.find((e) => e.metricId === "csAtTen");
    expect(csPos1?.description).not.toBe(csPos3?.description);
  });

  it("attaches offers ONLY to «загальні» and the player's own group", () => {
    const groups = focusCatalogGroups("pos1", history);
    for (const group of groups) {
      const selectable =
        group.groupId === "general" || group.groupId === "pos1";
      for (const entry of group.entries) {
        // Browse-only is structural: no offer object at all, so a UI cannot
        // present choosing it even by mistake.
        if (selectable) expect(entry.offer).toBeDefined();
        else expect("offer" in entry).toBe(false);
      }
    }
  });

  it("a support's own group carries the offer its twin group does not", () => {
    const groups = focusCatalogGroups("pos5", history);
    const entryOf = (groupId: string) =>
      groups
        .find((g) => g.groupId === groupId)!
        .entries.find((e) => e.metricId === "killParticipation")!;
    expect(entryOf("pos5").offer).toBeDefined();
    expect(entryOf("pos4").offer).toBeUndefined();
  });

  it("serves the exact SPEC-0017 offers inside the selectable entries", () => {
    // The groups are presentation; the goal computation must stay byte-for-
    // byte what focusOffersFor built — targets, unavailable blocks, shares.
    const offers = new Map(
      focusOffersFor("pos1", history).map((o) => [o.metricId, o]),
    );
    const served = focusCatalogGroups("pos1", history)
      .filter((g) => g.groupId === "general" || g.groupId === "pos1")
      .flatMap((g) => g.entries);
    expect(served).toHaveLength(offers.size);
    for (const entry of served) {
      expect(entry.offer).toEqual(offers.get(entry.metricId));
    }
  });

  it("with no resolved role, every group renders and nothing is offered", () => {
    const groups = focusCatalogGroups(undefined, history);
    expect(groups).toHaveLength(6);
    for (const group of groups) {
      expect(group.entries.length).toBeGreaterThan(0);
      for (const entry of group.entries) {
        expect("offer" in entry).toBe(false);
        expect(entry.description).not.toBe("");
      }
    }
  });
});
