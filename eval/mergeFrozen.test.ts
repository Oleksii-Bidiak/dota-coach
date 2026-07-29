import { describe, expect, it } from "vitest";

import { addedPaths, FrozenConflictError, mergeFrozen } from "./mergeFrozen";

describe("mergeFrozen — adding is allowed", () => {
  it("adds new keys and leaves the frozen ones alone", () => {
    const frozen = { id: 1, rank: 34 };
    const fetched = { id: 1, rank: 34, gameVersionId: 182 };
    expect(mergeFrozen(frozen, fetched)).toEqual({
      id: 1,
      rank: 34,
      gameVersionId: 182,
    });
  });

  it("adds nested keys inside array elements", () => {
    // The real shape: every death event gains positionX/positionY.
    const frozen = { deathEvents: [{ time: 250, attacker: 14 }] };
    const fetched = {
      deathEvents: [{ time: 250, attacker: 14, positionX: 90 }],
    };
    expect(mergeFrozen(frozen, fetched)).toEqual({
      deathEvents: [{ time: 250, attacker: 14, positionX: 90 }],
    });
  });

  it("KEEPS what the vendor no longer sends", () => {
    // Three golden cases hold playbackData STRATZ has since stopped serving.
    // A merge that mirrored the fetched payload would delete them.
    const frozen = { id: 1, playbackData: { positions: [1, 2, 3] } };
    const fetched = { id: 1, gameVersionId: 182 };
    expect(mergeFrozen(frozen, fetched)).toEqual({
      id: 1,
      playbackData: { positions: [1, 2, 3] },
      gameVersionId: 182,
    });
  });

  it("treats null as a value, not an absence", () => {
    const frozen = { attacker: null };
    expect(mergeFrozen(frozen, { attacker: null })).toEqual({ attacker: null });
  });
});

describe("mergeFrozen — changing is not", () => {
  it("refuses a changed scalar and names the path", () => {
    const frozen = { players: [{ kills: 8 }] };
    const fetched = { players: [{ kills: 9 }] };
    expect(() => mergeFrozen(frozen, fetched)).toThrow(FrozenConflictError);
    expect(() => mergeFrozen(frozen, fetched)).toThrow(
      /\$\.players\[0\]\.kills/,
    );
  });

  it("refuses a changed array length", () => {
    // A frozen match that grew a death is not a match to merge quietly.
    const frozen = { deathEvents: [{ time: 250 }] };
    const fetched = { deathEvents: [{ time: 250 }, { time: 900 }] };
    expect(() => mergeFrozen(frozen, fetched)).toThrow(/length/);
  });

  it("refuses null replacing a value, and a value replacing null", () => {
    expect(() => mergeFrozen({ attacker: 14 }, { attacker: null })).toThrow(
      FrozenConflictError,
    );
    expect(() => mergeFrozen({ attacker: null }, { attacker: 14 })).toThrow(
      FrozenConflictError,
    );
  });

  it("refuses a scalar becoming an object", () => {
    expect(() => mergeFrozen({ rank: 34 }, { rank: { tier: 34 } })).toThrow(
      FrozenConflictError,
    );
  });
});

describe("addedPaths", () => {
  it("names what the merge would add", () => {
    const frozen = { id: 1, players: [{ kills: 8 }] };
    const fetched = {
      id: 1,
      gameVersionId: 182,
      players: [{ kills: 8, level: 25 }],
    };
    expect(addedPaths(frozen, fetched)).toEqual([
      "$.gameVersionId",
      "$.players[].level",
    ]);
  });

  it("reports an array's added shape once, not once per element", () => {
    const frozen = { events: [{ time: 1 }, { time: 2 }, { time: 3 }] };
    const fetched = {
      events: [
        { time: 1, x: 9 },
        { time: 2, x: 9 },
        { time: 3, x: 9 },
      ],
    };
    expect(addedPaths(frozen, fetched)).toEqual(["$.events[].x"]);
  });

  it("says nothing when nothing is added", () => {
    expect(addedPaths({ id: 1 }, { id: 1 })).toEqual([]);
  });
});
