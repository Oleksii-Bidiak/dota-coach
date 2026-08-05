import { describe, expect, it } from "vitest";

import { csEventClass } from "./csEventClass";
import { CS_EVENT_CLASS_TABLE } from "./csEventClassTable";

/**
 * One id per class of unit, as SPEC-0037 §F asks, plus the case that matters
 * most: an id nobody decoded.
 *
 * These assert against the GENERATED table on purpose. Every id here appears in
 * every corpus match, so regenerating after more replays are acquired cannot
 * drop one — and if a regeneration ever did change what npcId 10 means, that is
 * exactly the thing a test should refuse to let through quietly.
 */
describe("csEventClass", () => {
  it.each([
    [10, "npc_dota_creep_badguys_melee", "lane melee"],
    [4, "npc_dota_creep_badguys_ranged", "lane ranged"],
    [55, "npc_dota_badguys_siege", "siege"],
    [842, "npc_dota_creep_badguys_flagbearer", "flagbearer"],
    [74, "npc_dota_neutral_mud_golem", "neutral camp"],
    [110, "npc_dota_observer_wards", "ward"],
  ])("decodes %i as %s (%s)", (npcId, unitKey) => {
    expect(csEventClass(npcId)).toBe(unitKey);
  });

  it("returns undefined for an id the join never decoded", () => {
    // The whole point of the ban: silence, not a guess. 999_999 is not a Dota
    // npcId and never will be.
    expect(csEventClass(999_999)).toBeUndefined();
  });

  it("keeps the base / upgraded / mega ids in Valve's own order", () => {
    // Independent evidence that the decode is right rather than merely
    // self-consistent: nothing in the join knows that ids are laid out in
    // triples, yet the table came out that way for both teams.
    expect(csEventClass(4)).toBe("npc_dota_creep_badguys_ranged");
    expect(csEventClass(5)).toBe("npc_dota_creep_badguys_ranged_upgraded");
    expect(csEventClass(6)).toBe("npc_dota_creep_badguys_ranged_upgraded_mega");
  });

  it("never maps two ids to the same unit", () => {
    // A collision would mean the join paired one creep's events onto two ids,
    // which is the failure mode the unanimity rule exists to catch.
    const units = [...CS_EVENT_CLASS_TABLE.values()];
    expect(new Set(units).size).toBe(units.length);
  });
});
