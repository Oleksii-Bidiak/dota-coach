import { describe, expect, it } from "vitest";

import type { DerivedModifierEvent } from "../domain/replayDerived";
import {
  buildDisableIntervals,
  clipDisablesToWindow,
  disableActiveWithin,
  disableBeganWithin,
  disableKind,
  emptyPairingAudit,
  unionDisabledSecondsBefore,
  unionLength,
} from "./disableIntervals";

/**
 * The interval builder had no tests while it lived inside the probe. It has
 * them now because SPEC-0057 made it shared: two probes read it, and the
 * acceptance gate of the second one is that the first one's published numbers
 * still reproduce. A silent regression here would read as «the corpus
 * changed».
 */

const event = (
  partial: Partial<DerivedModifierEvent> &
    Pick<DerivedModifierEvent, "event" | "timeSeconds">,
): DerivedModifierEvent => ({
  clockSeconds: partial.timeSeconds,
  modifier: "modifier_stunned",
  bearerUnit: "npc_dota_hero_axe",
  sourceUnit: "npc_dota_hero_lion",
  bearerHeroId: 1,
  bearerTeam: 2,
  sourceTeam: 3,
  health: 500,
  stackCount: 0,
  ...partial,
});

const add = (
  timeSeconds: number,
  extra: Partial<DerivedModifierEvent> = {},
): DerivedModifierEvent =>
  event({ event: "add", timeSeconds, stunDuration: 2, ...extra });

const remove = (
  timeSeconds: number,
  modifierElapsedDuration: number,
  extra: Partial<DerivedModifierEvent> = {},
): DerivedModifierEvent =>
  event({ event: "remove", timeSeconds, modifierElapsedDuration, ...extra });

describe("disableKind", () => {
  it("reads the wire's own flags, in the stun→root→silence→motion order", () => {
    expect(disableKind(add(0))).toBe("stun");
    expect(
      disableKind(event({ event: "add", timeSeconds: 0, rootModifier: true })),
    ).toBe("root");
    expect(
      disableKind(
        event({ event: "add", timeSeconds: 0, silenceModifier: true }),
      ),
    ).toBe("silence");
    expect(
      disableKind(
        event({
          event: "add",
          timeSeconds: 0,
          motionControllerModifier: true,
        }),
      ),
    ).toBe("motion");
  });

  it("does not count a zero-length stun, and is silent on everything else", () => {
    expect(
      disableKind(event({ event: "add", timeSeconds: 0, stunDuration: 0 })),
    ).toBeUndefined();
    // A slow is not a disable — the field exists on the same entries.
    expect(
      disableKind(event({ event: "add", timeSeconds: 0, slowDuration: 3 })),
    ).toBeUndefined();
  });
});

describe("buildDisableIntervals", () => {
  it("takes the interval's end from the wire, not from the remove's timestamp", () => {
    const audit = emptyPairingAudit();

    const byBearer = buildDisableIntervals([add(10), remove(12, 2)], audit);

    expect(byBearer.get(1)).toEqual([{ kind: "stun", start: 10, end: 12 }]);
    expect(audit.matched).toBe(1);
    // The residual is the whole reason the FIFO key is allowed to be a guess.
    expect(audit.residuals).toEqual([0]);
  });

  it("records a residual when the two readings of the end disagree", () => {
    const audit = emptyPairingAudit();

    buildDisableIntervals([add(10), remove(12, 3)], audit);

    expect(audit.residuals).toEqual([1]);
  });

  it("pairs two instances of one modifier on one hero in FIFO order", () => {
    const audit = emptyPairingAudit();

    const byBearer = buildDisableIntervals(
      [add(10), add(11), remove(12, 2), remove(14, 3)],
      audit,
    );

    expect(byBearer.get(1)).toEqual([
      { kind: "stun", start: 10, end: 12 },
      { kind: "stun", start: 11, end: 14 },
    ]);
    expect(audit.orphanRemoves).toBe(0);
  });

  it("orders `add` before `remove` at an equal timestamp", () => {
    const audit = emptyPairingAudit();

    // A stun that expires the instant it lands must pair with its OWN add,
    // not leave that add open and consume the next one's remove.
    const byBearer = buildDisableIntervals(
      [remove(10, 0), add(10), add(20), remove(21, 1)],
      audit,
    );

    expect(byBearer.get(1)).toEqual([
      { kind: "stun", start: 10, end: 10 },
      { kind: "stun", start: 20, end: 21 },
    ]);
    expect(audit.orphanRemoves).toBe(0);
  });

  it("counts an orphan ONLY when the remove itself carries a disable flag", () => {
    const audit = emptyPairingAudit();

    buildDisableIntervals(
      [
        // A buff's remove: its add was never queued, and counting it is the
        // 82,306-against-11 diagnostic SPEC-0049 had to delete.
        event({
          event: "remove",
          timeSeconds: 5,
          modifier: "modifier_bloodseeker_thirst_speed",
          modifierElapsedDuration: 1,
        }),
        // A stun's remove with no add before it: the flags ride on the remove
        // entry too, which is what makes this one evidence of a lost disable.
        remove(9, 1, { stunDuration: 2 }),
      ],
      audit,
    );

    expect(audit.orphanRemoves).toBe(1);
    expect(audit.matched).toBe(0);
  });

  it("leaves an unmatched add open-ended and counts it", () => {
    const audit = emptyPairingAudit();

    const byBearer = buildDisableIntervals([add(10)], audit);

    expect(byBearer.get(1)).toEqual([{ kind: "stun", start: 10 }]);
    expect(audit.openEnded).toBe(1);
  });

  it("falls back to the remove's timestamp when the wire gave no length", () => {
    const audit = emptyPairingAudit();

    const byBearer = buildDisableIntervals(
      [add(10), event({ event: "remove", timeSeconds: 13 })],
      audit,
    );

    expect(byBearer.get(1)).toEqual([{ kind: "stun", start: 10, end: 13 }]);
    expect(audit.missingElapsed).toBe(1);
    // No residual: there was only ever one reading of this end.
    expect(audit.residuals).toEqual([]);
  });

  it("ignores stack entries and says how many", () => {
    const audit = emptyPairingAudit();

    buildDisableIntervals(
      [add(10), event({ event: "stack", timeSeconds: 11 }), remove(12, 2)],
      audit,
    );

    expect(audit.stackEntries).toBe(1);
    expect(audit.matched).toBe(1);
  });

  it("skips an entry whose bearer is not a hero of this match", () => {
    const audit = emptyPairingAudit();

    const byBearer = buildDisableIntervals(
      [add(10, { bearerHeroId: undefined })],
      audit,
    );

    expect(byBearer.size).toBe(0);
    expect(audit.openEnded).toBe(0);
  });

  it("keeps two heroes' identical modifiers apart", () => {
    const audit = emptyPairingAudit();

    const byBearer = buildDisableIntervals(
      [
        add(10),
        add(10, { bearerHeroId: 2 }),
        remove(14, 4, { bearerHeroId: 2 }),
        remove(12, 2),
      ],
      audit,
    );

    expect(byBearer.get(1)).toEqual([{ kind: "stun", start: 10, end: 12 }]);
    expect(byBearer.get(2)).toEqual([{ kind: "stun", start: 10, end: 14 }]);
  });
});

describe("the window predicates the control is built on", () => {
  const began = { kind: "stun", start: 96, end: 97 };
  const running = { kind: "stun", start: 88, end: 99 };

  it("`began` needs the START inside the window", () => {
    expect(disableBeganWithin([began], 100, 5)).toBe(true);
    expect(disableBeganWithin([began], 100, 3)).toBe(false);
    // The stun that ran THROUGH the window without starting in it — the exact
    // lower-bound defect SPEC-0049 was written to correct.
    expect(disableBeganWithin([running], 100, 5)).toBe(false);
  });

  it("`active` catches the one that began earlier and ran through", () => {
    expect(disableActiveWithin([running], 100, 5)).toBe(true);
    // …so it can never read below `began` on the same rows.
    expect(disableActiveWithin([began], 100, 5)).toBe(true);
  });

  it("runs an open-ended disable to the moment, per §A", () => {
    expect(disableActiveWithin([{ kind: "stun", start: 20 }], 100, 5)).toBe(
      true,
    );
  });

  it("ignores a disable that starts after the moment", () => {
    const later = { kind: "stun", start: 101, end: 103 };
    expect(disableBeganWithin([later], 100, 5)).toBe(false);
    expect(disableActiveWithin([later], 100, 5)).toBe(false);
  });
});

describe("unionLength", () => {
  it("counts an overlapped second once", () => {
    expect(
      unionLength([
        [0, 3],
        [2, 5],
      ]),
    ).toBe(5);
  });

  it("adds disjoint intervals and is order-independent", () => {
    expect(
      unionLength([
        [10, 12],
        [0, 3],
      ]),
    ).toBe(5);
  });

  it("absorbs a fully contained interval", () => {
    expect(
      unionLength([
        [0, 10],
        [3, 4],
      ]),
    ).toBe(10);
  });
});

describe("clipDisablesToWindow", () => {
  it("clips to the window and separates the two readings of «no remove»", () => {
    const at = 100;

    const seen = clipDisablesToWindow(
      [
        // Began before the window: only its tail counts.
        { kind: "stun", start: 85, end: 95 },
        // Outlives the victim: clipped at the death, length known.
        { kind: "root", start: 98, end: 105 },
      ],
      at,
      10,
    );

    expect(seen.clipped).toEqual([
      [90, 95],
      [98, 100],
    ]);
    expect(seen.outlived).toBe(true);
    expect(seen.openEnded).toBe(false);
  });

  it("runs an open-ended disable to the death and flags it", () => {
    const seen = clipDisablesToWindow([{ kind: "stun", start: 96 }], 100, 10);

    expect(seen.clipped).toEqual([[96, 100]]);
    expect(seen.openEnded).toBe(true);
    expect(seen.outlived).toBe(false);
  });

  it("drops a disable that started after the death or ended before the window", () => {
    const seen = clipDisablesToWindow(
      [
        { kind: "stun", start: 101, end: 103 },
        { kind: "stun", start: 80, end: 85 },
      ],
      100,
      10,
    );

    expect(seen.clipped).toEqual([]);
  });
});

describe("unionDisabledSecondsBefore", () => {
  it("is the union of the clipped intervals — overlap counted once", () => {
    const seconds = unionDisabledSecondsBefore(
      [
        { kind: "stun", start: 92, end: 97 },
        { kind: "silence", start: 95, end: 99 },
      ],
      100,
      10,
    );

    expect(seconds).toBe(7);
  });

  it("cannot exceed the window it was clipped to", () => {
    const seconds = unionDisabledSecondsBefore(
      [{ kind: "motion", start: 0, end: 200 }],
      100,
      10,
    );

    expect(seconds).toBe(10);
  });

  it("is 0 for a hero who carried no disable at all", () => {
    expect(unionDisabledSecondsBefore([], 100, 10)).toBe(0);
  });
});
