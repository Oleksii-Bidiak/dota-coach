import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { heroName } from "@dotacoach/core";

import { LocaleProvider, ui } from "../i18n";
import { emptyDamageMatrix } from "../test/damageFixtures";
import { renderWithProviders } from "../test/renderWithProviders";
import { MatchLensProvider } from "./MatchLensContext";
import { MatchWindowProvider } from "./MatchWindowContext";
import { MatchDamageView } from "./MatchDamageView";

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  fetchMatchDamage: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(api.fetchMatchDamage).mockResolvedValue({
    coverage: "no-parse",
    heroes: [],
    unattributed: [],
    events: 0,
    matrix: emptyDamageMatrix(),
  });
});

const STEAM_ID = 1088267496;
const MATCH_ID = 8879735392;
const HERO_IDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** A response with something in it — the default fixture above is `no-parse`, so the matrix never mounts under it. */
function populated(): api.MatchDamageResponse {
  return {
    coverage: "ok",
    heroes: HERO_IDS.map((heroId) => ({
      heroId,
      heroName: heroName(heroId),
      isRadiant: heroId <= 5,
      dealtToHeroes: 100,
      fromOwnedUnits: 0,
      total: 100,
      selfInflicted: 0,
      takenFromHeroes: 0,
      dealtToBuildings: 0,
      dealtToOther: 0,
      dealtToIllusions: 0,
      bySource: [],
    })),
    unattributed: [],
    events: 1,
    matrix: emptyDamageMatrix({
      heroIds: HERO_IDS,
      population: 1,
      rows: [
        {
          abilityKey: "item_blood_grenade",
          sourceHeroId: 1,
          cells: {
            self: {},
            ally: {},
            enemy: { "6": { count: 1, magnitude: 300 } },
          },
          totals: {
            self: { count: 0, magnitude: 0 },
            ally: { count: 0, magnitude: 0 },
            enemy: { count: 1, magnitude: 300 },
          },
        },
      ],
    }),
  };
}

/** The real wiring: the page's providers around the view, as `MatchPage` mounts it. */
function renderInPage() {
  return renderWithProviders(
    <LocaleProvider>
      <MatchWindowProvider matchBounds={{ fromSeconds: 0, toSeconds: 100 }}>
        <MatchLensProvider defaultHeroId={1}>
          <MatchDamageView steamAccountId={STEAM_ID} matchId={MATCH_ID} />
        </MatchLensProvider>
      </MatchWindowProvider>
    </LocaleProvider>,
  );
}

describe("MatchDamageView (SPEC-0061, renamed from MatchBreakdownView by 01.5-06)", () => {
  it("is its own named landmark", async () => {
    // Every view is addressable by a screen reader on its own terms. This one
    // reached review without a landmark, which is how its dictionary entry
    // ended up orphaned.
    renderWithProviders(
      <MatchDamageView steamAccountId={1088267496} matchId={8879735392} />,
    );
    expect(
      await screen.findByRole("region", { name: "Подробиці про шкоду" }),
    ).toBeInTheDocument();
  });

  it("keeps the damage type as a named hole, never as a guess", async () => {
    // `damageCategory` holds 382 distinct values and neither enum was decoded;
    // SPEC-0056 closed on «не називати». So the column exists and says so — a
    // guess at physical/magical/pure is a plausible invented fact, and those
    // are the ones that destroy trust.
    renderWithProviders(
      <MatchDamageView steamAccountId={1088267496} matchId={8879735392} />,
    );
    const section = await screen.findByRole("region", {
      name: "Подробиці про шкоду",
    });
    expect(within(section).getByText("Тип шкоди")).toBeInTheDocument();
    expect(within(section).getByText("<не названо>")).toBeInTheDocument();
  });

  it("serves the matrix and the per-hero table from ONE request", async () => {
    // The claim this view is built on. Both `DamageMatrixSection` and
    // `DamageSection` read `useMatchDamageQuery`, so the key is written once
    // and TanStack serves one fetch. A future edit that reverts either call
    // site to a raw `useQuery(["damage", …])` would still render correctly
    // and would quietly reintroduce the defect the hook exists to prevent:
    // two keys that must agree, and a window that goes missing from one.
    vi.mocked(api.fetchMatchDamage).mockResolvedValue(populated());

    renderInPage();

    // BOTH consumers must be on screen before the count means anything — a
    // count of one with only one of them mounted is a vacuous pass.
    await screen.findByRole("region", { name: ui.uk.damageMatrixHeading });
    await screen.findByRole("region", { name: ui.uk.damageHeading });
    await waitFor(() => expect(api.fetchMatchDamage).toHaveBeenCalledTimes(1));
  });

  it("puts the matrix ABOVE the table a reader checks it against", async () => {
    // Order is the argument: the matrix is the new claim and the per-hero
    // table is what makes it checkable against the Dota client. A reader who
    // met the totals first would have nothing to do with them yet.
    vi.mocked(api.fetchMatchDamage).mockResolvedValue(populated());

    renderInPage();

    const matrix = await screen.findByRole("region", {
      name: ui.uk.damageMatrixHeading,
    });
    const table = await screen.findByRole("region", { name: ui.uk.damageHeading });
    expect(
      matrix.compareDocumentPosition(table) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
});
