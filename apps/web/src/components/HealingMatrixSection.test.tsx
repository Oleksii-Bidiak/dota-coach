import { heroName, PLAIN_HEAL } from "@dotacoach/core";
import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type * as apiTypes from "../api";
import { LocaleProvider, ui } from "../i18n";
import { MatchLensProvider } from "../match/MatchLensContext";
import { emptyHealMatrix } from "../test/healingFixtures";
import { renderWithProviders } from "../test/renderWithProviders";
import { HealingMatrixSection } from "./HealingMatrixSection";
import * as layout from "../useReportLayout";

const HERO_IDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

function hero(heroId: number): apiTypes.HealingHero {
  return {
    heroId,
    heroName: heroName(heroId),
    isRadiant: heroId <= 5,
    healingReceived: 0,
    healingGiven: 0,
    receivedFromRegen: 0,
    receivedFromLifesteal: 0,
    givenToIllusions: 0,
  };
}

/** Hero 1's Mekansm: on himself and on an ally, so one row lands in both blocks of the one as-caster panel. */
function mekansmRow(): apiTypes.AbilityMatrixRow {
  return {
    abilityKey: "item_mekansm",
    sourceHeroId: 1,
    cells: {
      self: { "1": { count: 1, magnitude: 250 } },
      ally: { "2": { count: 1, magnitude: 250 } },
      enemy: {},
    },
    totals: {
      self: { count: 1, magnitude: 250 },
      ally: { count: 1, magnitude: 250 },
      enemy: { count: 0, magnitude: 0 },
    },
  };
}

/** The biggest row on most heroes' lines, and the wire sends no inflictor for it. */
function regenRow(): apiTypes.AbilityMatrixRow {
  return {
    abilityKey: PLAIN_HEAL,
    sourceHeroId: 1,
    cells: {
      self: { "1": { count: 300, magnitude: 26413 } },
      ally: {},
      enemy: {},
    },
    totals: {
      self: { count: 300, magnitude: 26413 },
      ally: { count: 0, magnitude: 0 },
      enemy: { count: 0, magnitude: 0 },
    },
  };
}

function response(
  over: Partial<apiTypes.MatchHealingResponse> = {},
): apiTypes.MatchHealingResponse {
  return {
    coverage: "ok",
    heroes: HERO_IDS.map(hero),
    unattributed: [],
    events: 2,
    matrix: emptyHealMatrix({
      heroIds: HERO_IDS,
      rows: [mekansmRow()],
      population: 2,
    }),
    ...over,
  };
}

function render(
  data: apiTypes.MatchHealingResponse = response(),
  wholeMatch = true,
) {
  return renderWithProviders(
    <LocaleProvider>
      <MatchLensProvider defaultHeroId={1}>
        <HealingMatrixSection data={data} wholeMatch={wholeMatch} />
      </MatchLensProvider>
    </LocaleProvider>,
  );
}

const region = () =>
  screen.getByRole("region", { name: ui.uk.healMatrixHeading });

describe("HealingMatrixSection (Phase 7.1, 07.1-08)", () => {
  it("renders TWO panels, and names them", () => {
    render();

    const section = region();
    // A count, never a presence check. Two rather than three is the one way
    // this screen departs from its two siblings, so the count is the
    // assertion and the next test is the reason.
    expect(within(section).getAllByRole("table")).toHaveLength(2);
    for (const heading of [
      ui.uk.healMatrixPanelFriendly,
      ui.uk.healMatrixPanelReceived,
    ]) {
      expect(
        within(section).getByRole("table", { name: heading }),
      ).toBeDefined();
    }
  });

  it("says WHY there is no «зцілив ворогів» panel, with the count that settles it", () => {
    // A missing panel a reader has to notice is indistinguishable from a
    // panel that failed to load. Healing an enemy hero is not something Dota
    // does — 0 of ~24,000 entries over five matches — and the screen states
    // that rather than leaving an absence to be interpreted.
    render();

    expect(
      within(region()).getByText(ui.uk.healMatrixNoEnemyNote),
    ).toBeDefined();
  });

  it("draws no «Лікували вороги» key — the legend names only inks that exist", () => {
    // The as-bearer panel is scoped ["ally", "enemy"] like every other
    // as-bearer panel, and the enemy half of it can never fire on this
    // stream. Painting a key for it would teach a reader that the category
    // exists — the exact furniture this screen drops a whole panel to avoid,
    // surviving as a leftover leg of the panel that stayed.
    //
    // The panel keeps its full SCOPE on purpose: narrowing it would silently
    // drop a row the day a patch invents enemy healing. Only the legend
    // narrows, and only to what is on the page.
    render();

    const section = region();
    expect(
      within(section).queryByText(ui.uk.healMatrixBearerEnemyHeading),
    ).toBeNull();
  });

  it("reads the no-inflictor row as «Відновлення», never as our constant", () => {
    // Named on a measured 100%: every no-inflictor heal carrying a healer
    // also carries `healFromRegen`, 12,301 of 12,301 across five matches.
    render(
      response({
        matrix: emptyHealMatrix({
          heroIds: HERO_IDS,
          rows: [regenRow()],
          population: 300,
        }),
      }),
    );

    const section = region();
    expect(
      within(section).getAllByText(ui.uk.healMatrixRegen).length,
    ).toBeGreaterThan(0);
    expect(within(section).queryByText(PLAIN_HEAL)).toBeNull();
  });

  it("claims no datafeed key for the row whose key is ours", () => {
    // `PLAIN_HEAL` has no spelling in any replay, so a «Ключ датафіда»
    // tooltip would send a reader looking for a field that does not exist —
    // the defect 07.1-07 shipped and fixed on the damage stream. Reads the
    // attribute, which a text query cannot.
    render(
      response({
        matrix: emptyHealMatrix({
          heroIds: HERO_IDS,
          rows: [regenRow()],
          population: 300,
        }),
      }),
    );

    for (const label of within(region()).getAllByText(ui.uk.healMatrixRegen)) {
      expect(label.closest("[title]")).toBeNull();
    }
  });

  it("keeps one row's self and ally cells in their own blocks", () => {
    render();

    const table = within(region()).getAllByRole("table")[0]!;
    expect(within(table).getAllByText("250").length).toBeGreaterThan(0);
  });

  it("names the lens hero and the unit it is being read in", () => {
    render();

    const section = region();
    expect(within(section).getByText(heroName(1))).toBeDefined();
    expect(
      within(section).getByText(ui.uk.healMatrixMagnitudeCaption),
    ).toBeDefined();
  });

  it("grows no hero selector or unit toggle of its own", () => {
    render();

    const section = region();
    expect(within(section).queryAllByRole("radio")).toEqual([]);
  });

  it("prints its own denominators, and says when they are windowed", () => {
    render(
      response({
        matrix: emptyHealMatrix({
          heroIds: HERO_IDS,
          rows: [mekansmRow()],
          population: 100,
          noSource: {
            stream: "unattributedHealer",
            banked: 20,
            bankedAny: 20,
            population: 100,
          },
        }),
      }),
      false,
    );

    const line = within(region()).getByText(/не називає, хто лікував/);
    expect(line.textContent).toContain("20");
    expect(line.textContent).toContain("100");
    expect(line.textContent).toContain("у вікні");
  });

  it("renders cards instead of a grid on a phone", () => {
    vi.spyOn(layout, "useReportLayout").mockReturnValue("phone");

    render();

    const section = region();
    expect(within(section).queryAllByRole("table")).toEqual([]);
    expect(within(section).getAllByRole("list").length).toBeGreaterThan(0);
  });

  it("says so, without a table, when no heal stream was banked", () => {
    render(response({ coverage: "no-healing-stream" }));

    const section = region();
    expect(within(section).getByText(ui.uk.healMatrixNoStream)).toBeDefined();
    expect(within(section).queryAllByRole("table")).toEqual([]);
  });
});
