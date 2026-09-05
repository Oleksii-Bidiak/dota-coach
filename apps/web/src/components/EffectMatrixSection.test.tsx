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
    // Empty by default (07.1-06.2 Task 2) — a test whose subject IS the
    // roster passes its own.
    roster: [],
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

    const allyBlock = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixAllyHeading,
    });
    const abilityName = displayNameForKey("drow_ranger_trueshot")!;
    const disclosure = within(allyBlock).getByRole("button", {
      name: ui.uk.abilityMatrixExpandLabel(abilityName),
    });
    expect(disclosure).toHaveAttribute("aria-expanded", "false");
  });

  it("activating a row's disclosure reveals the breakdown INSIDE that same panel region, and the control reports itself expanded", async () => {
    const user = userEvent.setup();
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(response());

    render();

    const allyBlock = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixAllyHeading,
    });
    const abilityName = displayNameForKey("drow_ranger_trueshot")!;
    const disclosure = within(allyBlock).getByRole("button", {
      name: ui.uk.abilityMatrixExpandLabel(abilityName),
    });

    await user.click(disclosure);

    expect(disclosure).toHaveAttribute("aria-expanded", "true");
    const breakdown = within(allyBlock).getByRole("list", {
      name: ui.uk.abilityMatrixBreakdownLabel(ui.uk.abilityMatrixAllyHeading),
    });
    // hero 8's ally cell (count 1, totalSeconds 5) is the fixture's only entry.
    expect(within(breakdown).getByText(heroName(8))).toBeInTheDocument();

    await user.click(disclosure);
    expect(disclosure).toHaveAttribute("aria-expanded", "false");
    expect(
      within(allyBlock).queryByRole("list", {
        name: ui.uk.abilityMatrixBreakdownLabel(ui.uk.abilityMatrixAllyHeading),
      }),
    ).not.toBeInTheDocument();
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

    const allyBlock = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixAllyHeading,
    });
    const table = within(allyBlock).getByRole("table");
    // ability + 10 hero columns + total = 12 cells on the one collapsed row.
    expect(within(table).getAllByRole("cell")).toHaveLength(12);
  });
});

describe("EffectMatrixSection — three panels side by side, and every fraction rounded (07.1-06.1 Task 5, founder ruling 2026-09-05 items 4/5)", () => {
  it("renders all three panel regions as siblings of one another, each addressable by its own accessible name", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(response());

    render();

    const matrixSection = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    const selfPanel = within(matrixSection).getByRole("region", {
      name: ui.uk.abilityMatrixSelfHeading,
    });
    const allyPanel = within(matrixSection).getByRole("region", {
      name: ui.uk.abilityMatrixAllyHeading,
    });
    const enemyPanel = within(matrixSection).getByRole("region", {
      name: ui.uk.abilityMatrixEnemyHeading,
    });

    // "Siblings" is a structural fact about the layout the founder asked
    // for («щоб їх можна було співставляти без переходу») — checked via
    // element identity, never via a class name or test id.
    expect(selfPanel.parentElement).not.toBeNull();
    expect(selfPanel.parentElement).toBe(allyPanel.parentElement);
    expect(allyPanel.parentElement).toBe(enemyPanel.parentElement);
  });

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

    const allyBlock = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixAllyHeading,
    });
    const abilityName = displayNameForKey("drow_ranger_trueshot")!;
    const disclosure = within(allyBlock).getByRole("button", {
      name: ui.uk.abilityMatrixExpandLabel(abilityName),
    });
    await user.click(disclosure);

    expect(within(allyBlock).getByText("66.7%")).toBeInTheDocument();
    expect(within(allyBlock).getByText("33.3%")).toBeInTheDocument();

    // Same fixture, read directly off the core finder: the share is the
    // EXACT unrounded fraction, never 66.7/100 or 0.667 — the rounding
    // above is provably display-only.
    const entries = abilityRowBreakdown(
      rowWithUnevenAllySplit(),
      "ally",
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

      const allyBlock = await screen.findByRole("region", {
        name: ui.en.abilityMatrixAllyHeading,
      });
      const abilityName = displayNameForKey("drow_ranger_trueshot")!;
      const disclosure = within(allyBlock).getByRole("button", {
        name: ui.en.abilityMatrixExpandLabel(abilityName),
      });
      await user.click(disclosure);

      expect(within(allyBlock).getByText("66.7%")).toBeInTheDocument();
      expect(within(allyBlock).getByText("33.3%")).toBeInTheDocument();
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
