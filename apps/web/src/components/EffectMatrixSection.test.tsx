import {
  abilityRowBreakdown,
  displayNameForKey,
  heroName,
} from "@dotacoach/core";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { LocaleProvider, ui } from "../i18n";
import { MatchWindowProvider } from "../match/MatchWindowContext";
import { MatchWindowSlider } from "../match/MatchWindowSlider";
import { emptyAbilityMatrix } from "../test/effectsFixtures";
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

const EMPTY_MATRIX: api.AbilityMatrix = emptyAbilityMatrix();

function matrixRow(
  over: Partial<api.AbilityMatrixRow> = {},
): api.AbilityMatrixRow {
  return {
    abilityKey: "drow_ranger_trueshot",
    // Hero 14 (Pudge) applies it to hero 8's ally block — an arbitrary, but
    // rostered, caster (07.1-06.2 Task 1: the row's identity is now the
    // (ability, caster) pair).
    sourceHeroId: 14,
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

/**
 * Pudge (14) is `matrixRow()`'s default caster AND the default viewer here
 * (07.1-06.2 Task 3) — so every pre-existing fixture below keeps matching
 * the default «he applied it» direction (`EffectMatrixSectionBody`'s own
 * initial state) without each call site building its own roster. A test
 * whose subject IS the roster/selector passes its own via `over`.
 */
const DEFAULT_ROSTER: api.EffectsRosterEntry[] = [
  { heroId: 8, isRadiant: true, isViewer: false },
  { heroId: 31, isRadiant: false, isViewer: false },
  { heroId: 14, isRadiant: false, isViewer: true },
];

/** Row A: Pudge (14, the default viewer) applies it to ally 8. */
function rowCastBy14(): api.AbilityMatrixRow {
  return {
    abilityKey: "ability_from_14",
    sourceHeroId: 14,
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
  };
}

/** Row B: Juggernaut (8) applies a DIFFERENT ability to ally 14 (Pudge). */
function rowCastBy8(): api.AbilityMatrixRow {
  return {
    abilityKey: "ability_from_8",
    sourceHeroId: 8,
    cells: {
      self: {},
      ally: { "14": { count: 1, totalSeconds: 3 } },
      enemy: {},
    },
    totals: {
      self: { count: 0, totalSeconds: undefined },
      ally: { count: 1, totalSeconds: 3 },
      enemy: { count: 0, totalSeconds: undefined },
    },
  };
}

/** A row split across TWO relation blocks — the merged case a three-panel table could not express in one row. Cast by Pudge (14, the default viewer): ally cell for hero 8, enemy cell for hero 31. */
function rowSplitAcrossBlocks(): api.AbilityMatrixRow {
  return matrixRow({
    cells: {
      self: {},
      ally: { "8": { count: 1, totalSeconds: 5 } },
      enemy: { "31": { count: 1, totalSeconds: 9 } },
    },
    totals: {
      self: { count: 0, totalSeconds: undefined },
      ally: { count: 1, totalSeconds: 5 },
      enemy: { count: 1, totalSeconds: 9 },
    },
  });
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
    roster: DEFAULT_ROSTER,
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

/** With the SAME page-wide provider `MatchPage.tsx` wraps the view dispatch
 * in (07.1-04, D-07) — the slider mounted alongside the section, exactly the
 * shape a windowed view actually renders under. */
function renderWindowed() {
  return renderWithProviders(
    <LocaleProvider>
      <MatchWindowProvider matchBounds={{ fromSeconds: 0, toSeconds: 100 }}>
        <MatchWindowSlider />
        <EffectMatrixSection steamAccountId={STEAM_ID} matchId={MATCH_ID} />
      </MatchWindowProvider>
    </LocaleProvider>,
  );
}

describe("EffectMatrixSection (Phase 7.1, 07.1-01)", () => {
  it("renders exactly one table for the whole matrix — a count, never a presence check (07.1-06.5)", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(response());

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    expect(within(region).getAllByRole("table")).toHaveLength(1);
  });

  it("renders the ability row by its human name (D-03) and one hero column by visible text", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(response());

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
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

  it("shows the row's whole-row total in the total column for a row with cells in TWO different blocks — the number per-panel totals could not express", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      response({
        matrix: {
          ...EMPTY_MATRIX,
          rows: [rowSplitAcrossBlocks()],
          heroIds: HERO_IDS,
          population: 2,
        },
      }),
    );

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    const table = within(region).getByRole("table");
    const cells = within(table).getAllByRole("cell");
    // ability, hero(8)=ally 5s, hero(31)=enemy 9s, hero(14)=—, total.
    // Whole-row total is 5 + 9 = 14, which no single relation block held.
    expect(cells[cells.length - 1]).toHaveTextContent(
      ui.uk.abilityMatrixDurationValue(14),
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
    const table = screen.getByRole("table");
    // Columns: ability, hero(8), hero(31), hero(14), total — hero 8's ally
    // cell (index 1) is matrixRow()'s default: count 1, totalSeconds 5.
    const durationCells = within(table).getAllByRole("cell");
    // The matrix's own formatter (07.1-06.3 Task 3), not effectsSecondsValue.
    expect(durationCells[1]).toHaveTextContent(
      ui.uk.abilityMatrixDurationValue(5),
    );

    await user.click(
      within(group).getByRole("radio", {
        name: ui.uk.abilityMatrixModeCount,
      }),
    );

    const countCells = within(table).getAllByRole("cell");
    expect(countCells[1]).toHaveTextContent(ui.uk.abilityMatrixCountValue(1));
    expect(countCells[1]).not.toHaveTextContent(
      ui.uk.abilityMatrixDurationValue(5),
    );
  });

  it("leaves an absent cell EMPTY in both modes — absence never becomes a zero, and since 07.1-06.6 never an em dash either", async () => {
    const user = userEvent.setup();
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(response());

    render();

    await screen.findByRole("region", { name: ui.uk.abilityMatrixHeading });
    const table = screen.getByRole("table");
    // hero 31's ally cell (index 2): no add ever landed here. 386 of this
    // grid's 890 cells carry a value, so the other 504 dashes were the
    // loudest thing on the screen while saying nothing an empty cell does not.
    const durationCells = within(table).getAllByRole("cell");
    expect(durationCells[2]).toHaveTextContent("");
    expect(durationCells[2]?.textContent).toBe("");

    await user.click(
      screen.getByRole("radio", { name: ui.uk.abilityMatrixModeCount }),
    );

    const countCells = within(table).getAllByRole("cell");
    expect(countCells[2]?.textContent).toBe("");
  });

  it("shows nothing in duration mode and the real count in count mode for a cell whose adds never paired", async () => {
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

    await screen.findByRole("region", { name: ui.uk.abilityMatrixHeading });
    const table = screen.getByRole("table");
    // hero 31's self cell (index 2): count 2, no closed span.
    const durationCells = within(table).getAllByRole("cell");
    expect(durationCells[2]).toHaveTextContent("");
    expect(durationCells[2]?.textContent).toBe("");

    await user.click(
      screen.getByRole("radio", { name: ui.uk.abilityMatrixModeCount }),
    );

    const countCells = within(table).getAllByRole("cell");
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

  it("does not refetch when the direction changes — presentation only, the same rule as the mode toggle (07.1-06.5)", async () => {
    const user = userEvent.setup();
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(response());

    render();

    await screen.findByRole("region", { name: ui.uk.abilityMatrixHeading });
    const callsBeforeToggle = vi.mocked(api.fetchMatchEffects).mock.calls
      .length;

    await user.click(
      screen.getByRole("radio", {
        name: ui.uk.abilityMatrixDirectionAsBearer,
      }),
    );
    await user.click(
      screen.getByRole("radio", {
        name: ui.uk.abilityMatrixDirectionAsCaster,
      }),
    );

    expect(api.fetchMatchEffects).toHaveBeenCalledTimes(callsBeforeToggle);
  });
});

describe("EffectMatrixSection — the three D-06 holes and the polarity refusal (07.1-03, D-05/D-06)", () => {
  /** Distinct, non-round numbers — no two figures share a value. */
  const DISTINCT_MATRIX_HOLES: Pick<
    api.AbilityMatrix,
    "population" | "unnamed" | "illusion" | "noSource" | "typedFlag"
  > = {
    population: 50,
    unnamed: {
      stream: "unnamedAbility",
      banked: 7,
      bankedAny: 7,
      population: 50,
    },
    illusion: {
      stream: "illusionBearer",
      banked: 13,
      bankedAny: 13,
      population: 50,
    },
    noSource: {
      stream: "noHeroSource",
      banked: 4,
      bankedAny: 4,
      population: 50,
    },
    typedFlag: {
      stream: "typedEffectFlag",
      banked: 19,
      bankedAny: 19,
      population: 50,
    },
  };

  it("shows each hole's numerator AND its denominator as visible text — a line missing either half would not be found", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      response({
        matrix: {
          ...EMPTY_MATRIX,
          rows: [matrixRow()],
          heroIds: HERO_IDS,
          ...DISTINCT_MATRIX_HOLES,
        },
      }),
    );

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });

    const unnamedLine = within(region).getByText(
      ui.uk.abilityMatrixUnnamedCoverageLine(DISTINCT_MATRIX_HOLES.unnamed),
    );
    expect(unnamedLine.textContent).toContain("7");
    expect(unnamedLine.textContent).toContain("50");

    const illusionLine = within(region).getByText(
      ui.uk.abilityMatrixIllusionCoverageLine(DISTINCT_MATRIX_HOLES.illusion),
    );
    expect(illusionLine.textContent).toContain("13");
    expect(illusionLine.textContent).toContain("50");

    const noSourceLine = within(region).getByText(
      ui.uk.abilityMatrixNoSourceCoverageLine(DISTINCT_MATRIX_HOLES.noSource),
    );
    expect(noSourceLine.textContent).toContain("4");
    expect(noSourceLine.textContent).toContain("50");
  });

  it("states the three hole lines when the matrix has rows, AND when it is empty — an empty matrix still names its denominators", async () => {
    for (const rows of [[matrixRow()], []]) {
      vi.mocked(api.fetchMatchEffects).mockResolvedValue(
        response({
          matrix: {
            ...EMPTY_MATRIX,
            rows,
            heroIds: HERO_IDS,
            ...DISTINCT_MATRIX_HOLES,
          },
        }),
      );

      const { unmount } = render();

      const region = await screen.findByRole("region", {
        name: ui.uk.abilityMatrixHeading,
      });
      expect(
        within(region).getByText(
          ui.uk.abilityMatrixUnnamedCoverageLine(DISTINCT_MATRIX_HOLES.unnamed),
        ),
      ).toBeInTheDocument();
      expect(
        within(region).getByText(
          ui.uk.abilityMatrixIllusionCoverageLine(
            DISTINCT_MATRIX_HOLES.illusion,
          ),
        ),
      ).toBeInTheDocument();
      expect(
        within(region).getByText(
          ui.uk.abilityMatrixNoSourceCoverageLine(
            DISTINCT_MATRIX_HOLES.noSource,
          ),
        ),
      ).toBeInTheDocument();

      unmount();
    }
  });

  it("shows the polarity refusal as visible text, with the figure taken from the fixture rather than a constant", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      response({
        matrix: {
          ...EMPTY_MATRIX,
          rows: [matrixRow()],
          heroIds: HERO_IDS,
          ...DISTINCT_MATRIX_HOLES,
        },
      }),
    );

    const { unmount } = render();

    let region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    expect(
      within(region).getByText(
        ui.uk.abilityMatrixPolarityRefusal(DISTINCT_MATRIX_HOLES.typedFlag),
      ),
    ).toBeInTheDocument();
    unmount();

    // Change ONLY the fixture's counter — the rendered sentence must change
    // with it, proving the figure is read from the payload, not hardcoded.
    const changedTypedFlag: api.AbilityMatrix["typedFlag"] = {
      stream: "typedEffectFlag",
      banked: 31,
      bankedAny: 31,
      population: 50,
    };
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      response({
        matrix: {
          ...EMPTY_MATRIX,
          rows: [matrixRow()],
          heroIds: HERO_IDS,
          ...DISTINCT_MATRIX_HOLES,
          typedFlag: changedTypedFlag,
        },
      }),
    );

    render();

    region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    expect(
      within(region).queryByText(
        ui.uk.abilityMatrixPolarityRefusal(DISTINCT_MATRIX_HOLES.typedFlag),
      ),
    ).not.toBeInTheDocument();
    expect(
      within(region).getByText(
        ui.uk.abilityMatrixPolarityRefusal(changedTypedFlag),
      ),
    ).toBeInTheDocument();
  });

  it("renders no percent sign anywhere in the section's text content", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      response({
        matrix: {
          ...EMPTY_MATRIX,
          rows: [matrixRow()],
          heroIds: HERO_IDS,
          ...DISTINCT_MATRIX_HOLES,
        },
      }),
    );

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    expect(region.textContent ?? "").not.toContain("%");
  });
});

describe("EffectMatrixSection — the reworded unnamed/no-source coverage sentences (07.1-06.1 Task 2, founder ruling 2026-09-05)", () => {
  /** Distinct, non-round numbers — same convention as `DISTINCT_MATRIX_HOLES` above. */
  const HOLES: Pick<
    api.AbilityMatrix,
    "population" | "unnamed" | "illusion" | "noSource" | "typedFlag"
  > = {
    population: 50,
    unnamed: {
      stream: "unnamedAbility",
      banked: 7,
      bankedAny: 7,
      population: 50,
    },
    illusion: {
      stream: "illusionBearer",
      banked: 13,
      bankedAny: 13,
      population: 50,
    },
    noSource: {
      stream: "noHeroSource",
      banked: 4,
      bankedAny: 4,
      population: 50,
    },
    typedFlag: {
      stream: "typedEffectFlag",
      banked: 19,
      bankedAny: 19,
      population: 50,
    },
  };

  function withHoles(): api.MatchEffectsResponse {
    return response({
      matrix: {
        ...EMPTY_MATRIX,
        rows: [matrixRow()],
        heroIds: HERO_IDS,
        ...HOLES,
      },
    });
  }

  it("states the unnamed hole's class — map furniture — its pair, and the re-check command, in Ukrainian", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(withHoles());

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    const line = within(region).getByText(
      ui.uk.abilityMatrixUnnamedCoverageLine(HOLES.unnamed),
    );
    expect(line.textContent).toContain("вежі");
    expect(line.textContent).toContain("фонтан");
    expect(line.textContent).toContain("дорога");
    expect(line.textContent).toContain("7");
    expect(line.textContent).toContain("50");
    expect(line.textContent).toContain("pnpm effect-matrix:coverage");
  });

  it("states the unnamed hole's class, its pair, and the re-check command, in English", async () => {
    localStorage.setItem("dotacoach.locale", "en");
    try {
      vi.mocked(api.fetchMatchEffects).mockResolvedValue(withHoles());

      render();

      const region = await screen.findByRole("region", {
        name: ui.en.abilityMatrixHeading,
      });
      const line = within(region).getByText(
        ui.en.abilityMatrixUnnamedCoverageLine(HOLES.unnamed),
      );
      expect(line.textContent).toContain("towers");
      expect(line.textContent).toContain("fountain");
      expect(line.textContent).toContain("road");
      expect(line.textContent).toContain("7");
      expect(line.textContent).toContain("50");
      expect(line.textContent).toContain("pnpm effect-matrix:coverage");
    } finally {
      localStorage.removeItem("dotacoach.locale");
    }
  });

  it("states the no-source hole's class — neutrals, Roshan, the Tormentor — its pair, the this-match scope, and the re-check command, in Ukrainian", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(withHoles());

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    const line = within(region).getByText(
      ui.uk.abilityMatrixNoSourceCoverageLine(HOLES.noSource),
    );
    expect(line.textContent).toContain("Нейтрали");
    expect(line.textContent).toContain("Рошан");
    expect(line.textContent).toContain("Тормент");
    expect(line.textContent).toContain("4");
    expect(line.textContent).toContain("50");
    expect(line.textContent).toContain("цьому матчі");
    expect(line.textContent).toContain("pnpm effect-matrix:coverage");
  });

  it("states the no-source hole's class, its pair, the this-match scope, and the re-check command, in English", async () => {
    localStorage.setItem("dotacoach.locale", "en");
    try {
      vi.mocked(api.fetchMatchEffects).mockResolvedValue(withHoles());

      render();

      const region = await screen.findByRole("region", {
        name: ui.en.abilityMatrixHeading,
      });
      const line = within(region).getByText(
        ui.en.abilityMatrixNoSourceCoverageLine(HOLES.noSource),
      );
      expect(line.textContent).toContain("Neutral creeps");
      expect(line.textContent).toContain("Roshan");
      expect(line.textContent).toContain("Tormentor");
      expect(line.textContent).toContain("4");
      expect(line.textContent).toContain("50");
      expect(line.textContent).toContain("this match");
      expect(line.textContent).toContain("pnpm effect-matrix:coverage");
    } finally {
      localStorage.removeItem("dotacoach.locale");
    }
  });

  it("still renders the illusion sentence and the polarity refusal with their own pairs, in English", async () => {
    localStorage.setItem("dotacoach.locale", "en");
    try {
      vi.mocked(api.fetchMatchEffects).mockResolvedValue(withHoles());

      render();

      const region = await screen.findByRole("region", {
        name: ui.en.abilityMatrixHeading,
      });
      expect(
        within(region).getByText(
          ui.en.abilityMatrixIllusionCoverageLine(HOLES.illusion),
        ),
      ).toBeInTheDocument();
      expect(
        within(region).getByText(
          ui.en.abilityMatrixPolarityRefusal(HOLES.typedFlag),
        ),
      ).toBeInTheDocument();
    } finally {
      localStorage.removeItem("dotacoach.locale");
    }
  });
});

describe("EffectMatrixSection — the in-place accordion (07.1-06.1 Task 4, founder ruling 2026-09-05 item 3)", () => {
  it("every ability row's disclosure reports itself unexpanded on first render", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(response());

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    const abilityName = displayNameForKey("drow_ranger_trueshot")!;
    const disclosure = within(region).getByRole("button", {
      name: ui.uk.abilityMatrixExpandLabel(abilityName, heroName(14)),
    });
    expect(disclosure).toHaveAttribute("aria-expanded", "false");
  });

  it("activating a row's disclosure reveals its breakdown, named after the ROW (ability + caster), and the control reports itself expanded", async () => {
    const user = userEvent.setup();
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(response());

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    const abilityName = displayNameForKey("drow_ranger_trueshot")!;
    const disclosure = within(region).getByRole("button", {
      name: ui.uk.abilityMatrixExpandLabel(abilityName, heroName(14)),
    });

    await user.click(disclosure);

    expect(disclosure).toHaveAttribute("aria-expanded", "true");
    const breakdownLabel = ui.uk.abilityMatrixBreakdownLabel(
      abilityName,
      heroName(14),
    );
    const breakdown = within(region).getByRole("list", {
      name: breakdownLabel,
    });
    // hero 8's ally cell (count 1, totalSeconds 5) is the fixture's only entry.
    expect(within(breakdown).getByText(heroName(8))).toBeInTheDocument();

    await user.click(disclosure);
    expect(disclosure).toHaveAttribute("aria-expanded", "false");
    expect(
      within(region).queryByRole("list", { name: breakdownLabel }),
    ).not.toBeInTheDocument();
  });

  it("expanding a row reveals a breakdown listing targets from MORE THAN ONE relation block — the merged case (07.1-06.5 Task 3)", async () => {
    const user = userEvent.setup();
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      response({
        matrix: {
          ...EMPTY_MATRIX,
          rows: [rowSplitAcrossBlocks()],
          heroIds: HERO_IDS,
          population: 2,
        },
      }),
    );

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    const abilityName = displayNameForKey("drow_ranger_trueshot")!;
    const disclosure = within(region).getByRole("button", {
      name: ui.uk.abilityMatrixExpandLabel(abilityName, heroName(14)),
    });
    await user.click(disclosure);

    const breakdown = within(region).getByRole("list", {
      name: ui.uk.abilityMatrixBreakdownLabel(abilityName, heroName(14)),
    });
    // hero 8 (the ally target) and hero 31 (the enemy target) both render in
    // the SAME breakdown list — a merged row's targets can be allies and
    // enemies at once.
    expect(within(breakdown).getByText(heroName(8))).toBeInTheDocument();
    expect(within(breakdown).getByText(heroName(31))).toBeInTheDocument();
  });

  it("keeps a collapsed row's ten hero columns plus the ability and total columns — the scope fence, checked rather than promised", async () => {
    // The ten-hero matrix stays on ALL TEN heroes (founder correction,
    // .planning/STATE.md 2026-09-05) — this asserts the column COUNT rather
    // than trusting the plan's own prose.
    const TEN_HERO_IDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      response({
        matrix: {
          ...EMPTY_MATRIX,
          rows: [matrixRow()],
          heroIds: TEN_HERO_IDS,
          population: 1,
        },
      }),
    );

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    const table = within(region).getByRole("table");
    // ability + 10 hero columns + total = 12 cells on the one collapsed row.
    expect(within(table).getAllByRole("cell")).toHaveLength(12);
  });
});

describe("EffectMatrixSection — one merged table replaces three panels (07.1-06.5 Task 3, founder ruling 2026-09-05)", () => {
  /**
   * Retires two guarantees the panels used to carry, per the plan's own
   * instruction: 07.1-06.1 Task 5's "three panel regions as siblings" and
   * 07.1-06.3 Task 2's "self panel goes last" both asserted something about
   * THREE DOM regions that no longer exist — a merged table has exactly one
   * region and one table. The case each was protecting is restated below as
   * the assertion that carries the SAME meaning forward: a self-relation
   * cell and an enemy-relation cell are distinguishable in the SAME row
   * (Task 3's own acceptance criterion), which is what the panel split and
   * the panel order together existed to make visible.
   */
  it("a cell for an enemy-block hero and a cell for an ally-block hero in the SAME row are both found by their relation's own words, and differ from each other", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      response({
        matrix: {
          ...EMPTY_MATRIX,
          rows: [rowSplitAcrossBlocks()],
          heroIds: HERO_IDS,
          population: 2,
        },
      }),
    );

    render();

    await screen.findByRole("region", { name: ui.uk.abilityMatrixHeading });

    // 07.1-06.6 — the figure is bare in ink; the unit rejoins the ACCESSIBLE
    // name, so a screen reader never hears a number with no unit.
    const allyCellName = `${ui.uk.abilityMatrixDurationValue(5)} ${ui.uk.abilityMatrixDurationUnit(5)}, ${ui.uk.abilityMatrixAllyHeading}`;
    const enemyCellName = `${ui.uk.abilityMatrixDurationValue(9)} ${ui.uk.abilityMatrixDurationUnit(9)}, ${ui.uk.abilityMatrixEnemyHeading}`;
    expect(
      screen.getByRole("cell", { name: allyCellName }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("cell", { name: enemyCellName }),
    ).toBeInTheDocument();
    expect(allyCellName).not.toBe(enemyCellName);
  });

  it("the same distinction survives the as-bearer direction too — the two cells stay readable regardless of which hero is selected", async () => {
    const user = userEvent.setup();
    const rosterViewer8: api.EffectsRosterEntry[] = [
      { heroId: 8, isRadiant: true, isViewer: true },
      { heroId: 31, isRadiant: false, isViewer: false },
      { heroId: 14, isRadiant: false, isViewer: false },
    ];
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      response({
        roster: rosterViewer8,
        matrix: {
          ...EMPTY_MATRIX,
          rows: [rowSplitAcrossBlocks()],
          heroIds: HERO_IDS,
          population: 2,
        },
      }),
    );

    render();

    await screen.findByRole("region", { name: ui.uk.abilityMatrixHeading });
    await user.click(
      screen.getByRole("radio", {
        name: ui.uk.abilityMatrixDirectionAsBearer,
      }),
    );

    // Hero 8 (viewer, now bearer) pulls this row into view; hero 31's enemy
    // cell renders alongside it in the SAME row, still distinguishable.
    expect(
      screen.getByRole("cell", {
        name: `${ui.uk.abilityMatrixDurationValue(5)} ${ui.uk.abilityMatrixDurationUnit(5)}, ${ui.uk.abilityMatrixBearerAllyHeading}`,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("cell", {
        name: `${ui.uk.abilityMatrixDurationValue(9)} ${ui.uk.abilityMatrixDurationUnit(9)}, ${ui.uk.abilityMatrixBearerEnemyHeading}`,
      }),
    ).toBeInTheDocument();
  });

  it("prints the two colour keys as visible text, composed from the same headings the cells read, and they change when the direction is flipped", async () => {
    const user = userEvent.setup();
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(response());

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    const forwardKey = ui.uk.abilityMatrixFriendlyKey(
      ui.uk.abilityMatrixSelfHeading,
      ui.uk.abilityMatrixAllyHeading,
    );
    expect(within(region).getByText(forwardKey)).toBeInTheDocument();
    expect(
      within(region).getByText(ui.uk.abilityMatrixEnemyHeading),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("radio", {
        name: ui.uk.abilityMatrixDirectionAsBearer,
      }),
    );

    const reverseKey = ui.uk.abilityMatrixFriendlyKey(
      ui.uk.abilityMatrixBearerSelfHeading,
      ui.uk.abilityMatrixBearerAllyHeading,
    );
    expect(within(region).getByText(reverseKey)).toBeInTheDocument();
    expect(
      within(region).getByText(ui.uk.abilityMatrixBearerEnemyHeading),
    ).toBeInTheDocument();
    expect(reverseKey).not.toBe(forwardKey);
  });

  it("gives the table its own accessible name via the hidden caption (hideCaption) — a DIFFERENT string from the visible colour keys, so nothing duplicates now that there is no panel heading (07.1-06.2 Task 4 defect one)", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(response());

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    expect(
      within(region).getByRole("table", { name: ui.uk.abilityMatrixTableName }),
    ).toBeInTheDocument();
    const friendlyKey = ui.uk.abilityMatrixFriendlyKey(
      ui.uk.abilityMatrixSelfHeading,
      ui.uk.abilityMatrixAllyHeading,
    );
    expect(within(region).getByText(friendlyKey)).toBeInTheDocument();
    expect(friendlyKey).not.toBe(ui.uk.abilityMatrixTableName);
  });
});

describe("EffectMatrixSection — every fraction rounded in the breakdown (07.1-06.1 Task 5, founder ruling 2026-09-05 items 4/5)", () => {
  /**
   * Hero 8 and hero 31 share the ally block 1:2 on BOTH readings — a share
   * that does NOT round to a whole percentage (33.3% / 66.7%), so the
   * rounding is provably one decimal place rather than a coincidence.
   * Both `count` and `totalSeconds` carry the same ratio so the fixture
   * renders identically regardless of the section's default mode
   * ("duration" — `EffectMatrixSectionBody`'s own initial state).
   */
  function rowWithUnevenAllySplit(): api.AbilityMatrixRow {
    return matrixRow({
      cells: {
        self: {},
        ally: {
          "8": { count: 1, totalSeconds: 1 },
          "31": { count: 2, totalSeconds: 2 },
        },
        enemy: {},
      },
      totals: {
        self: { count: 0, totalSeconds: undefined },
        ally: { count: 3, totalSeconds: 3 },
        enemy: { count: 0, totalSeconds: undefined },
      },
    });
  }

  it("prints an expanded row's share to exactly one decimal place with a percent sign — Ukrainian, and the underlying float stays exact in core", async () => {
    const user = userEvent.setup();
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      response({
        matrix: {
          ...EMPTY_MATRIX,
          rows: [rowWithUnevenAllySplit()],
          heroIds: HERO_IDS,
          population: 3,
        },
      }),
    );

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    const abilityName = displayNameForKey("drow_ranger_trueshot")!;
    const disclosure = within(region).getByRole("button", {
      name: ui.uk.abilityMatrixExpandLabel(abilityName, heroName(14)),
    });
    await user.click(disclosure);

    expect(within(region).getByText("66.7%")).toBeInTheDocument();
    expect(within(region).getByText("33.3%")).toBeInTheDocument();

    // Same fixture, read directly off the core finder: the share is the
    // EXACT unrounded fraction, never 66.7/100 or 0.667 — the rounding
    // above is provably display-only. No relation parameter any more
    // (07.1-06.5 Task 1) — every hero with a cell anywhere in the row comes
    // back, and this fixture's only cells are in the ally block.
    const entries = abilityRowBreakdown(
      rowWithUnevenAllySplit(),
      HERO_IDS,
      "count",
    );
    const hero31 = entries.find((entry) => entry.heroId === 31);
    const hero8 = entries.find((entry) => entry.heroId === 8);
    expect(hero31?.share).toBe(2 / 3);
    expect(hero8?.share).toBe(1 / 3);
  });

  it("prints the same one-decimal share in English", async () => {
    localStorage.setItem("dotacoach.locale", "en");
    try {
      const user = userEvent.setup();
      vi.mocked(api.fetchMatchEffects).mockResolvedValue(
        response({
          matrix: {
            ...EMPTY_MATRIX,
            rows: [rowWithUnevenAllySplit()],
            heroIds: HERO_IDS,
            population: 3,
          },
        }),
      );

      render();

      const region = await screen.findByRole("region", {
        name: ui.en.abilityMatrixHeading,
      });
      const abilityName = displayNameForKey("drow_ranger_trueshot")!;
      const disclosure = within(region).getByRole("button", {
        name: ui.en.abilityMatrixExpandLabel(abilityName, heroName(14)),
      });
      await user.click(disclosure);

      expect(within(region).getByText("66.7%")).toBeInTheDocument();
      expect(within(region).getByText("33.3%")).toBeInTheDocument();
    } finally {
      localStorage.removeItem("dotacoach.locale");
    }
  });
});

describe("EffectMatrixSection — the page-wide window (07.1-04, D-07, criterion 8)", () => {
  const WIDE_MATRIX: api.AbilityMatrix = {
    ...EMPTY_MATRIX,
    rows: [matrixRow()],
    heroIds: HERO_IDS,
    population: 50,
    unnamed: {
      stream: "unnamedAbility",
      banked: 7,
      bankedAny: 7,
      population: 50,
    },
  };
  const NARROW_MATRIX: api.AbilityMatrix = {
    ...EMPTY_MATRIX,
    rows: [matrixRow()],
    heroIds: HERO_IDS,
    population: 10,
    unnamed: {
      stream: "unnamedAbility",
      banked: 2,
      bankedAny: 2,
      population: 10,
    },
  };

  // REAL timers throughout this describe block, deliberately: RTL's own
  // `findByRole`/`waitFor` poll via `setTimeout`, and faking that clock
  // while ALSO awaiting the section's own async fetch resolution deadlocks
  // both at once. The debounce is 300ms in real time — waiting past it with
  // `waitFor` (which itself uses real timers here) is simpler than mixing
  // fake and real clocks and just as effective a proof.

  it("renders exactly one window group on the effects view — a count, not a presence check (07.1-06.1 Task 5)", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      response({ matrix: WIDE_MATRIX }),
    );

    renderWindowed();
    await screen.findByRole("region", { name: ui.uk.abilityMatrixHeading });

    expect(
      screen.getAllByRole("group", { name: ui.uk.matchWindowGroupLabel }),
    ).toHaveLength(1);
  });

  it("costs at most one request per gesture, never one per pixel", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      response({ matrix: WIDE_MATRIX }),
    );

    renderWindowed();
    await screen.findByRole("region", { name: ui.uk.abilityMatrixHeading });
    const callsBeforeGesture = vi.mocked(api.fetchMatchEffects).mock.calls
      .length;

    const fromSlider = screen.getByRole("slider", {
      name: ui.uk.matchWindowFromLabel,
    });
    // Many pixels' worth of drag, none of them settled yet.
    fireEvent.change(fromSlider, { target: { value: "5" } });
    fireEvent.change(fromSlider, { target: { value: "10" } });
    fireEvent.change(fromSlider, { target: { value: "15" } });

    await waitFor(
      () =>
        expect(vi.mocked(api.fetchMatchEffects).mock.calls.length).toBe(
          callsBeforeGesture + 1,
        ),
      { timeout: 2000 },
    );
    // Stays at exactly one more — no further growth once the gesture settles.
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(vi.mocked(api.fetchMatchEffects).mock.calls.length).toBe(
      callsBeforeGesture + 1,
    );
  });

  it("the query key/fetch call carries the COMMITTED bounds and never an intermediate live value", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      response({ matrix: WIDE_MATRIX }),
    );

    renderWindowed();
    await screen.findByRole("region", { name: ui.uk.abilityMatrixHeading });
    const callsBeforeGesture = vi.mocked(api.fetchMatchEffects).mock.calls
      .length;

    const fromSlider = screen.getByRole("slider", {
      name: ui.uk.matchWindowFromLabel,
    });
    fireEvent.change(fromSlider, { target: { value: "5" } }); // intermediate
    fireEvent.change(fromSlider, { target: { value: "15" } }); // final, gesture settles here

    await waitFor(() =>
      expect(vi.mocked(api.fetchMatchEffects).mock.calls.length).toBe(
        callsBeforeGesture + 1,
      ),
    );

    const lastCall = vi.mocked(api.fetchMatchEffects).mock.calls.at(-1)!;
    expect(lastCall[2]).toEqual({ fromSeconds: 15, toSeconds: 100 });
  });

  it("the previous window's rows stay visible while the new window is loading, rather than the table emptying", async () => {
    // The module-level mock's call count is not reset between tests in this
    // file — asserted as growth from THIS test's own baseline, never an
    // absolute count (matches the established convention in the
    // duration/count toggle tests above).
    const callsBeforeThisTest = vi.mocked(api.fetchMatchEffects).mock.calls
      .length;
    let resolveSecond: (value: api.MatchEffectsResponse) => void = () => {};
    vi.mocked(api.fetchMatchEffects)
      .mockImplementationOnce(async () => response({ matrix: WIDE_MATRIX }))
      .mockImplementationOnce(
        () =>
          new Promise<api.MatchEffectsResponse>((resolve) => {
            resolveSecond = resolve;
          }),
      );

    renderWindowed();
    await screen.findByRole("region", { name: ui.uk.abilityMatrixHeading });
    const abilityName = displayNameForKey("drow_ranger_trueshot")!;
    expect(screen.getAllByText(abilityName).length).toBeGreaterThan(0);

    const fromSlider = screen.getByRole("slider", {
      name: ui.uk.matchWindowFromLabel,
    });
    fireEvent.change(fromSlider, { target: { value: "5" } });

    await waitFor(() =>
      expect(vi.mocked(api.fetchMatchEffects).mock.calls.length).toBe(
        callsBeforeThisTest + 2,
      ),
    );
    // The windowed fetch is pending (deliberately never resolved above) —
    // the previous window's rows are STILL on screen, not a blank table.
    expect(screen.getAllByText(abilityName).length).toBeGreaterThan(0);

    resolveSecond(response({ matrix: NARROW_MATRIX }));
  });

  it("narrows the window and a rendered hole line's DENOMINATOR changes on screen — never only in the payload", async () => {
    vi.mocked(api.fetchMatchEffects).mockImplementation(
      async (_steamAccountId, _matchId, window) =>
        response({
          matrix: window === undefined ? WIDE_MATRIX : NARROW_MATRIX,
        }),
    );

    renderWindowed();
    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    expect(
      within(region).getByText(
        ui.uk.abilityMatrixUnnamedCoverageLine(WIDE_MATRIX.unnamed),
      ),
    ).toBeInTheDocument();

    const fromSlider = screen.getByRole("slider", {
      name: ui.uk.matchWindowFromLabel,
    });
    fireEvent.change(fromSlider, { target: { value: "10" } });

    await waitFor(
      () =>
        expect(
          within(region).getByText(
            ui.uk.abilityMatrixUnnamedCoverageLine(
              NARROW_MATRIX.unnamed,
              false,
            ),
          ),
        ).toBeInTheDocument(),
      { timeout: 2000 },
    );
  });
});

describe("EffectMatrixSection — the hero selector, the direction toggle, and the caster on the line (07.1-06.2 Task 3, founder ruling 2026-09-05)", () => {
  it("selects the roster entry marked as the viewer's on first render, even when it is NOT first in column order", async () => {
    const rosterMarkingNonFirst: api.EffectsRosterEntry[] = [
      { heroId: 8, isRadiant: true, isViewer: false },
      { heroId: 31, isRadiant: false, isViewer: true },
      { heroId: 14, isRadiant: false, isViewer: false },
    ];
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      response({ roster: rosterMarkingNonFirst }),
    );

    render();

    const option = await screen.findByRole("radio", { name: heroName(31) });
    expect(option).toHaveProperty("checked", true);
  });

  it("selects the first roster entry when nobody is marked as the viewer's", async () => {
    const rosterMarkingNobody = DEFAULT_ROSTER.map((entry) => ({
      ...entry,
      isViewer: false,
    }));
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      response({ roster: rosterMarkingNobody }),
    );

    render();

    const option = await screen.findByRole("radio", { name: heroName(8) });
    expect(option).toHaveProperty("checked", true);
  });

  it("renders the no-roster sentence in place of the rail and the table when the response carries no roster at all, while the four coverage lines still print", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      response({ roster: [] }),
    );

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    expect(
      within(region).getByText(ui.uk.abilityMatrixNoRoster),
    ).toBeInTheDocument();
    expect(within(region).queryByRole("table")).not.toBeInTheDocument();

    expect(
      within(region).getByText(
        ui.uk.abilityMatrixUnnamedCoverageLine(EMPTY_MATRIX.unnamed),
      ),
    ).toBeInTheDocument();
    expect(
      within(region).getByText(
        ui.uk.abilityMatrixIllusionCoverageLine(EMPTY_MATRIX.illusion),
      ),
    ).toBeInTheDocument();
    expect(
      within(region).getByText(
        ui.uk.abilityMatrixNoSourceCoverageLine(EMPTY_MATRIX.noSource),
      ),
    ).toBeInTheDocument();
    expect(
      within(region).getByText(
        ui.uk.abilityMatrixPolarityRefusal(EMPTY_MATRIX.typedFlag),
      ),
    ).toBeInTheDocument();
  });

  it("switching the direction control changes the SET of ability names visible — the toggle changes the answer, not the label", async () => {
    const user = userEvent.setup();
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      response({
        matrix: {
          ...EMPTY_MATRIX,
          rows: [rowCastBy14(), rowCastBy8()],
          heroIds: HERO_IDS,
          population: 2,
        },
      }),
    );

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });

    // «Він діяв» (default) — the selected hero (Pudge, 14) is the CASTER:
    // only the row HE applied is visible.
    expect(within(region).getByText("ability_from_14")).toBeInTheDocument();
    expect(
      within(region).queryByText("ability_from_8"),
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("radio", {
        name: ui.uk.abilityMatrixDirectionAsBearer,
      }),
    );

    // «На нього діяли» — Pudge is now the BEARER: only the row applied TO
    // him is visible, the opposite set.
    expect(within(region).getByText("ability_from_8")).toBeInTheDocument();
    expect(
      within(region).queryByText("ability_from_14"),
    ).not.toBeInTheDocument();
  });

  it("shows every visible row's caster name — read off the row itself, never off a cell (checked on a caster with NO cell of his own)", async () => {
    // The default fixture: Pudge (14) is the caster but the ally block only
    // carries a cell for hero 8 — Pudge's own name cannot be coming from a
    // cell value, because he has none here.
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(response());

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });

    // The COMPOSED caster label ("Джерело: Pudge"), never the bare hero
    // name — bare "Pudge" alone is ambiguous (it is also the selected
    // column's header AND the rail's own radio label), so this asserts the
    // one string that can only come from the ability row's own source.
    //
    // Since 07.1-06.6 that string is the ACCESSIBLE NAME of the caster's
    // portrait rather than a second line of text (founder 2026-09-06:
    // «Джерело прибирай», and in the same breath «все одно треба буде якось
    // показувати, хто є джерелом, це база»). Criterion C-2 is therefore
    // still asserted here, on the row, in both directions — only the ink
    // changed, so the query moves from getByText to getByRole/img.
    expect(
      within(region).getByRole("img", {
        name: ui.uk.abilityMatrixCasterLabel(heroName(14)),
      }),
    ).toBeInTheDocument();
  });

  it("renders two rows sharing an ability key from different casters — both render, each with its own disclosure accessible name", async () => {
    const user = userEvent.setup();
    const rosterViewer8: api.EffectsRosterEntry[] = [
      { heroId: 8, isRadiant: true, isViewer: true },
      { heroId: 31, isRadiant: false, isViewer: false },
      { heroId: 14, isRadiant: false, isViewer: false },
    ];
    const sharedAbilityRows: api.AbilityMatrixRow[] = [
      {
        abilityKey: "shared_ability",
        sourceHeroId: 14,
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
      },
      {
        abilityKey: "shared_ability",
        sourceHeroId: 31,
        cells: {
          self: {},
          ally: { "8": { count: 2, totalSeconds: 6 } },
          enemy: {},
        },
        totals: {
          self: { count: 0, totalSeconds: undefined },
          ally: { count: 2, totalSeconds: 6 },
          enemy: { count: 0, totalSeconds: undefined },
        },
      },
    ];
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      response({
        roster: rosterViewer8,
        matrix: {
          ...EMPTY_MATRIX,
          rows: sharedAbilityRows,
          heroIds: HERO_IDS,
          population: 2,
        },
      }),
    );

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    // Hero 8 is selected by default (roster's own viewer); the «as-caster»
    // direction shows neither row (neither caster is 8) — switch to «на
    // нього діяли» so both rows (both applying to bearer 8) appear at once.
    await user.click(
      screen.getByRole("radio", {
        name: ui.uk.abilityMatrixDirectionAsBearer,
      }),
    );

    const abilityName = displayNameForKey("shared_ability") ?? "shared_ability";

    const disclosure14 = within(region).getByRole("button", {
      name: ui.uk.abilityMatrixExpandLabel(abilityName, heroName(14)),
    });
    const disclosure31 = within(region).getByRole("button", {
      name: ui.uk.abilityMatrixExpandLabel(abilityName, heroName(31)),
    });

    expect(disclosure14).toBeInTheDocument();
    expect(disclosure31).toBeInTheDocument();
    expect(disclosure14).not.toBe(disclosure31);
  });
});

describe("EffectMatrixSection — the disclosure that opens onto nothing (07.1-06.2 Task 4 defect two)", () => {
  /** No closed span for hero 8's ally cell — a count with no duration. */
  function rowWithNoClosedSpanForAlly(): api.AbilityMatrixRow {
    return {
      abilityKey: "ability_no_span",
      sourceHeroId: 14,
      cells: {
        self: {},
        ally: { "8": { count: 3, totalSeconds: undefined } },
        enemy: {},
      },
      totals: {
        self: { count: 0, totalSeconds: undefined },
        ally: { count: 3, totalSeconds: undefined },
        enemy: { count: 0, totalSeconds: undefined },
      },
    };
  }

  it("offers no disclosure for a row whose cell has a count but no closed span, in duration mode — while a sibling row with a duration still does", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      response({
        matrix: {
          ...EMPTY_MATRIX,
          rows: [matrixRow(), rowWithNoClosedSpanForAlly()],
          heroIds: HERO_IDS,
          population: 2,
        },
      }),
    );

    render();

    // EffectMatrixSectionBody's own default mode is "duration" — no toggle needed.
    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });

    const siblingAbilityName = displayNameForKey("drow_ranger_trueshot")!;
    expect(
      within(region).getByRole("button", {
        name: ui.uk.abilityMatrixExpandLabel(siblingAbilityName, heroName(14)),
      }),
    ).toBeInTheDocument();

    expect(
      within(region).queryByRole("button", {
        name: ui.uk.abilityMatrixExpandLabel("ability_no_span", heroName(14)),
      }),
    ).not.toBeInTheDocument();
    // The row's own cell content still renders — only the control is gone.
    expect(within(region).getByText("ability_no_span")).toBeInTheDocument();
  });
});

describe("EffectMatrixSection — the selected hero's own column, findable at a glance (07.1-06.3 Task 1, founder ruling 2026-09-05)", () => {
  it("marks the selected hero's own header in the table — and only that hero's", async () => {
    // response()'s DEFAULT_ROSTER marks hero 14 (Pudge) as the viewer, so 14
    // is the default selected hero (EffectMatrixSectionBody's own lazy init).
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(response());

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    expect(
      within(region).getByRole("columnheader", {
        name: heroName(14),
        current: true,
      }),
    ).toBeInTheDocument();
    // A mark on every column would mark nothing — the same query rejects
    // an unselected hero's header.
    expect(
      within(region).queryByRole("columnheader", {
        name: heroName(8),
        current: true,
      }),
    ).not.toBeInTheDocument();
  });

  it("keeps the mark on the same hero's column after switching direction", async () => {
    const user = userEvent.setup();
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(response());

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    expect(
      within(region).getByRole("columnheader", {
        name: heroName(14),
        current: true,
      }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("radio", {
        name: ui.uk.abilityMatrixDirectionAsBearer,
      }),
    );

    // Same DOM table — the mark must still be on hero 14's column.
    expect(
      within(region).getByRole("columnheader", {
        name: heroName(14),
        current: true,
      }),
    ).toBeInTheDocument();
  });

  it("still renders all ten hero columns when a hero is selected — the mark makes one findable, it does not narrow the grid", async () => {
    const TEN_HERO_IDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      response({
        matrix: {
          ...EMPTY_MATRIX,
          rows: [matrixRow({ sourceHeroId: 1 })],
          heroIds: TEN_HERO_IDS,
          population: 1,
        },
        roster: TEN_HERO_IDS.map((heroId, index) => ({
          heroId,
          isRadiant: index < 5,
          isViewer: heroId === 1,
        })),
      }),
    );

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    const table = within(region).getByRole("table");
    // ability + 10 hero columns + total.
    expect(within(table).getAllByRole("columnheader")).toHaveLength(12);
    expect(
      within(table).getByRole("columnheader", {
        name: heroName(1),
        current: true,
      }),
    ).toBeInTheDocument();
  });
});

describe("EffectMatrixSection — one decimal everywhere, including whole numbers (07.1-06.3 Task 3, founder ruling 2026-09-05 item 5)", () => {
  it("prints a whole-second duration in the matrix WITH a decimal point — the matrix-only formatter, never effectsSecondsValue's bare-integer branch", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(response());

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    const table = within(region).getByRole("table");
    const cells = within(table).getAllByRole("cell");
    // hero 8's ally cell (index 1) — the fixture's own 5-second total, a
    // WHOLE number, is the case effectsSecondsValue would print bare.
    expect(cells[1]).toHaveTextContent(ui.uk.abilityMatrixDurationValue(5));
    expect(cells[1]).toHaveTextContent("5.0 с");
    expect(cells[1]).not.toHaveTextContent(ui.uk.effectsSecondsValue(5));
  });

  it("prints the same one-decimal duration in English", async () => {
    localStorage.setItem("dotacoach.locale", "en");
    try {
      vi.mocked(api.fetchMatchEffects).mockResolvedValue(response());

      render();

      const region = await screen.findByRole("region", {
        name: ui.en.abilityMatrixHeading,
      });
      const table = within(region).getByRole("table");
      const cells = within(table).getAllByRole("cell");
      // 07.1-06.6 — the cell paints the figure alone and speaks the unit.
      // That the unit is not PAINTED is pinned where it belongs, on the
      // component that decides it (RelationValue.test.tsx); here the claim is
      // that English still gets one decimal and still gets its unit spoken.
      expect(cells[1]).toHaveAccessibleName(
        `${ui.en.abilityMatrixDurationValue(5)} ${ui.en.abilityMatrixDurationUnit(5)}, ${ui.en.abilityMatrixAllyHeading}`,
      );
    } finally {
      localStorage.removeItem("dotacoach.locale");
    }
  });

  it("still prints a count as a bare whole number — ×1, never ×1.0 — the count formatter is untouched", async () => {
    const user = userEvent.setup();
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(response());

    render();

    await screen.findByRole("region", { name: ui.uk.abilityMatrixHeading });
    await user.click(
      screen.getByRole("radio", { name: ui.uk.abilityMatrixModeCount }),
    );

    const table = screen.getByRole("table");
    const cells = within(table).getAllByRole("cell");
    expect(cells[1]).toHaveTextContent(ui.uk.abilityMatrixCountValue(1));
    expect(cells[1]).not.toHaveTextContent(/\.0/);
  });
});

describe("EffectMatrixSection — the empty table names the hero and the direction (07.1-06.5 Task 3 — replaces 07.1-06.4 Task 2's per-panel empty line, retired with the panels)", () => {
  it("a hero with no rows in the current direction gets an empty message naming him, and flipping the direction gives him rows", async () => {
    const user = userEvent.setup();
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      response({
        matrix: {
          ...EMPTY_MATRIX,
          // Only a row cast by hero 8 — Pudge (14, the default viewer)
          // applied nothing in this fixture.
          rows: [rowCastBy8()],
          heroIds: HERO_IDS,
          population: 1,
        },
      }),
    );

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    expect(
      within(region).getByText(
        ui.uk.abilityMatrixLensEmpty(
          heroName(14),
          ui.uk.abilityMatrixDirectionAsCaster,
        ),
      ),
    ).toBeInTheDocument();
    expect(
      within(region).queryByText("ability_from_8"),
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("radio", {
        name: ui.uk.abilityMatrixDirectionAsBearer,
      }),
    );

    // Pudge is the BEARER of ability_from_8's ally cell — the row appears,
    // and the empty message is gone.
    expect(within(region).getByText("ability_from_8")).toBeInTheDocument();
    expect(
      within(region).queryByText(
        ui.uk.abilityMatrixLensEmpty(
          heroName(14),
          ui.uk.abilityMatrixDirectionAsCaster,
        ),
      ),
    ).not.toBeInTheDocument();
  });

  it("prints a different empty message for the direction it is in — same hero, different sentence", async () => {
    const user = userEvent.setup();
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      response({
        matrix: { ...EMPTY_MATRIX, rows: [], heroIds: HERO_IDS, population: 0 },
      }),
    );

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    const forwardEmpty = ui.uk.abilityMatrixLensEmpty(
      heroName(14),
      ui.uk.abilityMatrixDirectionAsCaster,
    );
    expect(within(region).getByText(forwardEmpty)).toBeInTheDocument();

    await user.click(
      screen.getByRole("radio", {
        name: ui.uk.abilityMatrixDirectionAsBearer,
      }),
    );

    const reverseEmpty = ui.uk.abilityMatrixLensEmpty(
      heroName(14),
      ui.uk.abilityMatrixDirectionAsBearer,
    );
    expect(within(region).getByText(reverseEmpty)).toBeInTheDocument();
    expect(reverseEmpty).not.toBe(forwardEmpty);
  });

  it("prints the empty message in English too, and it is NOT the sentence 07.1-06.4 deleted", async () => {
    localStorage.setItem("dotacoach.locale", "en");
    try {
      vi.mocked(api.fetchMatchEffects).mockResolvedValue(
        response({
          matrix: {
            ...EMPTY_MATRIX,
            rows: [rowCastBy8()],
            heroIds: HERO_IDS,
            population: 1,
          },
        }),
      );

      render();

      const region = await screen.findByRole("region", {
        name: ui.en.abilityMatrixHeading,
      });
      const emptyMessage = ui.en.abilityMatrixLensEmpty(
        heroName(14),
        ui.en.abilityMatrixDirectionAsCaster,
      );
      expect(within(region).getByText(emptyMessage)).toBeInTheDocument();
      // The deleted sentence stays deleted (07.1-06.4's own acceptance
      // criterion) — this is a NEW string, never that literal.
      expect(emptyMessage).not.toBe(
        "Nothing here for the selected hero in this direction.",
      );
    } finally {
      localStorage.removeItem("dotacoach.locale");
    }
  });
});
