import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { LocaleProvider } from "../i18n";
import { renderWithProviders } from "../test/renderWithProviders";
import { MatchTeamHeader } from "./MatchTeamHeader";

// The module boundary, not the transport (frontend rule).
vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  fetchTeamLayer: vi.fn(),
}));

const STEAM_ID = 111;
const MATCH_ID = 42;

function teamLayerResponse(): api.TeamLayerResponse {
  return {
    coverage: "ok",
    teamLayer: {
      matchId: MATCH_ID,
      didRadiantWin: true,
      durationSeconds: 2300,
      startDateTime: 1_753_700_000,
      radiantKills: 20,
      direKills: 15,
      lineup: [
        { heroId: 8, isRadiant: true },
        { heroId: 31, isRadiant: false },
      ],
      deaths: [
        { timeSeconds: 300, victimHeroId: 31, killerHeroId: 8 },
        { timeSeconds: 310, victimHeroId: 8, killerHeroId: 31 },
      ],
      fights: [
        {
          startSeconds: 300,
          endSeconds: 310,
          startIndex: 0,
          endIndex: 1,
          radiantDeaths: 1,
          direDeaths: 1,
          networthSwing: 800,
        },
      ],
      deathsCoverage: "full",
    },
    viewerIsRadiant: true,
  };
}

function renderHeader() {
  return renderWithProviders(
    <LocaleProvider>
      <MatchTeamHeader steamAccountId={STEAM_ID} matchId={MATCH_ID} />
    </LocaleProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("MatchTeamHeader (SPEC-0075 Phase 2)", () => {
  it("renders the four lines of context — result, kill score, duration, both lineups", async () => {
    vi.mocked(api.fetchTeamLayer).mockResolvedValue(teamLayerResponse());
    renderHeader();

    const team = await screen.findByRole("region", { name: "Командний шар" });
    expect(within(team).getByText("Перемога Radiant")).toBeInTheDocument();
    expect(
      within(team).getByText(/Рахунок за вбивствами 20 : 15/),
    ).toBeInTheDocument();
    expect(
      within(within(team).getByRole("list", { name: "Radiant" })).getByText(
        "Juggernaut",
      ),
    ).toBeInTheDocument();
    expect(
      within(within(team).getByRole("list", { name: "Dire" })).getByText(
        "Lich",
      ),
    ).toBeInTheDocument();
  });

  it("does NOT render the death chronology — it sat above every view and cost a scroll on each", async () => {
    vi.mocked(api.fetchTeamLayer).mockResolvedValue(teamLayerResponse());
    renderHeader();

    await screen.findByRole("region", { name: "Командний шар" });
    // Founder, on the live screen, 2026-09-10: «розгортка по вбивствах також
    // має бути прихованим, зараз тільки заважає, треба постійно скролити».
    // This header rides above EVERY view of a match, so its axis pushed
    // whichever view a reader actually opened below the fold.
    //
    // The chronology itself is NOT deleted — SPEC-0077's «повна хронологія і
    // там» still holds in the room, where a reader goes for it on purpose.
    // `RoomPage.test.tsx` is where that promise is asserted; this assertion
    // is only about the one home it was taken out of.
    expect(
      screen.queryByRole("group", { name: "Смерті героїв, усі десятеро" }),
    ).not.toBeInTheDocument();
  });

  it("stays quiet while loading and on error — context never blocks the report", async () => {
    let reject: (error: Error) => void = () => undefined;
    vi.mocked(api.fetchTeamLayer).mockReturnValue(
      new Promise((_resolve, r) => {
        reject = r;
      }),
    );
    const { container } = renderHeader();
    // Pending: nothing at all, not a spinner — the report below must lead.
    expect(container).toBeEmptyDOMElement();

    reject(new api.ApiError("VENDOR_ERROR", "boom", 502));
    // Error: still nothing; the header is context, not a failure surface.
    await Promise.resolve();
    expect(container).toBeEmptyDOMElement();
  });
});
