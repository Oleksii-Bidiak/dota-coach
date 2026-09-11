import {
  abilityRowBreakdown,
  displayNameForKey,
  heroName,
} from "@dotacoach/core";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { useQuery } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { LocaleProvider, ui } from "../i18n";
import { MatchDetailControls } from "../match/MatchDetailControls";
import {
  defaultLensHeroId,
  MatchLensProvider,
} from "../match/MatchLensContext";
import { MatchWindowProvider } from "../match/MatchWindowContext";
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
      ally: { "8": { count: 1, magnitude: 5 } },
      enemy: {},
    },
    totals: {
      self: { count: 0, magnitude: undefined },
      ally: { count: 1, magnitude: 5 },
      enemy: { count: 0, magnitude: undefined },
    },
    ...over,
  };
}

/**
 * Pudge (14) is `matrixRow()`'s default caster AND the default viewer here
 * (07.1-06.2 Task 3) — so every pre-existing fixture below keeps matching
 * the «he applied it» panels without each call site building its own roster.
 * A test whose subject IS the roster/selector passes its own via `over`.
 *
 * **The sides agree with the relation blocks, and since 07.1-06.7 they have
 * to** (Pudge and Juggernaut on Radiant, Lich on Dire — exactly what every
 * `ally`/`enemy` cell below already says). In a real response the two agree
 * because they describe the same match, not because one derives the other:
 * `isRadiant` rides on the vendor's `match.players` and a cell's block comes
 * from `casterRelation` over the replay's own team tags (see
 * `EffectMatrixSection.tsx`'s own comment on the split). A fixture free to
 * contradict itself was therefore only ever testing the contradiction — and
 * the three panels are the first consumer to read the flags at all, which is
 * what turned a harmless inconsistency into an empty grid.
 */
const DEFAULT_ROSTER: api.EffectsRosterEntry[] = [
  { heroId: 8, isRadiant: true, isViewer: false },
  { heroId: 31, isRadiant: false, isViewer: false },
  { heroId: 14, isRadiant: true, isViewer: true },
];

/** Row A: Pudge (14, the default viewer) applies it to ally 8. */
function rowCastBy14(): api.AbilityMatrixRow {
  return {
    abilityKey: "ability_from_14",
    sourceHeroId: 14,
    cells: {
      self: {},
      ally: { "8": { count: 1, magnitude: 5 } },
      enemy: {},
    },
    totals: {
      self: { count: 0, magnitude: undefined },
      ally: { count: 1, magnitude: 5 },
      enemy: { count: 0, magnitude: undefined },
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
      ally: { "14": { count: 1, magnitude: 3 } },
      enemy: {},
    },
    totals: {
      self: { count: 0, magnitude: undefined },
      ally: { count: 1, magnitude: 3 },
      enemy: { count: 0, magnitude: undefined },
    },
  };
}

/**
 * The real shape of a match: ten heroes, five a side, and a roster that says
 * so. Hero 1 is the viewer, so the two as-caster panels split 1–5 (his side)
 * against 6–10.
 */
const TEN_HERO_IDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const TEN_HERO_ROSTER: api.EffectsRosterEntry[] = TEN_HERO_IDS.map(
  (heroId) => ({
    heroId,
    isRadiant: heroId <= 5,
    isViewer: heroId === 1,
  }),
);

/** Cast by hero 1: one ally target (2) and one enemy target (6), so the row lands in BOTH as-caster panels. */
function rowAcrossTenHeroes(): api.AbilityMatrixRow {
  return {
    abilityKey: "ability_across_ten",
    sourceHeroId: 1,
    cells: {
      self: {},
      ally: { "2": { count: 1, magnitude: 5 } },
      enemy: { "6": { count: 1, magnitude: 9 } },
    },
    totals: {
      self: { count: 0, magnitude: undefined },
      ally: { count: 1, magnitude: 5 },
      enemy: { count: 1, magnitude: 9 },
    },
  };
}

/** An ALLY's cast landing on Pudge (14, the default viewer) — Juggernaut (8) is on his side, so the cell is in the ally block. */
function allyCastOn14(): api.AbilityMatrixRow {
  return {
    abilityKey: "ability_from_ally",
    sourceHeroId: 8,
    cells: {
      self: {},
      ally: { "14": { count: 1, magnitude: 5 } },
      enemy: {},
    },
    totals: {
      self: { count: 0, magnitude: undefined },
      ally: { count: 1, magnitude: 5 },
      enemy: { count: 0, magnitude: undefined },
    },
  };
}

/** An ENEMY's cast landing on the same hero — Lich (31) is on the other side. */
function enemyCastOn14(): api.AbilityMatrixRow {
  return {
    abilityKey: "ability_from_enemy",
    sourceHeroId: 31,
    cells: {
      self: {},
      ally: {},
      enemy: { "14": { count: 1, magnitude: 9 } },
    },
    totals: {
      self: { count: 0, magnitude: undefined },
      ally: { count: 0, magnitude: undefined },
      enemy: { count: 1, magnitude: 9 },
    },
  };
}

/** A row split across TWO relation blocks — one row that lands in two panels at once. Cast by Pudge (14, the default viewer): ally cell for hero 8, enemy cell for hero 31. */
function rowSplitAcrossBlocks(): api.AbilityMatrixRow {
  return matrixRow({
    cells: {
      self: {},
      ally: { "8": { count: 1, magnitude: 5 } },
      enemy: { "31": { count: 1, magnitude: 9 } },
    },
    totals: {
      self: { count: 0, magnitude: undefined },
      ally: { count: 1, magnitude: 5 },
      enemy: { count: 1, magnitude: 9 },
    },
  });
}

/** Cast by Lich (31, Dire) onto Pudge (14, the viewer) — the enemy ink of the as-bearer panel. */
function enemyCastRow(): api.AbilityMatrixRow {
  return {
    abilityKey: "ability_from_31",
    sourceHeroId: 31,
    cells: {
      self: {},
      ally: {},
      enemy: { "14": { count: 1, magnitude: 4 } },
    },
    totals: {
      self: { count: 0, magnitude: undefined },
      ally: { count: 0, magnitude: undefined },
      enemy: { count: 1, magnitude: 4 },
    },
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
    roster: DEFAULT_ROSTER,
    ...over,
  };
}

/**
 * The section AND the controls that drive it, wired exactly as `MatchPage`
 * wires them (founder ruling 2026-09-11).
 *
 * The lens and the unit left this section for `MatchLensContext` so they
 * could be painted in the shell's pinned band beside the detail tabs — see
 * that file for why that is structural rather than cosmetic. A harness that
 * mounted the section alone would therefore be testing a screen with no
 * controls: every «switch the hero» and «flip the unit» assertion below
 * needs the real pair.
 *
 * The roster arrives through the SAME query the section uses, so this
 * harness reproduces the thing that can actually go wrong — a default hero
 * that lands after first paint — instead of being handed a resolved value
 * the real page never has on mount. `defaultLensHeroId` is imported rather
 * than restated: a second copy of that rule is how a test comes to pass
 * against a default the screen does not use.
 */
function DetailHarness() {
  const { data } = useQuery({
    queryKey: ["effects", STEAM_ID, MATCH_ID] as const,
    queryFn: () => api.fetchMatchEffects(STEAM_ID, MATCH_ID),
    staleTime: Infinity,
  });
  const roster = data?.roster ?? [];
  return (
    <MatchLensProvider defaultHeroId={defaultLensHeroId(roster)}>
      <MatchDetailControls roster={roster} view="effects" />
      <EffectMatrixSection steamAccountId={STEAM_ID} matchId={MATCH_ID} />
    </MatchLensProvider>
  );
}

function render() {
  return renderWithProviders(
    <LocaleProvider>
      <MatchWindowProvider matchBounds={{ fromSeconds: 0, toSeconds: 0 }}>
        <DetailHarness />
      </MatchWindowProvider>
    </LocaleProvider>,
  );
}

/** The same harness with real window bounds — what a match whose stream has answered looks like. */
function renderWindowed() {
  return renderWithProviders(
    <LocaleProvider>
      <MatchWindowProvider matchBounds={{ fromSeconds: 0, toSeconds: 100 }}>
        <DetailHarness />
      </MatchWindowProvider>
    </LocaleProvider>,
  );
}

describe("EffectMatrixSection (Phase 7.1, 07.1-01)", () => {
  it("renders THREE panels, both directions at once — a count, never a presence check (07.1-06.7)", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(response());

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    // 06.5 merged the three into one and this test counted 1. 06.7 split them
    // back — not because the merge lost data (it did not) but because side by
    // side they do not fit and merged they sort self-buffs on top. Three
    // panels stacked is the founder's ruling of 2026-09-10, and both
    // directions are now on screen at once, which is why no direction toggle
    // remains to flip.
    //
    // THREE tables, and every one of them is named below rather than counted
    // blindly. It was four until 2026-09-11: the split table «куди пішли
    // секунди» came off the screen on the founder's own ruling («вся
    // таблиця йде з екрана… я просто не бачу цінності поки»), and a bare
    // count would not have said which one left.
    expect(within(region).getAllByRole("table")).toHaveLength(3);
    for (const name of [
      ui.uk.abilityMatrixPanelEnemies,
      ui.uk.abilityMatrixPanelFriendly,
      ui.uk.abilityMatrixPanelReceived,
    ]) {
      expect(within(region).getByRole("table", { name })).toBeInTheDocument();
    }
  });

  it("has no direction toggle left — the panels answer both directions together", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(response());

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    // A COUNT, because the strings the old assertion looked for are gone
    // from `i18n.tsx` altogether — a `queryByRole` with an undefined name
    // matches the first radio it meets and passes for the wrong reason.
    // Five radios: three heroes on the rail, two on the mode toggle. The two
    // direction radios are not among them, and neither are the two the rank
    // reading briefly added before the founder took that block off the
    // screen on 2026-09-10.
    //
    // Scoped to the SCREEN rather than to the section: since 2026-09-11 the
    // controls live in the shell's pinned band, beside the detail tabs, and
    // the section below them holds no control of its own.
    expect(screen.getAllByRole("radio")).toHaveLength(5);
    expect(region).toBeInTheDocument();
    expect(
      screen.getByRole("radio", {
        name: ui.uk.abilityMatrixModeDuration,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("radio", { name: ui.uk.abilityMatrixModeCount }),
    ).toBeInTheDocument();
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
    // The hero column is addressed by its accessible NAME rather than by
    // visible text: its header is a portrait, and since 2026-09-11 the only
    // place a hero name is painted on this screen is the team header above
    // it — outside this region.
    expect(
      within(region).getAllByRole("columnheader", { name: heroName(8) }).length,
    ).toBeGreaterThan(0);
  });

  it("gives a row that spans TWO relation blocks its OWN total in each panel — never the whole-row sum the merged table printed", async () => {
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
    // 07.1-06.5 printed ONE total for this row — 5 + 9 = 14 — because one
    // merged table had one total column to print it in. That number is the
    // one the founder called structurally wrong on 2026-09-07: it sorted
    // self-buffs above Infernal Blade and answered no question a reader was
    // asking. Each panel now totals its OWN blocks, so the same row reads 9
    // where it is about enemies and 5 where it is about allies, and 14
    // appears nowhere.
    const enemyCells = within(
      within(region).getByRole("table", {
        name: ui.uk.abilityMatrixPanelEnemies,
      }),
    ).getAllByRole("cell");
    expect(enemyCells[enemyCells.length - 1]).toHaveTextContent(
      ui.uk.abilityMatrixDurationValue(9),
    );
    const friendlyCells = within(
      within(region).getByRole("table", {
        name: ui.uk.abilityMatrixPanelFriendly,
      }),
    ).getAllByRole("cell");
    expect(friendlyCells[friendlyCells.length - 1]).toHaveTextContent(
      ui.uk.abilityMatrixDurationValue(5),
    );
    // And 14 — the whole-row sum — is nowhere: it was the number the merged
    // table printed under whichever heading the row landed in. The split
    // table that briefly carried it as a true whole came off the screen on
    // 2026-09-11.
    expect(
      within(region).queryByText(ui.uk.abilityMatrixDurationValue(14)),
    ).not.toBeInTheDocument();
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
  /** Pudge's self cell (he is `matrixRow()`'s caster): an `add` with no paired `remove` — a count with no closed span. */
  function rowWithUnpairedSelfCell(): api.AbilityMatrixRow {
    return matrixRow({
      cells: {
        self: { "14": { count: 2, magnitude: undefined } },
        ally: { "8": { count: 1, magnitude: 5 } },
        enemy: {},
      },
      totals: {
        self: { count: 2, magnitude: undefined },
        ally: { count: 1, magnitude: 5 },
        enemy: { count: 0, magnitude: undefined },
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
    const table = screen.getByRole("table", {
      name: ui.uk.abilityMatrixPanelFriendly,
    });
    // Since 07.1-06.7 a panel carries only its OWN side's columns: the
    // friendly panel is ability, hero(8), hero(14), total. Hero 8's ally
    // cell (index 1) is matrixRow()'s default: count 1, magnitude 5.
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
    const table = screen.getByRole("table", {
      name: ui.uk.abilityMatrixPanelFriendly,
    });
    // Pudge's own column (index 2): he never applied this to himself. 386 of
    // this grid's 890 cells carry a value, so the other 504 dashes were the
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
    const table = screen.getByRole("table", {
      name: ui.uk.abilityMatrixPanelFriendly,
    });
    // Pudge's own self cell (index 2): count 2, no closed span.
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

  // The direction toggle used to be the second half of this pair. 07.1-06.7
  // deleted it — both directions are on screen at once — so the surviving
  // lens control is the hero rail, and it is held to the same rule: a lens
  // is a different view of rows already in hand, never a different request.
  it("does not refetch when the SELECTED HERO changes — the lens is presentation only, the same rule as the mode toggle", async () => {
    const user = userEvent.setup();
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(response());

    render();

    await screen.findByRole("region", { name: ui.uk.abilityMatrixHeading });
    const callsBeforeToggle = vi.mocked(api.fetchMatchEffects).mock.calls
      .length;

    await user.click(screen.getByRole("radio", { name: heroName(8) }));
    await user.click(screen.getByRole("radio", { name: heroName(14) }));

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
    // A TABLE since 07.1-06.7: on the wide layout the breakdown is target /
    // seconds / casts / share, which is the «гарне табличне рішення» the
    // founder asked for on 2026-09-10. The phone keeps the bars, and
    // `AbilityMatrixCards.test.tsx` still queries a list there.
    const breakdown = within(region).getByRole("table", {
      name: breakdownLabel,
    });
    // hero 8's ally cell (count 1, magnitude 5) is the fixture's only entry.
    expect(within(breakdown).getByText(heroName(8))).toBeInTheDocument();

    await user.click(disclosure);
    expect(disclosure).toHaveAttribute("aria-expanded", "false");
    expect(
      within(region).queryByRole("table", { name: breakdownLabel }),
    ).not.toBeInTheDocument();
  });

  it("scopes an expanded row's breakdown to its OWN panel's relations — the same row opens onto different targets in each", async () => {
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
    const expandLabel = ui.uk.abilityMatrixExpandLabel(
      abilityName,
      heroName(14),
    );
    const breakdownLabel = ui.uk.abilityMatrixBreakdownLabel(
      abilityName,
      heroName(14),
    );

    // This one row has an ally target (hero 8) and an enemy target (hero
    // 31), so it appears in BOTH as-caster panels — the same fact read two
    // ways, never the same fact printed twice: each disclosure opens onto
    // its own panel's targets only.
    const panels = [
      { heading: ui.uk.abilityMatrixPanelEnemies, shown: 31, hidden: 8 },
      { heading: ui.uk.abilityMatrixPanelFriendly, shown: 8, hidden: 31 },
    ];
    for (const panel of panels) {
      const table = within(region).getByRole("table", { name: panel.heading });
      await user.click(
        within(table).getByRole("button", { name: expandLabel }),
      );
      const breakdown = within(table).getByRole("table", {
        name: breakdownLabel,
      });
      expect(
        within(breakdown).getByText(heroName(panel.shown)),
      ).toBeInTheDocument();
      expect(
        within(breakdown).queryByText(heroName(panel.hidden)),
      ).not.toBeInTheDocument();
    }
  });

  it("splits the ten hero columns five and five across the two as-caster panels — every hero still has a column, none has two", async () => {
    // The matrix stays on ALL TEN heroes (founder correction,
    // .planning/STATE.md 2026-09-05). 07.1-06.5 put all ten in one table;
    // 07.1-06.7 gives each panel its own side, which is where the 931px →
    // 866px and 798px → 733px measurements come from. This asserts the
    // column COUNT on both panels rather than trusting the plan's prose.
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      response({
        roster: TEN_HERO_ROSTER,
        matrix: {
          ...EMPTY_MATRIX,
          rows: [rowAcrossTenHeroes()],
          heroIds: TEN_HERO_IDS,
          population: 1,
        },
      }),
    );

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    // ability + 5 hero columns + total = 7 cells on each panel's one row.
    for (const heading of [
      ui.uk.abilityMatrixPanelEnemies,
      ui.uk.abilityMatrixPanelFriendly,
    ]) {
      const table = within(region).getByRole("table", { name: heading });
      expect(within(table).getAllByRole("cell")).toHaveLength(7);
    }
    // And between them the ten are all still there — the split narrows a
    // panel, never the matrix.
    for (const heroId of TEN_HERO_IDS) {
      expect(
        within(region).getAllByRole("columnheader", {
          name: heroName(heroId),
        }),
      ).toHaveLength(1);
    }
  });
});

describe("EffectMatrixSection — three panels replace the merged table (07.1-06.7, founder ruling 2026-09-10)", () => {
  /**
   * 07.1-06.5 merged three panels into one table and this block asserted the
   * merge. 07.1-06.7 splits them back, and the reversal is about READING,
   * not about data: the merge was lossless (`casterRelation` is a function
   * of two hero ids and two team flags, so a pair lands in exactly one
   * block by construction) and what it cost was measured afterwards — the
   * as-caster grid is 22.3–34.7% full, and the merged sort puts Drum of
   * Endurance's 2 719s and Devour's 1 980s above Infernal Blade's 90.3s in a
   * table meant to be about what a player did to enemies.
   *
   * The guarantee that survives every rearrangement is the one below: two
   * cells in different relation blocks are distinguishable by their own
   * words, not only by their colour. It used to be checked inside one row of
   * one table; it is now checked across two panels, and again inside the one
   * panel that still mixes both.
   */
  it("an enemy-block cell and an ally-block cell of the SAME row are each found by their relation's own words, now one per panel", async () => {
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

    // 07.1-06.6 — the figure is bare in ink; the unit rejoins the ACCESSIBLE
    // name, so a screen reader never hears a number with no unit.
    const allyCellName = `${ui.uk.abilityMatrixDurationValue(5)} ${ui.uk.abilityMatrixDurationUnit(5)}, ${ui.uk.abilityMatrixAllyHeading}`;
    const enemyCellName = `${ui.uk.abilityMatrixDurationValue(9)} ${ui.uk.abilityMatrixDurationUnit(9)}, ${ui.uk.abilityMatrixEnemyHeading}`;
    const enemyPanel = within(region).getByRole("table", {
      name: ui.uk.abilityMatrixPanelEnemies,
    });
    const friendlyPanel = within(region).getByRole("table", {
      name: ui.uk.abilityMatrixPanelFriendly,
    });
    expect(
      within(friendlyPanel).getByRole("cell", { name: allyCellName }),
    ).toBeInTheDocument();
    expect(
      within(enemyPanel).getByRole("cell", { name: enemyCellName }),
    ).toBeInTheDocument();
    expect(allyCellName).not.toBe(enemyCellName);
    // Each panel carries ITS OWN blocks and nothing else — the ally cell is
    // absent from the enemy panel, which is the whole reason the split
    // happened.
    expect(
      within(enemyPanel).queryByRole("cell", { name: allyCellName }),
    ).not.toBeInTheDocument();
    expect(
      within(friendlyPanel).queryByRole("cell", { name: enemyCellName }),
    ).not.toBeInTheDocument();
  });

  it("keeps the distinction INSIDE the as-bearer panel, where an ally's cast and an enemy's cast land in one list", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      response({
        matrix: {
          ...EMPTY_MATRIX,
          rows: [allyCastOn14(), enemyCastOn14()],
          heroIds: HERO_IDS,
          population: 2,
        },
      }),
    );

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    // «На нього наклали» is the one panel a reader meets both relations in,
    // because there the caster varies — so it is the one panel whose figures
    // still carry the relation's ink and the relation's words.
    const received = within(region).getByRole("table", {
      name: ui.uk.abilityMatrixPanelReceived,
    });
    expect(
      within(received).getByRole("cell", {
        name: `${ui.uk.abilityMatrixDurationValue(5)} ${ui.uk.abilityMatrixDurationUnit(5)}, ${ui.uk.abilityMatrixBearerAllyHeading}`,
      }),
    ).toBeInTheDocument();
    expect(
      within(received).getByRole("cell", {
        name: `${ui.uk.abilityMatrixDurationValue(9)} ${ui.uk.abilityMatrixDurationUnit(9)}, ${ui.uk.abilityMatrixBearerEnemyHeading}`,
      }),
    ).toBeInTheDocument();
  });

  it("draws colour keys ONLY on the panel that mixes both inks, in that panel's own words", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      response({
        matrix: {
          ...EMPTY_MATRIX,
          rows: [matrixRow(), enemyCastRow()],
          heroIds: HERO_IDS,
          population: 2,
        },
      }),
    );

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    // The as-bearer panel's own trio: an ally cast and an enemy cast sit in
    // one list, so the two keys explain something. `self` is not in that
    // panel's scope, so its key is the ALLY heading alone rather than the
    // «self / ally» pair the merged table printed.
    //
    // The fixture below has to CARRY both inks for that sentence to be true.
    // It did not until 07.1-08: the default response is ally-only, so this
    // test was asserting an enemy key over a panel with no enemy cell in it,
    // and it passed because the legend used to name a relation whether or
    // not anything was under it. `relationsPresent` in `MatrixPanels.tsx`
    // ended that, and this fixture now builds the case the comment claims.
    expect(
      within(region).getByText(ui.uk.abilityMatrixBearerAllyHeading),
    ).toBeInTheDocument();
    expect(
      within(region).getByText(ui.uk.abilityMatrixBearerEnemyHeading),
    ).toBeInTheDocument();
    // The two as-caster panels are one ink each and say so in their own
    // headings; a swatch under «Наклав на ворогів» reading «На ворогів»
    // would be a second vocabulary for a fact already on the line above. The
    // as-caster trio therefore appears NOWHERE as painted text — it lived on
    // in the split table's row scopes until that table came off the screen
    // on 2026-09-11, and now the only place those three strings reach a
    // reader is inside a cell's accessible name.
    for (const heading of [
      ui.uk.abilityMatrixSelfHeading,
      ui.uk.abilityMatrixAllyHeading,
      ui.uk.abilityMatrixEnemyHeading,
    ]) {
      expect(within(region).queryByText(heading)).not.toBeInTheDocument();
    }
    // And the merged table's own «self / ally» pair is gone entirely — that
    // key only ever made sense when one table held every relation.
    expect(
      within(region).queryByText(
        ui.uk.abilityMatrixFriendlyKey(
          ui.uk.abilityMatrixSelfHeading,
          ui.uk.abilityMatrixAllyHeading,
        ),
      ),
    ).not.toBeInTheDocument();
  });

  it("names each table after its own panel — three tables, three different accessible names (07.1-06.2 Task 4 defect one)", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(response());

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    const names = [
      ui.uk.abilityMatrixPanelEnemies,
      ui.uk.abilityMatrixPanelFriendly,
      ui.uk.abilityMatrixPanelReceived,
    ];
    for (const name of names) {
      expect(within(region).getByRole("table", { name })).toBeInTheDocument();
    }
    expect(new Set(names).size).toBe(3);
  });
});

describe("EffectMatrixSection — every fraction rounded in the breakdown (07.1-06.1 Task 5, founder ruling 2026-09-05 items 4/5)", () => {
  /**
   * Hero 8 and hero 31 share the ally block 1:2 on BOTH readings — a share
   * that does NOT round to a whole percentage (33.3% / 66.7%), so the
   * rounding is provably one decimal place rather than a coincidence.
   * Both `count` and `magnitude` carry the same ratio so the fixture
   * renders identically regardless of the section's default mode
   * ("magnitude" — `EffectMatrixSectionBody`'s own initial state).
   */
  function rowWithUnevenAllySplit(): api.AbilityMatrixRow {
    return matrixRow({
      cells: {
        self: {},
        ally: {
          "8": { count: 1, magnitude: 1 },
          "31": { count: 2, magnitude: 2 },
        },
        enemy: {},
      },
      totals: {
        self: { count: 0, magnitude: undefined },
        ally: { count: 3, magnitude: 3 },
        enemy: { count: 0, magnitude: undefined },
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

  it("shows BOTH directions at once, each in its own panel — what the deleted toggle used to alternate between", async () => {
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

    // Until 07.1-06.7 this pair of rows proved the toggle CHANGED the
    // answer: one was visible, the other was not, and clicking swapped
    // them. The founder's ruling of 2026-09-07 was that both readings
    // belong on screen together, so the same pair now proves the opposite —
    // each row is visible, in the panel that answers its own question, with
    // no control to press.
    const friendly = within(region).getByRole("table", {
      name: ui.uk.abilityMatrixPanelFriendly,
    });
    const received = within(region).getByRole("table", {
      name: ui.uk.abilityMatrixPanelReceived,
    });
    // Pudge applied this one.
    expect(within(friendly).getByText("ability_from_14")).toBeInTheDocument();
    expect(
      within(friendly).queryByText("ability_from_8"),
    ).not.toBeInTheDocument();
    // Juggernaut applied this one TO Pudge.
    expect(within(received).getByText("ability_from_8")).toBeInTheDocument();
    expect(
      within(received).queryByText("ability_from_14"),
    ).not.toBeInTheDocument();
  });

  it("names the caster on the row where the caster VARIES, and stops repeating the lens hero where it does not (C-2)", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      response({
        matrix: {
          ...EMPTY_MATRIX,
          // One row Pudge applied, one row an ally applied to Pudge.
          rows: [matrixRow(), allyCastOn14()],
          heroIds: HERO_IDS,
          population: 2,
        },
      }),
    );

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });

    // The COMPOSED caster label ("Джерело: Juggernaut"), never the bare hero
    // name — a bare name alone is ambiguous (it is also a column header AND
    // the rail's own radio label), so this asserts the one string that can
    // only come from the ability row's own source. Since 07.1-06.6 it is the
    // ACCESSIBLE NAME of the caster's portrait rather than a second line of
    // text (founder 2026-09-06: «Джерело прибирай», and in the same breath
    // «все одно треба буде якось показувати, хто є джерелом, це база»).
    expect(
      within(region).getByRole("img", {
        name: ui.uk.abilityMatrixCasterLabel(heroName(8)),
      }),
    ).toBeInTheDocument();

    // And the other half of the same criterion, from the founder's 09-10
    // reading: in the as-caster panels the caster is the hero already
    // selected on the rail above, so his portrait on every row was the same
    // fact three times («в лінзі і так він обраний і ні до чого дублювати
    // його іконку»). It is gone — 65 px per panel, measured.
    expect(
      within(region).queryByRole("img", {
        name: ui.uk.abilityMatrixCasterLabel(heroName(14)),
      }),
    ).not.toBeInTheDocument();
  });

  it("renders two rows sharing an ability key from different casters — both render, each with its own disclosure accessible name", async () => {
    // All three on one side, so both casts on hero 8 land in the ally block
    // and the «на нього наклали» panel holds them both at once.
    const rosterViewer8: api.EffectsRosterEntry[] = [
      { heroId: 8, isRadiant: true, isViewer: true },
      { heroId: 31, isRadiant: true, isViewer: false },
      { heroId: 14, isRadiant: true, isViewer: false },
    ];
    const sharedAbilityRows: api.AbilityMatrixRow[] = [
      {
        abilityKey: "shared_ability",
        sourceHeroId: 14,
        cells: {
          self: {},
          ally: { "8": { count: 1, magnitude: 5 } },
          enemy: {},
        },
        totals: {
          self: { count: 0, magnitude: undefined },
          ally: { count: 1, magnitude: 5 },
          enemy: { count: 0, magnitude: undefined },
        },
      },
      {
        abilityKey: "shared_ability",
        sourceHeroId: 31,
        cells: {
          self: {},
          ally: { "8": { count: 2, magnitude: 6 } },
          enemy: {},
        },
        totals: {
          self: { count: 0, magnitude: undefined },
          ally: { count: 2, magnitude: 6 },
          enemy: { count: 0, magnitude: undefined },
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
    // Hero 8 is selected by default (the roster's own viewer). Neither row
    // is his to have cast, so the two as-caster panels are empty and both
    // rows sit in «на нього наклали» — which is the panel this case is
    // about, because there the caster is the only thing telling the two
    // apart.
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
        ally: { "8": { count: 3, magnitude: undefined } },
        enemy: {},
      },
      totals: {
        self: { count: 0, magnitude: undefined },
        ally: { count: 3, magnitude: undefined },
        enemy: { count: 0, magnitude: undefined },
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

    // EffectMatrixSectionBody's own default mode is "magnitude" — no toggle needed.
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

  it("moves the mark when the SELECTED HERO changes — the lens control that outlived the direction toggle", async () => {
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

    await user.click(screen.getByRole("radio", { name: heroName(8) }));

    expect(
      within(region).getByRole("columnheader", {
        name: heroName(8),
        current: true,
      }),
    ).toBeInTheDocument();
    // Exactly one column carries it, or it marks nothing.
    expect(
      within(region).queryByRole("columnheader", {
        name: heroName(14),
        current: true,
      }),
    ).not.toBeInTheDocument();
  });

  it("marks the selected hero inside his OWN side's panel, and the other panel carries the other five", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      response({
        roster: TEN_HERO_ROSTER,
        matrix: {
          ...EMPTY_MATRIX,
          rows: [rowAcrossTenHeroes()],
          heroIds: TEN_HERO_IDS,
          population: 1,
        },
      }),
    );

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    const friendly = within(region).getByRole("table", {
      name: ui.uk.abilityMatrixPanelFriendly,
    });
    // ability + 5 hero columns + total.
    expect(within(friendly).getAllByRole("columnheader")).toHaveLength(7);
    expect(
      within(friendly).getByRole("columnheader", {
        name: heroName(1),
        current: true,
      }),
    ).toBeInTheDocument();
    // He cannot be on the enemy side of himself, so that panel marks nobody.
    const enemies = within(region).getByRole("table", {
      name: ui.uk.abilityMatrixPanelEnemies,
    });
    expect(within(enemies).getAllByRole("columnheader")).toHaveLength(7);
    expect(
      within(enemies).queryByRole("columnheader", { current: true }),
    ).not.toBeInTheDocument();
  });
});

describe("EffectMatrixSection — one decimal everywhere, including whole numbers (07.1-06.3 Task 3, founder ruling 2026-09-05 item 5)", () => {
  it("prints a whole-second duration in the matrix WITH a decimal point — the matrix-only formatter, never effectsSecondsValue's bare-integer branch", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(response());

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    const table = within(region).getByRole("table", {
      name: ui.uk.abilityMatrixPanelFriendly,
    });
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
      const table = within(region).getByRole("table", {
        name: ui.en.abilityMatrixPanelFriendly,
      });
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

    const table = screen.getByRole("table", {
      name: ui.uk.abilityMatrixPanelFriendly,
    });
    const cells = within(table).getAllByRole("cell");
    expect(cells[1]).toHaveTextContent(ui.uk.abilityMatrixCountValue(1));
    expect(cells[1]).not.toHaveTextContent(/\.0/);
  });
});

describe("EffectMatrixSection — an empty panel names the hero AND itself (07.1-06.7 — the sentence names the panel, since two of the three share a direction)", () => {
  it("names the hero and the empty panel, while the panel that DOES have his rows shows them", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      response({
        matrix: {
          ...EMPTY_MATRIX,
          // Only a row cast by hero 8 — Pudge (14, the default viewer)
          // applied nothing in this fixture, so both as-caster panels are
          // empty and «на нього наклали» is not.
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
          ui.uk.abilityMatrixPanelEnemies,
        ),
      ),
    ).toBeInTheDocument();
    expect(
      within(region).getByText(
        ui.uk.abilityMatrixLensEmpty(
          heroName(14),
          ui.uk.abilityMatrixPanelFriendly,
        ),
      ),
    ).toBeInTheDocument();
    // Pudge is the BEARER of ability_from_8's ally cell, so the third panel
    // has the row rather than the sentence.
    const received = within(region).getByRole("table", {
      name: ui.uk.abilityMatrixPanelReceived,
    });
    expect(within(received).getByText("ability_from_8")).toBeInTheDocument();
    expect(
      within(region).queryByText(
        ui.uk.abilityMatrixLensEmpty(
          heroName(14),
          ui.uk.abilityMatrixPanelReceived,
        ),
      ),
    ).not.toBeInTheDocument();
  });

  it("prints a DIFFERENT sentence per empty panel — same hero, three panels, three sentences", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      response({
        matrix: { ...EMPTY_MATRIX, rows: [], heroIds: HERO_IDS, population: 0 },
      }),
    );

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    // Until 07.1-06.7 the second half of this sentence was the DIRECTION,
    // and one screen could only ever show one of the two. Three panels share
    // two directions between them, so the direction stopped identifying the
    // empty one — the panel's own heading does.
    const sentences = [
      ui.uk.abilityMatrixPanelEnemies,
      ui.uk.abilityMatrixPanelFriendly,
      ui.uk.abilityMatrixPanelReceived,
    ].map((heading) => ui.uk.abilityMatrixLensEmpty(heroName(14), heading));
    for (const sentence of sentences) {
      expect(within(region).getByText(sentence)).toBeInTheDocument();
    }
    expect(new Set(sentences).size).toBe(3);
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
        ui.en.abilityMatrixPanelEnemies,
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
describe("EffectMatrixSection — the phone keeps the cards (07.1-06.7 Task 5)", () => {
  const originalMatchMedia = window.matchMedia;

  afterEach(() => {
    // jsdom implements no `matchMedia` at all, so the original value here is
    // `undefined` — restoring it puts every other test in this file back into
    // the first-paint environment they assume (`useReportLayout` resolves to
    // "wide" when the API is missing).
    window.matchMedia = originalMatchMedia;
  });

  function stubPhoneViewport() {
    window.matchMedia = vi.fn(() => ({
      matches: false,
      media: "(min-width: 640px)",
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia;
  }

  it("renders one card list per panel, and never a twelve-column table", async () => {
    stubPhoneViewport();
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(response());

    render();

    const region = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    // The card shape 07.1-06.6 shipped, once per panel and named by it —
    // twelve columns do not fit a 358px content box and no class changes
    // that, which is why the phone gets a different SHAPE and never a
    // different dataset.
    for (const heading of [
      ui.uk.abilityMatrixPanelEnemies,
      ui.uk.abilityMatrixPanelFriendly,
      ui.uk.abilityMatrixPanelReceived,
    ]) {
      expect(
        within(region).queryByRole("table", { name: heading }),
      ).not.toBeInTheDocument();
    }
    expect(
      within(region).getByRole("list", {
        name: ui.uk.abilityMatrixPanelFriendly,
      }),
    ).toBeInTheDocument();

    // And no table at all on this width: the split table that used to sit
    // above the cards came off every layout on 2026-09-11.
    expect(within(region).queryByRole("table")).not.toBeInTheDocument();
  });
});
