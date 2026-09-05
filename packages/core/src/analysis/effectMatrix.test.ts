import { describe, expect, it } from "vitest";

import type { DerivedModifierEvent } from "../domain/replayDerived";
import { createEffectMatrixTally, summariseEffectMatrix } from "./effectMatrix";
import type { MatchWindow } from "./matchWindow";

/** Bearer 10, allies 10/11, enemy 12 (team 3 vs team 2). */
const ROSTER = [10, 11, 12];

function addEvent(
  over: Partial<DerivedModifierEvent> = {},
): DerivedModifierEvent {
  return {
    timeSeconds: 100,
    clockSeconds: 100,
    event: "add",
    modifier: "modifier_x",
    bearerUnit: "npc_dota_hero_bearer",
    sourceUnit: "npc_dota_hero_source",
    bearerHeroId: 10,
    sourceHeroId: 10,
    bearerTeam: 2,
    sourceTeam: 2,
    health: 500,
    stackCount: 0,
    modifierAbility: "test_ability",
    ...over,
  };
}

function removeEvent(
  over: Partial<DerivedModifierEvent> = {},
): DerivedModifierEvent {
  return {
    timeSeconds: 102,
    clockSeconds: 102,
    event: "remove",
    modifier: "modifier_x",
    bearerUnit: "npc_dota_hero_bearer",
    sourceUnit: "npc_dota_hero_source",
    bearerHeroId: 10,
    sourceHeroId: 10,
    bearerTeam: 2,
    sourceTeam: 2,
    health: 480,
    stackCount: 0,
    ...over,
  };
}

describe("summariseEffectMatrix (Phase 7.1, D-01/D-04/D-05/D-06)", () => {
  it("splits the same ability applied by three different sources into THREE separate rows — each carrying only its own caster's cell (07.1-06.2 Task 1, criterion C-2)", () => {
    const modifiers: DerivedModifierEvent[] = [
      addEvent({
        modifier: "modifier_a_self",
        sourceHeroId: 10,
        sourceTeam: 2,
        timeSeconds: 100,
      }),
      removeEvent({
        modifier: "modifier_a_self",
        sourceHeroId: 10,
        sourceTeam: 2,
        timeSeconds: 102,
        modifierElapsedDuration: 2,
      }),
      addEvent({
        modifier: "modifier_a_ally",
        sourceHeroId: 11,
        sourceTeam: 2,
        timeSeconds: 200,
      }),
      removeEvent({
        modifier: "modifier_a_ally",
        sourceHeroId: 11,
        sourceTeam: 2,
        timeSeconds: 203,
        modifierElapsedDuration: 3,
      }),
      addEvent({
        modifier: "modifier_a_enemy",
        sourceHeroId: 12,
        sourceTeam: 3,
        timeSeconds: 300,
      }),
      removeEvent({
        modifier: "modifier_a_enemy",
        sourceHeroId: 12,
        sourceTeam: 3,
        timeSeconds: 305,
        modifierElapsedDuration: 5,
      }),
    ];

    const matrix = summariseEffectMatrix(modifiers, ROSTER);

    // A row's identity is now the (ability, caster) PAIR — three different
    // casters applying the same `abilityKey` yield three rows, not one.
    expect(matrix.rows).toHaveLength(3);
    for (const row of matrix.rows) {
      expect(row.abilityKey).toBe("test_ability");
      expect(ROSTER).toContain(row.sourceHeroId);
    }

    const selfRow = matrix.rows.find((row) => row.sourceHeroId === 10)!;
    expect(selfRow.cells.self["10"]).toEqual({ count: 1, totalSeconds: 2 });
    expect(selfRow.cells.ally).toEqual({});
    expect(selfRow.cells.enemy).toEqual({});

    const allyRow = matrix.rows.find((row) => row.sourceHeroId === 11)!;
    expect(allyRow.cells.ally["10"]).toEqual({ count: 1, totalSeconds: 3 });
    expect(allyRow.cells.self).toEqual({});
    expect(allyRow.cells.enemy).toEqual({});

    const enemyRow = matrix.rows.find((row) => row.sourceHeroId === 12)!;
    expect(enemyRow.cells.enemy["10"]).toEqual({ count: 1, totalSeconds: 5 });
    expect(enemyRow.cells.self).toEqual({});
    expect(enemyRow.cells.ally).toEqual({});
  });

  it("carries a count with no seconds total when the add never pairs — reads as undefined, never 0", () => {
    const modifiers: DerivedModifierEvent[] = [
      addEvent({
        modifier: "modifier_unpaired",
        sourceHeroId: 11,
        sourceTeam: 2,
        timeSeconds: 50,
      }),
    ];

    const matrix = summariseEffectMatrix(modifiers, ROSTER);

    const cell = matrix.rows[0]!.cells.ally["10"]!;
    expect(cell.count).toBe(1);
    expect(cell.totalSeconds).toBeUndefined();
  });

  it("counts an illusion-borne add and puts it in NO cell, while the real hero's own add still appears", () => {
    const modifiers: DerivedModifierEvent[] = [
      addEvent({
        modifier: "modifier_illusion",
        sourceHeroId: 11,
        sourceTeam: 2,
        bearerIsIllusion: true,
        timeSeconds: 10,
      }),
      addEvent({
        modifier: "modifier_real",
        sourceHeroId: 11,
        sourceTeam: 2,
        timeSeconds: 20,
      }),
    ];

    const matrix = summariseEffectMatrix(modifiers, ROSTER);

    expect(matrix.illusion.banked).toBe(1);
    expect(matrix.rows).toHaveLength(1);
    expect(matrix.rows[0]!.abilityKey).toBe("test_ability");
    expect(matrix.rows[0]!.cells.ally["10"]!.count).toBe(1);
  });

  it("counts an add with no modifierAbility and produces no row", () => {
    const modifiers: DerivedModifierEvent[] = [
      addEvent({
        modifier: "modifier_unnamed",
        sourceHeroId: 11,
        sourceTeam: 2,
        modifierAbility: undefined,
        timeSeconds: 10,
      }),
    ];

    const matrix = summariseEffectMatrix(modifiers, ROSTER);

    expect(matrix.unnamed.banked).toBe(1);
    expect(matrix.rows).toHaveLength(0);
  });

  it("counts an add with no hero source, or one outside the roster, and produces no row", () => {
    const modifiers: DerivedModifierEvent[] = [
      addEvent({
        modifier: "modifier_no_source",
        sourceHeroId: undefined,
        timeSeconds: 10,
      }),
      addEvent({
        modifier: "modifier_off_roster",
        sourceHeroId: 999,
        sourceTeam: 3,
        timeSeconds: 11,
      }),
    ];

    const matrix = summariseEffectMatrix(modifiers, ROSTER);

    expect(matrix.noSource.banked).toBe(2);
    expect(matrix.rows).toHaveLength(0);
  });

  it("sums the three hole numerators plus every classified cell back to the population — nothing lands in neither a cell nor a hole", () => {
    const modifiers: DerivedModifierEvent[] = [
      addEvent({
        modifier: "m1",
        sourceHeroId: 11,
        sourceTeam: 2,
        timeSeconds: 1,
      }),
      addEvent({
        modifier: "m2",
        sourceHeroId: 12,
        sourceTeam: 3,
        bearerIsIllusion: true,
        timeSeconds: 2,
      }),
      addEvent({
        modifier: "m3",
        sourceHeroId: 11,
        sourceTeam: 2,
        modifierAbility: undefined,
        timeSeconds: 3,
      }),
      addEvent({ modifier: "m4", sourceHeroId: undefined, timeSeconds: 4 }),
      addEvent({
        modifier: "m5",
        sourceHeroId: 12,
        sourceTeam: 3,
        timeSeconds: 5,
      }),
    ];

    const matrix = summariseEffectMatrix(modifiers, ROSTER);

    expect(matrix.population).toBe(5);
    const classified = matrix.rows.reduce(
      (sum, row) =>
        sum +
        (["self", "ally", "enemy"] as const).reduce(
          (relationSum, relation) =>
            relationSum +
            Object.values(row.cells[relation]).reduce(
              (cellSum, cell) => cellSum + cell.count,
              0,
            ),
          0,
        ),
      0,
    );
    expect(
      classified +
        matrix.illusion.banked +
        matrix.unnamed.banked +
        matrix.noSource.banked,
    ).toBe(matrix.population);
  });

  it("orders rows by summed seconds descending, tie-broken by abilityKey ascending — deterministic on a shuffled input", () => {
    const defs = [
      { ability: "ability_zzz", modifier: "m_zzz", seconds: 10 },
      { ability: "ability_aaa", modifier: "m_aaa", seconds: 20 },
      { ability: "ability_bbb", modifier: "m_bbb", seconds: 10 },
    ];

    function build(order: readonly number[]): readonly string[] {
      const events: DerivedModifierEvent[] = [];
      for (const i of order) {
        const d = defs[i]!;
        events.push(
          addEvent({
            modifier: d.modifier,
            modifierAbility: d.ability,
            sourceHeroId: 11,
            sourceTeam: 2,
            timeSeconds: 0,
          }),
          removeEvent({
            modifier: d.modifier,
            sourceHeroId: 11,
            sourceTeam: 2,
            timeSeconds: d.seconds,
            modifierElapsedDuration: d.seconds,
          }),
        );
      }
      return summariseEffectMatrix(events, ROSTER).rows.map(
        (row) => row.abilityKey,
      );
    }

    const forward = build([0, 1, 2]);
    const shuffled = build([2, 0, 1]);

    expect(forward).toEqual(["ability_aaa", "ability_bbb", "ability_zzz"]);
    expect(shuffled).toEqual(forward);
  });
});

describe("summariseEffectMatrix — the three holes plus the typed-flag pair as CoveragePairs (07.1-03, D-05/D-06, criteria 3/5/6)", () => {
  /**
   * Distinct, non-round counts per pair (2 unnamed, 3 illusion, 1 noSource,
   * 4 classified into cells, 5 carrying a typed flag — a mixed fixture where
   * no two pairs could be confused by accidentally sharing a count).
   * Population is therefore 10. The five typed-flag carriers are spread
   * across three different holes plus the cell bucket, proving `typedFlag`
   * is orthogonal to the four-way classification rather than a fifth
   * mutually-exclusive bucket.
   */
  function mixedFixture(): readonly DerivedModifierEvent[] {
    const events: DerivedModifierEvent[] = [];
    let t = 0;
    events.push(
      addEvent({
        modifier: "unnamed_0",
        sourceHeroId: 11,
        sourceTeam: 2,
        modifierAbility: undefined,
        rootModifier: true,
        timeSeconds: (t += 1),
      }),
      addEvent({
        modifier: "unnamed_1",
        sourceHeroId: 11,
        sourceTeam: 2,
        modifierAbility: undefined,
        timeSeconds: (t += 1),
      }),
    );
    events.push(
      addEvent({
        modifier: "illusion_0",
        sourceHeroId: 11,
        sourceTeam: 2,
        bearerIsIllusion: true,
        silenceModifier: true,
        timeSeconds: (t += 1),
      }),
      addEvent({
        modifier: "illusion_1",
        sourceHeroId: 11,
        sourceTeam: 2,
        bearerIsIllusion: true,
        armorDebuffModifier: true,
        timeSeconds: (t += 1),
      }),
      addEvent({
        modifier: "illusion_2",
        sourceHeroId: 11,
        sourceTeam: 2,
        bearerIsIllusion: true,
        timeSeconds: (t += 1),
      }),
    );
    events.push(
      addEvent({
        modifier: "no_source_0",
        sourceHeroId: undefined,
        timeSeconds: (t += 1),
      }),
    );
    events.push(
      addEvent({
        modifier: "cell_0",
        modifierAbility: "cell_ability_0",
        sourceHeroId: 11,
        sourceTeam: 2,
        stunDuration: 1.5,
        timeSeconds: (t += 1),
      }),
      addEvent({
        modifier: "cell_1",
        modifierAbility: "cell_ability_1",
        sourceHeroId: 11,
        sourceTeam: 2,
        stunDuration: 0.8,
        timeSeconds: (t += 1),
      }),
    );
    for (let i = 2; i < 4; i += 1) {
      events.push(
        addEvent({
          modifier: `cell_${i}`,
          modifierAbility: `cell_ability_${i}`,
          sourceHeroId: 11,
          sourceTeam: 2,
          timeSeconds: (t += 1),
        }),
      );
    }
    return events;
  }

  it("gives each of the four pairs its own numerator against the SAME shared population", () => {
    const matrix = summariseEffectMatrix(mixedFixture(), ROSTER);

    expect(matrix.population).toBe(10);
    expect(matrix.unnamed.banked).toBe(2);
    expect(matrix.illusion.banked).toBe(3);
    expect(matrix.noSource.banked).toBe(1);
    expect(matrix.typedFlag.banked).toBe(5);
    // Every pair reads the SAME denominator — the shared population, not a
    // per-hole subtotal — which is what lets a renderer show four different
    // numerators against one number the reader can sanity-check.
    expect(matrix.unnamed.population).toBe(10);
    expect(matrix.illusion.population).toBe(10);
    expect(matrix.noSource.population).toBe(10);
    expect(matrix.typedFlag.population).toBe(10);
  });

  it("never emits a fractional pair value, and never a value exceeding its own denominator", () => {
    const matrix = summariseEffectMatrix(mixedFixture(), ROSTER);

    for (const pair of [
      matrix.unnamed,
      matrix.illusion,
      matrix.noSource,
      matrix.typedFlag,
    ]) {
      expect(Number.isInteger(pair.banked)).toBe(true);
      expect(Number.isInteger(pair.bankedAny)).toBe(true);
      expect(Number.isInteger(pair.population)).toBe(true);
      expect(pair.banked).toBeLessThanOrEqual(pair.population);
      expect(pair.bankedAny).toBeLessThanOrEqual(pair.population);
    }
  });

  it("reads four pairs at zero on both halves for an empty stream, and does not throw", () => {
    expect(() => summariseEffectMatrix([], ROSTER)).not.toThrow();

    const matrix = summariseEffectMatrix([], ROSTER);

    expect(matrix.population).toBe(0);
    for (const pair of [
      matrix.unnamed,
      matrix.illusion,
      matrix.noSource,
      matrix.typedFlag,
    ]) {
      expect(pair.banked).toBe(0);
      expect(pair.bankedAny).toBe(0);
      expect(pair.population).toBe(0);
    }
  });
});

describe("carriesTypedFlag (07.1-03, D-05, criterion 3) — read indirectly through the typedFlag pair", () => {
  it("counts a positive-length stun, a root, a silence, and an armor debuff", () => {
    const cases: Array<Partial<DerivedModifierEvent>> = [
      { stunDuration: 0.1 },
      { rootModifier: true },
      { silenceModifier: true },
      { armorDebuffModifier: true },
    ];

    for (const flags of cases) {
      const matrix = summariseEffectMatrix(
        [addEvent({ sourceHeroId: 11, sourceTeam: 2, ...flags })],
        ROSTER,
      );
      expect(matrix.typedFlag.banked).toBe(1);
    }
  });

  it("does NOT count auraModifier, motionControllerModifier, a zero/undefined stunDuration, or no flag at all", () => {
    const cases: Array<Partial<DerivedModifierEvent>> = [
      { auraModifier: true },
      { motionControllerModifier: true },
      { stunDuration: 0 },
      {},
    ];

    for (const flags of cases) {
      const matrix = summariseEffectMatrix(
        [addEvent({ sourceHeroId: 11, sourceTeam: 2, ...flags })],
        ROSTER,
      );
      expect(matrix.typedFlag.banked).toBe(0);
    }
  });
});

describe("summariseEffectMatrix — the optional window (07.1-04, D-07, criterion 8)", () => {
  it("an absent window reproduces the exact matrix an existing fixture produced before this task — the no-window path is unchanged, proven rather than assumed", () => {
    const modifiers: DerivedModifierEvent[] = [
      addEvent({
        modifier: "modifier_a_self",
        sourceHeroId: 10,
        sourceTeam: 2,
        timeSeconds: 100,
      }),
      removeEvent({
        modifier: "modifier_a_self",
        sourceHeroId: 10,
        sourceTeam: 2,
        timeSeconds: 102,
        modifierElapsedDuration: 2,
      }),
    ];

    const noArgAtAll = summariseEffectMatrix(modifiers, ROSTER);
    const explicitlyUndefined = summariseEffectMatrix(
      modifiers,
      ROSTER,
      undefined,
    );

    expect(explicitlyUndefined).toEqual(noArgAtAll);
    expect(noArgAtAll.rows[0]!.cells.self["10"]).toEqual({
      count: 1,
      totalSeconds: 2,
    });
    expect(noArgAtAll.population).toBe(1);
  });

  it("a span entirely inside the window contributes its whole length to both count and duration", () => {
    const window: MatchWindow = { fromSeconds: 0, toSeconds: 100 };
    const modifiers: DerivedModifierEvent[] = [
      addEvent({
        modifier: "m_inside",
        modifierAbility: "inside_ability",
        sourceHeroId: 11,
        sourceTeam: 2,
        timeSeconds: 10,
      }),
      removeEvent({
        modifier: "m_inside",
        sourceHeroId: 11,
        sourceTeam: 2,
        timeSeconds: 15,
        modifierElapsedDuration: 5,
      }),
    ];

    const matrix = summariseEffectMatrix(modifiers, ROSTER, window);

    const cell = matrix.rows[0]!.cells.ally["10"]!;
    expect(cell.count).toBe(1);
    expect(cell.totalSeconds).toBe(5);
  });

  it("count and duration agree about membership: a span entirely clipped away by the window contributes to neither", () => {
    const window: MatchWindow = { fromSeconds: 10, toSeconds: 20 };
    const modifiers: DerivedModifierEvent[] = [
      addEvent({
        modifier: "m_outside",
        modifierAbility: "outside_ability",
        sourceHeroId: 11,
        sourceTeam: 2,
        timeSeconds: 5,
      }),
      removeEvent({
        modifier: "m_outside",
        sourceHeroId: 11,
        sourceTeam: 2,
        timeSeconds: 8,
        modifierElapsedDuration: 3,
      }),
    ];

    const matrix = summariseEffectMatrix(modifiers, ROSTER, window);

    expect(matrix.rows).toHaveLength(0);
    expect(matrix.population).toBe(0);
  });

  it("a span crossing the END of the window is clipped to the overlap — the remove lands after the window closes", () => {
    const window: MatchWindow = { fromSeconds: 0, toSeconds: 10 };
    const modifiers: DerivedModifierEvent[] = [
      addEvent({
        modifier: "m_tail",
        modifierAbility: "tail_ability",
        sourceHeroId: 11,
        sourceTeam: 2,
        timeSeconds: 8,
      }),
      removeEvent({
        modifier: "m_tail",
        sourceHeroId: 11,
        sourceTeam: 2,
        timeSeconds: 20,
        modifierElapsedDuration: 12, // toSeconds = 8 + 12 = 20, past the window
      }),
    ];

    const matrix = summariseEffectMatrix(modifiers, ROSTER, window);

    const cell = matrix.rows[0]!.cells.ally["10"]!;
    expect(cell.count).toBe(1);
    expect(cell.totalSeconds).toBe(2); // [8, 10] only
  });

  it("a boundary touch — the add lands exactly on the window's own end — yields zero seconds, never a negative one (the shared-instant convention)", () => {
    const window: MatchWindow = { fromSeconds: 0, toSeconds: 10 };
    const modifiers: DerivedModifierEvent[] = [
      addEvent({
        modifier: "m_boundary",
        modifierAbility: "boundary_ability",
        sourceHeroId: 11,
        sourceTeam: 2,
        timeSeconds: 10,
      }),
      removeEvent({
        modifier: "m_boundary",
        sourceHeroId: 11,
        sourceTeam: 2,
        timeSeconds: 15,
        modifierElapsedDuration: 5,
      }),
    ];

    const matrix = summariseEffectMatrix(modifiers, ROSTER, window);

    const cell = matrix.rows[0]!.cells.ally["10"]!;
    // The add itself is inside (inclusive), so it still counts — but the
    // span's overlap with the window is exactly zero, and a zero overlap
    // never bumps `totalSeconds` above its initial `undefined`.
    expect(cell.count).toBe(1);
    expect(cell.totalSeconds).toBeUndefined();
  });

  it("an open-ended span (no remove anywhere) still earns a windowed duration, clipped to the window's own end — never guessed past it", () => {
    const window: MatchWindow = { fromSeconds: 0, toSeconds: 30 };
    const modifiers: DerivedModifierEvent[] = [
      addEvent({
        modifier: "m_open",
        modifierAbility: "open_ability",
        sourceHeroId: 11,
        sourceTeam: 2,
        timeSeconds: 20,
      }),
      // No matching remove anywhere in the stream.
    ];

    const matrix = summariseEffectMatrix(modifiers, ROSTER, window);

    const cell = matrix.rows[0]!.cells.ally["10"]!;
    expect(cell.count).toBe(1);
    expect(cell.totalSeconds).toBe(10); // [20, 30]
  });

  it("an open-ended span outside the window is never opened at all — absent a window, its duration stays undefined forever, as before 07.1-04", () => {
    const modifiers: DerivedModifierEvent[] = [
      addEvent({
        modifier: "m_open_unwindowed",
        modifierAbility: "open_unwindowed_ability",
        sourceHeroId: 11,
        sourceTeam: 2,
        timeSeconds: 20,
      }),
    ];

    const matrix = summariseEffectMatrix(modifiers, ROSTER);

    const cell = matrix.rows[0]!.cells.ally["10"]!;
    expect(cell.count).toBe(1);
    expect(cell.totalSeconds).toBeUndefined();
  });

  it("a window whose start is after its end excludes every add — no row, zero population", () => {
    const inverted: MatchWindow = { fromSeconds: 100, toSeconds: 10 };
    const modifiers: DerivedModifierEvent[] = [
      addEvent({
        modifier: "m_inverted",
        modifierAbility: "inverted_ability",
        sourceHeroId: 11,
        sourceTeam: 2,
        timeSeconds: 50,
      }),
    ];

    const matrix = summariseEffectMatrix(modifiers, ROSTER, inverted);

    expect(matrix.rows).toHaveLength(0);
    expect(matrix.population).toBe(0);
  });

  it("narrowing the window shrinks a hole's shared denominator (population), not only its own numerator — criterion 8 reaching the coverage pairs", () => {
    const modifiers: DerivedModifierEvent[] = [
      addEvent({
        modifier: "unnamed_early",
        sourceHeroId: 11,
        sourceTeam: 2,
        modifierAbility: undefined,
        timeSeconds: 5,
      }),
      addEvent({
        modifier: "unnamed_late",
        sourceHeroId: 11,
        sourceTeam: 2,
        modifierAbility: undefined,
        timeSeconds: 50,
      }),
    ];

    const wide = summariseEffectMatrix(modifiers, ROSTER, {
      fromSeconds: 0,
      toSeconds: 100,
    });
    expect(wide.population).toBe(2);
    expect(wide.unnamed.banked).toBe(2);
    expect(wide.unnamed.population).toBe(2);

    // Narrowed past `unnamed_late` (timeSeconds 50) — both the numerator AND
    // the shared denominator shrink together, never just one of them.
    const narrow = summariseEffectMatrix(modifiers, ROSTER, {
      fromSeconds: 0,
      toSeconds: 10,
    });
    expect(narrow.population).toBe(1);
    expect(narrow.unnamed.banked).toBe(1);
    expect(narrow.unnamed.population).toBe(1);
  });

  it("the cells-plus-holes identity still holds INSIDE a narrowed window — nothing falls outside both inside the new bounds", () => {
    const modifiers: DerivedModifierEvent[] = [
      addEvent({
        modifier: "m1",
        sourceHeroId: 11,
        sourceTeam: 2,
        timeSeconds: 5,
      }), // cell, inside
      addEvent({
        modifier: "m2",
        sourceHeroId: 12,
        sourceTeam: 3,
        bearerIsIllusion: true,
        timeSeconds: 6,
      }), // illusion, inside
      addEvent({
        modifier: "m3",
        sourceHeroId: 11,
        sourceTeam: 2,
        modifierAbility: undefined,
        timeSeconds: 7,
      }), // unnamed, inside
      addEvent({ modifier: "m4", sourceHeroId: undefined, timeSeconds: 8 }), // noSource, inside
      addEvent({
        modifier: "m5",
        sourceHeroId: 11,
        sourceTeam: 2,
        timeSeconds: 50,
      }), // cell, OUTSIDE the narrowed window below
    ];
    const window: MatchWindow = { fromSeconds: 0, toSeconds: 10 };

    const matrix = summariseEffectMatrix(modifiers, ROSTER, window);

    expect(matrix.population).toBe(4); // m5 excluded entirely
    const classified = matrix.rows.reduce(
      (sum, row) =>
        sum +
        (["self", "ally", "enemy"] as const).reduce(
          (relationSum, relation) =>
            relationSum +
            Object.values(row.cells[relation]).reduce(
              (cellSum, cell) => cellSum + cell.count,
              0,
            ),
          0,
        ),
      0,
    );
    expect(
      classified +
        matrix.illusion.banked +
        matrix.unnamed.banked +
        matrix.noSource.banked,
    ).toBe(matrix.population);
  });
});

describe("summariseEffectMatrix — the row reshape (07.1-06.2 Task 1, criterion C-2: the record names кого)", () => {
  it("returns two rows when the same ability is applied by two different heroes — each row naming its own caster and carrying only that caster's own cells", () => {
    const modifiers: DerivedModifierEvent[] = [
      addEvent({
        modifier: "cast_by_11",
        modifierAbility: "shared_ability",
        sourceHeroId: 11,
        sourceTeam: 2,
        timeSeconds: 10,
      }),
      addEvent({
        modifier: "cast_by_12",
        modifierAbility: "shared_ability",
        sourceHeroId: 12,
        sourceTeam: 3,
        timeSeconds: 20,
      }),
    ];

    const matrix = summariseEffectMatrix(modifiers, ROSTER);

    expect(matrix.rows).toHaveLength(2);
    const casters = matrix.rows.map((row) => row.sourceHeroId).sort();
    expect(casters).toEqual([11, 12]);

    const allyRow = matrix.rows.find((row) => row.sourceHeroId === 11)!;
    expect(allyRow.abilityKey).toBe("shared_ability");
    expect(allyRow.cells.ally["10"]!.count).toBe(1);
    expect(allyRow.cells.self).toEqual({});
    expect(allyRow.cells.enemy).toEqual({});

    const enemyRow = matrix.rows.find((row) => row.sourceHeroId === 12)!;
    expect(enemyRow.abilityKey).toBe("shared_ability");
    expect(enemyRow.cells.enemy["10"]!.count).toBe(1);
    expect(enemyRow.cells.self).toEqual({});
    expect(enemyRow.cells.ally).toEqual({});
  });

  it("a closed span lands on the caster who OPENED it — two casters apply the SAME modifier to the SAME bearer with interleaved add/remove pairs, and the remove events' own (irrelevant) sourceHeroId is never consulted", () => {
    // Hero 11 opens first (t=10), hero 12 opens second (t=15, while 11's
    // span is still open), hero 11's span closes first (t=20, while 12's is
    // still open), hero 12's closes last (t=30) — the one interleaving shape
    // a single-caster fixture cannot exercise. Neither `removeEvent()` call
    // below overrides `sourceHeroId` — it keeps its own default (10, the
    // bearer, not either real caster) — which is deliberate: row resolution
    // must go through the STORED `PendingSpan.rowKey`, never through
    // whatever the closing `remove` event happens to carry.
    const modifiers: DerivedModifierEvent[] = [
      addEvent({
        modifier: "modifier_shared",
        modifierAbility: "shared_ability",
        sourceHeroId: 11,
        sourceTeam: 2,
        timeSeconds: 10,
      }),
      addEvent({
        modifier: "modifier_shared",
        modifierAbility: "shared_ability",
        sourceHeroId: 12,
        sourceTeam: 3,
        timeSeconds: 15,
      }),
      removeEvent({
        modifier: "modifier_shared",
        timeSeconds: 20,
        modifierElapsedDuration: 10, // opened at 10 -> closes at 20
      }),
      removeEvent({
        modifier: "modifier_shared",
        timeSeconds: 30,
        modifierElapsedDuration: 15, // opened at 15 -> closes at 30
      }),
    ];

    const matrix = summariseEffectMatrix(modifiers, ROSTER);

    expect(matrix.rows).toHaveLength(2);
    const allyRow = matrix.rows.find((row) => row.sourceHeroId === 11)!;
    expect(allyRow.cells.ally["10"]).toEqual({ count: 1, totalSeconds: 10 });
    const enemyRow = matrix.rows.find((row) => row.sourceHeroId === 12)!;
    expect(enemyRow.cells.enemy["10"]).toEqual({ count: 1, totalSeconds: 15 });
  });

  it("the population and three-hole counters are unaffected by the row reshape — the same add entries land in the same four buckets, only grouped differently across rows", () => {
    const modifiers: DerivedModifierEvent[] = [
      // 2 unnamed
      addEvent({
        modifier: "u1",
        sourceHeroId: 11,
        sourceTeam: 2,
        modifierAbility: undefined,
        timeSeconds: 1,
      }),
      addEvent({
        modifier: "u2",
        sourceHeroId: 12,
        sourceTeam: 3,
        modifierAbility: undefined,
        timeSeconds: 2,
      }),
      // 1 illusion
      addEvent({
        modifier: "i1",
        sourceHeroId: 11,
        sourceTeam: 2,
        bearerIsIllusion: true,
        timeSeconds: 3,
      }),
      // 1 no-source
      addEvent({ modifier: "n1", sourceHeroId: undefined, timeSeconds: 4 }),
      // 2 classified adds, SAME ability, TWO different casters — exactly
      // what the reshape now splits into two rows.
      addEvent({
        modifier: "c1",
        modifierAbility: "shared_ability",
        sourceHeroId: 11,
        sourceTeam: 2,
        timeSeconds: 5,
      }),
      addEvent({
        modifier: "c2",
        modifierAbility: "shared_ability",
        sourceHeroId: 12,
        sourceTeam: 3,
        timeSeconds: 6,
      }),
    ];

    const matrix = summariseEffectMatrix(modifiers, ROSTER);

    // Pinned literal numbers — the identity is checked, not assumed.
    expect(matrix.population).toBe(6);
    expect(matrix.unnamed.banked).toBe(2);
    expect(matrix.illusion.banked).toBe(1);
    expect(matrix.noSource.banked).toBe(1);
    expect(matrix.typedFlag.banked).toBe(0);
    // The two classified adds share one ability but two casters — the
    // reshape's own effect is on ROW COUNT, never on the tally above.
    expect(matrix.rows).toHaveLength(2);
  });

  it("row ordering ties (same ability, same summed seconds) break by sourceHeroId ascending, deterministic regardless of the casters' order in the input", () => {
    function build(order: readonly number[]): readonly number[] {
      const events: DerivedModifierEvent[] = [];
      for (const casterId of order) {
        events.push(
          addEvent({
            modifier: `m_${casterId}`,
            modifierAbility: "shared_ability",
            sourceHeroId: casterId,
            sourceTeam: 2,
            timeSeconds: 0,
          }),
          removeEvent({
            modifier: `m_${casterId}`,
            timeSeconds: 10,
            modifierElapsedDuration: 10,
          }),
        );
      }
      return summariseEffectMatrix(events, ROSTER).rows.map(
        (row) => row.sourceHeroId,
      );
    }

    // Hero 10 self-casts (sourceHeroId === bearerHeroId 10), hero 11
    // ally-casts — different relation blocks, but the SAME summed seconds
    // (10), which is what forces the tie onto the sourceHeroId tie-break.
    const forward = build([10, 11]);
    const shuffled = build([11, 10]);

    expect(forward).toEqual([10, 11]);
    expect(shuffled).toEqual(forward);
  });
});

describe("createEffectMatrixTally — the single write site 07.1-04 will window (07.1-03, criterion 6)", () => {
  it("increments population together with exactly the matching hole counter", () => {
    const tally = createEffectMatrixTally();
    tally.record("unnamed");
    tally.record("illusion");
    tally.record("illusion");
    tally.record("noSource");
    tally.record("cell");
    tally.record("cell");

    const pairs = tally.toPairs();

    expect(pairs.population).toBe(6);
    expect(pairs.unnamed).toEqual({
      stream: "unnamedAbility",
      banked: 1,
      bankedAny: 1,
      population: 6,
    });
    expect(pairs.illusion).toEqual({
      stream: "illusionBearer",
      banked: 2,
      bankedAny: 2,
      population: 6,
    });
    expect(pairs.noSource).toEqual({
      stream: "noHeroSource",
      banked: 1,
      bankedAny: 1,
      population: 6,
    });
  });

  it("returns three zeroed pairs when nothing was ever recorded", () => {
    const pairs = createEffectMatrixTally().toPairs();

    expect(pairs.population).toBe(0);
    expect(pairs.unnamed).toEqual({
      stream: "unnamedAbility",
      banked: 0,
      bankedAny: 0,
      population: 0,
    });
    expect(pairs.illusion).toEqual({
      stream: "illusionBearer",
      banked: 0,
      bankedAny: 0,
      population: 0,
    });
    expect(pairs.noSource).toEqual({
      stream: "noHeroSource",
      banked: 0,
      bankedAny: 0,
      population: 0,
    });
  });

  it("a `cell` outcome grows only the population, never a hole counter", () => {
    const tally = createEffectMatrixTally();
    tally.record("cell");
    tally.record("cell");
    tally.record("cell");

    const pairs = tally.toPairs();

    expect(pairs.population).toBe(3);
    expect(pairs.unnamed.banked).toBe(0);
    expect(pairs.illusion.banked).toBe(0);
    expect(pairs.noSource.banked).toBe(0);
  });

  it("the typedFlag pair is orthogonal to the outcome — it grows on `hasTypedFlag` regardless of which hole/cell the entry landed in", () => {
    const tally = createEffectMatrixTally();
    tally.record("cell", true);
    tally.record("unnamed", true);
    tally.record("illusion", false);
    tally.record("noSource");

    const pairs = tally.toPairs();

    expect(pairs.population).toBe(4);
    expect(pairs.typedFlag).toEqual({
      stream: "typedEffectFlag",
      banked: 2,
      bankedAny: 2,
      population: 4,
    });
    // hasTypedFlag defaults to false when omitted (the `record("noSource")`
    // call above) — every pre-existing call site in this file stays valid.
  });
});
