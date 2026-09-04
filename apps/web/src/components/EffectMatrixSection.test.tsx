import { displayNameForKey, heroName } from "@dotacoach/core";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { LocaleProvider, ui } from "../i18n";
import { renderWithProviders } from "../test/renderWithProviders";
import { EffectMatrixSection } from "./EffectMatrixSection";

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  fetchMatchEffects: vi.fn(),
}));

const STEAM_ID = 1088267496;
const MATCH_ID = 8978267656;
/** Juggernaut, Lich, Pudge. */
const HERO_IDS = [8, 31, 14];

const EMPTY_MATRIX: api.AbilityMatrix = {
  rows: [],
  heroIds: [],
  population: 0,
  unnamedCount: 0,
  illusionCount: 0,
  noSourceCount: 0,
};

function matrixRow(
  over: Partial<api.AbilityMatrixRow> = {},
): api.AbilityMatrixRow {
  return {
    abilityKey: "drow_ranger_trueshot",
    cells: {
      self: {},
      ally: { "8": { count: 1, totalSeconds: 5 } },
      enemy: {},
    },
    totals: {
      self: { count: 0, totalSeconds: undefined },
      ally: { count: 1, totalSeconds: 5 },
      enemy: { count: 0, totalSeconds: undefined },
    },
    ...over,
  };
}

function response(
  over: Partial<api.MatchEffectsResponse> = {},
): api.MatchEffectsResponse {
  return {
    coverage: "ok",
    entries: [],
    matrix: {
      ...EMPTY_MATRIX,
      rows: [matrixRow()],
      heroIds: HERO_IDS,
      population: 1,
    },
    ...over,
  };
}

function render() {
  return renderWithProviders(
    <LocaleProvider>
      <EffectMatrixSection steamAccountId={STEAM_ID} matchId={MATCH_ID} />
    </LocaleProvider>,
  );
}

describe("EffectMatrixSection (Phase 7.1, 07.1-01)", () => {
  it("renders all three blocks by their accessible name, the ability row by its human name (D-03) and one hero column by visible text", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(response());

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    expect(
      within(region).getByRole("region", {
        name: ui.uk.abilityMatrixSelfHeading,
      }),
    ).toBeInTheDocument();
    expect(
      within(region).getByRole("region", {
        name: ui.uk.abilityMatrixAllyHeading,
      }),
    ).toBeInTheDocument();
    expect(
      within(region).getByRole("region", {
        name: ui.uk.abilityMatrixEnemyHeading,
      }),
    ).toBeInTheDocument();
    // No assertion touches a CSS class, a data-testid or DOM structure —
    // every read here is by accessible role/name or visible text. The
    // ability row is addressed by its HUMAN NAME (07.1-02, D-03) — proving
    // the icon/name lookups are wired through the matrix, not only through
    // the icon component in isolation (see AbilityIcon.test.tsx).
    const abilityName = displayNameForKey("drow_ranger_trueshot");
    expect(abilityName).toBeDefined();
    expect(within(region).getAllByText(abilityName!).length).toBeGreaterThan(0);
    expect(within(region).getAllByText(heroName(8)).length).toBeGreaterThan(0);
  });

  it("renders the total column, one per block, summing that row's cells in the same block", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(response());

    render();

    const allyBlock = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixAllyHeading,
    });
    const table = within(allyBlock).getByRole("table");
    const cells = within(table).getAllByRole("cell");
    // ability, hero(8), hero(31), hero(14), total — the fixture's only ally
    // cell is hero 8 at 5s, so the total for this row is also 5s.
    expect(cells[cells.length - 1]).toHaveTextContent(
      ui.uk.effectsSecondsValue(5),
    );
  });

  it("renders nothing at all while the query is loading", async () => {
    let resolve: (value: api.MatchEffectsResponse) => void = () => {};
    vi.mocked(api.fetchMatchEffects).mockReturnValue(
      new Promise<api.MatchEffectsResponse>((r) => {
        resolve = r;
      }),
    );

    render();

    expect(
      screen.queryByRole("region", { name: ui.uk.abilityMatrixHeading }),
    ).toBeNull();
    resolve(response());
    await waitFor(() =>
      expect(
        screen.getByRole("region", { name: ui.uk.abilityMatrixHeading }),
      ).toBeDefined(),
    );
  });

  it("renders nothing when the request fails", async () => {
    vi.mocked(api.fetchMatchEffects).mockRejectedValue(new Error("boom"));

    render();

    await waitFor(() =>
      expect(
        screen.queryByRole("region", { name: ui.uk.abilityMatrixHeading }),
      ).toBeNull(),
    );
  });

  it("names the absent stream instead of rendering the matrix", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      response({ coverage: "no-modifier-stream", matrix: EMPTY_MATRIX }),
    );

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    expect(
      within(region).getByText(ui.uk.abilityMatrixNoStream),
    ).toBeInTheDocument();
    expect(within(region).queryByRole("table")).not.toBeInTheDocument();
  });

  it("shows the criterion-5 verdict label when the payload's own entries say unverified", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      response({
        entries: [
          {
            sourceHeroId: 8,
            bearerHeroId: 31,
            kind: "stun",
            unverified: true,
          },
        ],
      }),
    );

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    expect(
      within(region).getByText(ui.uk.effectsUnverifiedHeading),
    ).toBeInTheDocument();
  });

  it("hides the criterion-5 verdict label when every entry is verified", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      response({
        entries: [
          {
            sourceHeroId: 8,
            bearerHeroId: 31,
            kind: "stun",
            unverified: false,
          },
        ],
      }),
    );

    render();

    await screen.findByRole("region", { name: ui.uk.abilityMatrixHeading });
    expect(
      screen.queryByText(ui.uk.effectsUnverifiedHeading),
    ).not.toBeInTheDocument();
  });
});

describe("EffectMatrixSection — the duration/count toggle (Phase 7.1, 07.1-02, D-02)", () => {
  /** hero 31's self cell: an `add` with no paired `remove` — a count with no closed span. */
  function rowWithUnpairedSelfCell(): api.AbilityMatrixRow {
    return matrixRow({
      cells: {
        self: { "31": { count: 2, totalSeconds: undefined } },
        ally: { "8": { count: 1, totalSeconds: 5 } },
        enemy: {},
      },
      totals: {
        self: { count: 2, totalSeconds: undefined },
        ally: { count: 1, totalSeconds: 5 },
        enemy: { count: 0, totalSeconds: undefined },
      },
    });
  }

  it("finds the toggle by its accessible group name and switches a cell's reading from seconds to count", async () => {
    const user = userEvent.setup();
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(response());

    render();

    await screen.findByRole("region", { name: ui.uk.abilityMatrixHeading });
    const group = screen.getByRole("group", {
      name: ui.uk.abilityMatrixModeLabel,
    });
    const allyBlock = screen.getByRole("region", {
      name: ui.uk.abilityMatrixAllyHeading,
    });
    // Columns: ability, hero(8), hero(31), hero(14), total — hero 8's ally
    // cell (index 1) is matrixRow()'s default: count 1, totalSeconds 5.
    const durationCells = within(
      within(allyBlock).getByRole("table"),
    ).getAllByRole("cell");
    expect(durationCells[1]).toHaveTextContent(ui.uk.effectsSecondsValue(5));

    await user.click(
      within(group).getByRole("radio", {
        name: ui.uk.abilityMatrixModeCount,
      }),
    );

    const countCells = within(
      within(allyBlock).getByRole("table"),
    ).getAllByRole("cell");
    expect(countCells[1]).toHaveTextContent(ui.uk.abilityMatrixCountValue(1));
    expect(countCells[1]).not.toHaveTextContent(ui.uk.effectsSecondsValue(5));
  });

  it("keeps an absent cell as an em dash in both modes — absence never becomes a zero", async () => {
    const user = userEvent.setup();
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(response());

    render();

    const allyBlock = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixAllyHeading,
    });
    // hero 31's ally cell (index 2): no `add` ever landed here.
    const durationCells = within(
      within(allyBlock).getByRole("table"),
    ).getAllByRole("cell");
    expect(durationCells[2]).toHaveTextContent("—");

    await user.click(
      screen.getByRole("radio", { name: ui.uk.abilityMatrixModeCount }),
    );

    const countCells = within(
      within(allyBlock).getByRole("table"),
    ).getAllByRole("cell");
    expect(countCells[2]).toHaveTextContent("—");
  });

  it("shows an em dash in duration mode and the real count in count mode for a cell whose adds never paired", async () => {
    const user = userEvent.setup();
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      response({
        matrix: {
          ...EMPTY_MATRIX,
          rows: [rowWithUnpairedSelfCell()],
          heroIds: HERO_IDS,
          population: 1,
        },
      }),
    );

    render();

    const selfBlock = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixSelfHeading,
    });
    // hero 31's self cell (index 2): count 2, no closed span.
    const durationCells = within(
      within(selfBlock).getByRole("table"),
    ).getAllByRole("cell");
    expect(durationCells[2]).toHaveTextContent("—");

    await user.click(
      screen.getByRole("radio", { name: ui.uk.abilityMatrixModeCount }),
    );

    const countCells = within(
      within(selfBlock).getByRole("table"),
    ).getAllByRole("cell");
    expect(countCells[2]).toHaveTextContent(ui.uk.abilityMatrixCountValue(2));
  });

  it("does not refetch when the mode changes — the toggle is presentation only", async () => {
    const user = userEvent.setup();
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(response());

    render();

    await screen.findByRole("region", { name: ui.uk.abilityMatrixHeading });
    // The module-level mock's call count is not reset between tests in this
    // file, so this asserts NO GROWTH from this render's own baseline —
    // never a hardcoded absolute count, which would be a false failure
    // depending on test order.
    const callsBeforeToggle = vi.mocked(api.fetchMatchEffects).mock.calls
      .length;

    await user.click(
      screen.getByRole("radio", { name: ui.uk.abilityMatrixModeCount }),
    );
    await user.click(
      screen.getByRole("radio", { name: ui.uk.abilityMatrixModeDuration }),
    );

    expect(api.fetchMatchEffects).toHaveBeenCalledTimes(callsBeforeToggle);
  });
});
