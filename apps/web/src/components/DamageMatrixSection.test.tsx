import { heroName, PLAIN_ATTACK } from "@dotacoach/core";
import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type * as apiTypes from "../api";
import { LocaleProvider, ui } from "../i18n";
import { MatchLensProvider } from "../match/MatchLensContext";
import { emptyDamageMatrix } from "../test/damageFixtures";
import { renderWithProviders } from "../test/renderWithProviders";
import { DamageMatrixSection } from "./DamageMatrixSection";
import * as layout from "../useReportLayout";

/** Ten heroes, five a side — the real shape, so the two as-caster panels split 1–5 against 6–10. */
const HERO_IDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

function hero(heroId: number): apiTypes.DamageHero {
  return {
    heroId,
    heroName: heroName(heroId),
    isRadiant: heroId <= 5,
    dealtToHeroes: 0,
    fromOwnedUnits: 0,
    total: 0,
    selfInflicted: 0,
    takenFromHeroes: 0,
    dealtToBuildings: 0,
    dealtToOther: 0,
    dealtToIllusions: 0,
    bySource: [],
  };
}

/**
 * Hero 1's row: it reaches an ally (2), an enemy (6) and himself, so ONE row
 * lands in all three panels at once. That is the case measured on the real
 * stream — 4 to 8 rows per match span more than one relation block, where
 * the effects matrix measured zero.
 */
function rowAcrossAllThree(
  over: Partial<apiTypes.AbilityMatrixRow> = {},
): apiTypes.AbilityMatrixRow {
  return {
    abilityKey: "item_blood_grenade",
    sourceHeroId: 1,
    cells: {
      self: { "1": { count: 1, magnitude: 10 } },
      ally: { "2": { count: 1, magnitude: 20 } },
      enemy: { "6": { count: 3, magnitude: 300 } },
    },
    totals: {
      self: { count: 1, magnitude: 10 },
      ally: { count: 1, magnitude: 20 },
      enemy: { count: 3, magnitude: 300 },
    },
    ...over,
  };
}

/** A hero's ordinary attack — no inflictor on the wire, so the finder keys it PLAIN_ATTACK. */
function plainAttackRow(): apiTypes.AbilityMatrixRow {
  return {
    abilityKey: PLAIN_ATTACK,
    sourceHeroId: 1,
    cells: {
      self: {},
      ally: {},
      enemy: { "6": { count: 12, magnitude: 1234 } },
    },
    totals: {
      self: { count: 0, magnitude: 0 },
      ally: { count: 0, magnitude: 0 },
      enemy: { count: 12, magnitude: 1234 },
    },
  };
}

function response(
  over: Partial<apiTypes.MatchDamageResponse> = {},
): apiTypes.MatchDamageResponse {
  return {
    coverage: "ok",
    heroes: HERO_IDS.map(hero),
    unattributed: [],
    events: 4,
    matrix: emptyDamageMatrix({
      heroIds: HERO_IDS,
      rows: [rowAcrossAllThree()],
      population: 4,
    }),
    ...over,
  };
}

/** Hero 1 is the lens — his side is 1–5, so «завдав своїм» holds those columns. */
function render(
  data: apiTypes.MatchDamageResponse = response(),
  wholeMatch = true,
) {
  return renderWithProviders(
    <LocaleProvider>
      <MatchLensProvider defaultHeroId={1}>
        <DamageMatrixSection data={data} wholeMatch={wholeMatch} />
      </MatchLensProvider>
    </LocaleProvider>,
  );
}

const region = () =>
  screen.getByRole("region", { name: ui.uk.damageMatrixHeading });

describe("DamageMatrixSection (Phase 7.1, 07.1-07)", () => {
  it("renders the three panels this form is made of, each named", () => {
    render();

    const section = region();
    // A count, never a presence check: the whole question of Task 6 is
    // whether this reads as the SAME screen, and a screen with two of three
    // panels is a different one. Three tables — the as-bearer panel is a
    // LIST in shape (no hero columns) and still a table in markup, exactly
    // as it is on «Ефекти».
    expect(within(section).getAllByRole("table")).toHaveLength(3);
    // Addressed by their ACCESSIBLE NAMES, not by text: each panel's own
    // heading is also its table's caption, so this asserts in one move that
    // the panel is there AND that a screen reader can tell the three apart —
    // which three unlabelled tables on one page could not.
    for (const heading of [
      ui.uk.damageMatrixPanelEnemies,
      ui.uk.damageMatrixPanelFriendly,
      ui.uk.damageMatrixPanelReceived,
    ]) {
      expect(within(section).getByRole("table", { name: heading })).toBeDefined();
    }
  });

  it("names the lens hero and the unit it is being read in", () => {
    render();

    const section = region();
    expect(within(section).getByText(heroName(1))).toBeDefined();
    // The band starts on the magnitude, so «Шкода» — never «секунди», which
    // is the word the shared component carried before 07.1-07 Task 2.
    expect(
      within(section).getByText(ui.uk.damageMatrixMagnitudeCaption),
    ).toBeDefined();
  });

  it("reads a row with no inflictor as «Автоатака», never as a gap or as our constant", () => {
    // A third to a half of this stream has no inflictor (measured over five
    // matches, 2026-09-11). `displayNameForKey` cannot answer for
    // PLAIN_ATTACK because it is OURS, not Valve's, so the section supplies
    // the word — and it supplies the SAME word `DamageSection`'s own source
    // list prints one screen below.
    render(
      response({
        matrix: emptyDamageMatrix({
          heroIds: HERO_IDS,
          rows: [plainAttackRow()],
          population: 12,
        }),
      }),
    );

    const section = region();
    expect(
      within(section).getAllByText(ui.uk.damagePlainAttack).length,
    ).toBeGreaterThan(0);
    expect(within(section).queryByText(PLAIN_ATTACK)).toBeNull();
  });

  it("claims no datafeed key for a row whose key is OURS", () => {
    // The row-label tooltip exists so a reader can check a row against his
    // own replay with the exact key Valve's log used. `PLAIN_ATTACK` has no
    // such spelling — it is our constant — so printing «Ключ датафіда:
    // PLAIN_ATTACK» would send him looking for a field no replay contains.
    //
    // The assertion above cannot see this: Testing Library reads text nodes,
    // never `title`. This one reads the attribute.
    render(
      response({
        matrix: emptyDamageMatrix({
          heroIds: HERO_IDS,
          rows: [plainAttackRow()],
          population: 12,
        }),
      }),
    );

    for (const label of within(region()).getAllByText(ui.uk.damagePlainAttack)) {
      expect(label.closest("[title]")).toBeNull();
    }
  });

  it("lets ONE row appear in more than one panel — the case this stream has and the other does not", () => {
    render();

    const section = region();
    const tables = within(section).getAllByRole("table");
    // The enemy panel and the friendly panel each hold the same row, with
    // their own numbers: 300 against an enemy, 10 on himself and 20 on an
    // ally. `abilityMatrixCellAt` read the blocks back; nothing here
    // re-classified anything.
    // "300" appears twice in the enemy panel — the cell and the panel total,
    // which for a single-target row are the same number. Counting rather
    // than singling one out keeps this about WHICH PANEL holds the row.
    expect(within(tables[0]!).getAllByText("300").length).toBeGreaterThan(0);
    expect(within(tables[1]!).getAllByText("10").length).toBeGreaterThan(0);
    expect(within(tables[1]!).getAllByText("20").length).toBeGreaterThan(0);
    // …and the row is not silently duplicated INTO the third panel: he did
    // not receive this, he dealt it.
    expect(within(tables[2]!).queryAllByText("300")).toEqual([]);
  });

  it("drives the panels off the PAGE's lens, and grows no selector of its own", () => {
    render();

    const section = region();
    // The hero rail and the unit toggle live in the shell's pinned band
    // (`MatchDetailControls`), above all three detail views. A second copy
    // here would be a second place to read a different answer from.
    expect(within(section).queryByRole("radiogroup")).toBeNull();
    expect(within(section).queryAllByRole("radio")).toEqual([]);
  });

  it("prints its own three denominators, and says when they are windowed", () => {
    const windowed = response({
      matrix: emptyDamageMatrix({
        heroIds: HERO_IDS,
        rows: [rowAcrossAllThree()],
        population: 100,
        noSource: {
          stream: "unattributedSource",
          banked: 20,
          bankedAny: 20,
          population: 100,
        },
      }),
    });
    render(windowed, false);

    const section = region();
    // The pair, never a bare percentage — and «(у вікні)» present, because a
    // denominator from a wider match than the numbers above it is the exact
    // way a coverage line lies.
    const line = within(section).getByText(/без героя-джерела/);
    expect(line.textContent).toContain("20");
    expect(line.textContent).toContain("100");
    expect(line.textContent).toContain("у вікні");
  });

  it("prints the refusal to claim polarity rather than only obeying it", () => {
    render();

    expect(
      within(region()).getByText(ui.uk.damageMatrixPolarityRefusal),
    ).toBeDefined();
  });

  it("renders cards instead of a grid on a phone", () => {
    vi.spyOn(layout, "useReportLayout").mockReturnValue("phone");

    render();

    const section = region();
    // Twelve columns do not fit 358px and no CSS class changes that
    // (07.1-06.6). One card is one row with its disclosure already open.
    expect(within(section).queryAllByRole("table")).toEqual([]);
    expect(within(section).getAllByRole("list").length).toBeGreaterThan(0);
  });

  it("says so, without a table, when no damage stream was banked", () => {
    render(response({ coverage: "no-damage-stream" }));

    const section = region();
    expect(within(section).getByText(ui.uk.damageMatrixNoStream)).toBeDefined();
    expect(within(section).queryAllByRole("table")).toEqual([]);
  });
});
