import { describe, expect, it } from "vitest";

import type { DerivedModifierEvent } from "../domain/replayDerived";
import {
  CONTROL_DURATION_UNVERIFIED,
  sumControlDurationByHero,
  summariseControlDurations,
  type ControlDurationSummary,
} from "./controlDurations";

/**
 * The `damageSummary.test.ts` fixture-builder convention: `event(over)` with
 * named partial overrides, plus `add`/`remove` helpers on top of it — the
 * same two-helper shape `disableIntervals.test.ts` already uses for the same
 * stream.
 */
function event(
  partial: Partial<DerivedModifierEvent> &
    Pick<DerivedModifierEvent, "event" | "timeSeconds">,
): DerivedModifierEvent {
  return {
    clockSeconds: partial.timeSeconds,
    modifier: "modifier_stunned",
    bearerUnit: "npc_dota_hero_axe",
    sourceUnit: "npc_dota_hero_lion",
    bearerHeroId: 1,
    sourceHeroId: 2,
    bearerTeam: 2,
    sourceTeam: 3,
    health: 500,
    stackCount: 0,
    ...partial,
  };
}

const add = (
  timeSeconds: number,
  extra: Partial<DerivedModifierEvent> = {},
): DerivedModifierEvent =>
  event({ event: "add", timeSeconds, stunDuration: 2, ...extra });

const remove = (
  timeSeconds: number,
  modifierElapsedDuration: number | undefined,
  extra: Partial<DerivedModifierEvent> = {},
): DerivedModifierEvent =>
  event({ event: "remove", timeSeconds, modifierElapsedDuration, ...extra });

/** The roster both `add` and `remove` fixtures above default to. */
const ROSTER = [1, 2, 3, 4];

describe("summariseControlDurations", () => {
  it("returns one entry for a stun with declared and actual seconds side by side", () => {
    const summary = summariseControlDurations(
      [add(10, { stunDuration: 3 }), remove(13, 2.5)],
      ROSTER,
    );

    expect(summary.entries).toEqual([
      {
        sourceHeroId: 2,
        bearerHeroId: 1,
        kind: "stun",
        declaredSeconds: 3,
        actualSeconds: 2.5,
        purgedSeconds: undefined,
        unverified: CONTROL_DURATION_UNVERIFIED,
      },
    ]);
  });

  it("sets purgedSeconds from modifierPurgedDuration on a dispel, and leaves it undefined on a normal expiry", () => {
    const dispelled = summariseControlDurations(
      [
        add(10),
        remove(11, 1, { modifierPurged: true, modifierPurgedDuration: 1 }),
      ],
      ROSTER,
    );
    expect(dispelled.entries[0]).toMatchObject({ purgedSeconds: 1 });

    const expired = summariseControlDurations([add(20), remove(22, 2)], ROSTER);
    expect(expired.entries[0]).toMatchObject({ purgedSeconds: undefined });
  });

  it("never treats a -1 stunDuration as a length — undefined, never -1, never 0", () => {
    // disableKind requires stunDuration > 0 for kind "stun", so a -1 alongside
    // rootModifier resolves to kind "root" rather than "stun" — and either
    // way, declaredSeconds must never surface the -1 sentinel as a number.
    const summary = summariseControlDurations(
      [
        add(10, { stunDuration: -1, rootModifier: true }),
        remove(12, 2, { rootModifier: true }),
      ],
      ROSTER,
    );

    expect(summary.entries).toHaveLength(1);
    expect(summary.entries[0]).toMatchObject({
      kind: "root",
      declaredSeconds: undefined,
    });
    expect(summary.entries[0]?.declaredSeconds).not.toBe(-1);
    expect(summary.entries[0]?.declaredSeconds).not.toBe(0);
  });

  it("produces no entry when the source is a creep — hero→hero only", () => {
    const summary = summariseControlDurations(
      [add(10, { sourceHeroId: undefined }), remove(12, 2)],
      ROSTER,
    );

    expect(summary.entries).toEqual([]);
  });

  it("summarises both teams — neither side is favoured", () => {
    const summary = summariseControlDurations(
      [
        add(10, {
          bearerHeroId: 1,
          sourceHeroId: 2,
          bearerTeam: 2,
          sourceTeam: 3,
        }),
        remove(12, 2, { bearerHeroId: 1, sourceHeroId: 2 }),
        add(20, {
          bearerHeroId: 3,
          sourceHeroId: 4,
          bearerTeam: 3,
          sourceTeam: 2,
        }),
        remove(23, 3, { bearerHeroId: 3, sourceHeroId: 4 }),
      ],
      ROSTER,
    );

    expect(summary.entries.map((e) => e.sourceHeroId).sort()).toEqual([2, 4]);
    expect(summary.entries.map((e) => e.bearerHeroId).sort()).toEqual([1, 3]);
  });

  it("reports a mismatch between declared and actual side by side, computing no delta", () => {
    const summary = summariseControlDurations(
      [add(10, { stunDuration: 3 }), remove(11.5, 1.5)],
      ROSTER,
    );

    expect(summary.entries[0]).toMatchObject({
      declaredSeconds: 3,
      actualSeconds: 1.5,
    });
    expect(Object.keys(summary.entries[0] ?? {})).not.toContain("delta");
  });

  it("marks every entry unverified while no stun_duration referee exists", () => {
    const summary = summariseControlDurations([add(10), remove(12, 2)], ROSTER);

    expect(summary.entries.every((e) => e.unverified === true)).toBe(true);
  });
});

describe("sumControlDurationByHero", () => {
  const summaryFor = (
    entries: ControlDurationSummary["entries"],
  ): ControlDurationSummary => ({
    entries,
    pairing: {
      matched: 0,
      openEnded: 0,
      orphanRemoves: 0,
      missingElapsed: 0,
      stackEntries: 0,
      residuals: [],
    },
  });

  it("gives every rostered hero a row, including one with no entries — total 0", () => {
    const rows = sumControlDurationByHero(summaryFor([]), ROSTER);

    expect(rows).toEqual(
      ROSTER.map((heroId) => ({
        heroId,
        totalActualSeconds: 0,
        entryCount: 0,
        unverified: false,
      })),
    );
  });

  it("sums actualSeconds and skips an entry whose actualSeconds is undefined", () => {
    const rows = sumControlDurationByHero(
      summaryFor([
        {
          sourceHeroId: 2,
          bearerHeroId: 1,
          kind: "stun",
          declaredSeconds: 2,
          actualSeconds: 3,
          purgedSeconds: undefined,
          unverified: true,
        },
        {
          sourceHeroId: 2,
          bearerHeroId: 1,
          kind: "root",
          declaredSeconds: undefined,
          // No remove was ever found for this one — an open-ended entry.
          actualSeconds: undefined,
          purgedSeconds: undefined,
          unverified: true,
        },
      ]),
      ROSTER,
    );

    expect(rows.find((r) => r.heroId === 2)).toMatchObject({
      totalActualSeconds: 3,
      entryCount: 2,
    });
  });

  it("keys the total by sourceHeroId, never bearerHeroId — the applier gets the total, the victim gets 0", () => {
    const rows = sumControlDurationByHero(
      summaryFor([
        {
          sourceHeroId: 2,
          bearerHeroId: 1,
          kind: "stun",
          declaredSeconds: 2,
          actualSeconds: 2,
          purgedSeconds: undefined,
          unverified: false,
        },
      ]),
      ROSTER,
    );

    expect(rows.find((r) => r.heroId === 2)?.totalActualSeconds).toBe(2);
    expect(rows.find((r) => r.heroId === 1)?.totalActualSeconds).toBe(0);
  });

  it("is unverified when ANY summed entry is, verified only when every summed entry is", () => {
    const mixed = sumControlDurationByHero(
      summaryFor([
        {
          sourceHeroId: 2,
          bearerHeroId: 1,
          kind: "stun",
          declaredSeconds: 2,
          actualSeconds: 2,
          purgedSeconds: undefined,
          unverified: true,
        },
        {
          sourceHeroId: 2,
          bearerHeroId: 3,
          kind: "root",
          declaredSeconds: undefined,
          actualSeconds: 1,
          purgedSeconds: undefined,
          unverified: false,
        },
      ]),
      ROSTER,
    );
    expect(mixed.find((r) => r.heroId === 2)?.unverified).toBe(true);

    const allVerified = sumControlDurationByHero(
      summaryFor([
        {
          sourceHeroId: 4,
          bearerHeroId: 1,
          kind: "silence",
          declaredSeconds: undefined,
          actualSeconds: 4,
          purgedSeconds: undefined,
          unverified: false,
        },
      ]),
      ROSTER,
    );
    expect(allVerified.find((r) => r.heroId === 4)?.unverified).toBe(false);
  });

  it("carries an exact key set — the flag cannot be dropped, an amount cannot be added, without a visible diff", () => {
    const rows = sumControlDurationByHero(summaryFor([]), [1]);

    expect(Object.keys(rows[0] ?? {}).sort()).toEqual([
      "entryCount",
      "heroId",
      "totalActualSeconds",
      "unverified",
    ]);
  });
});
