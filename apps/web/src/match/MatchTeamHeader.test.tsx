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

describe("MatchTeamHeader (SPEC-0075 Phase 2 + SPEC-0077 fights)", () => {
  it("renders the FULL chronology with fights folded in, signed for the owner's side", async () => {
    vi.mocked(api.fetchTeamLayer).mockResolvedValue(teamLayerResponse());
    renderHeader();

    // The founder's walkthrough word (2026-08-20): the room's chronology,
    // identical, on his own match page — not a fights-only strip.
    const chronology = await screen.findByRole("group", {
      name: "Смерті героїв, усі десятеро",
    });
    // Viewer-first counts, viewer-signed swing — the door said radiant.
    expect(
      within(chronology).getByText("1×1 смертей · свінг ≈+800"),
    ).toBeInTheDocument();
    // Member deaths in the fight's detail.
    expect(
      within(chronology).getByText(/Lich.*від Juggernaut/),
    ).toBeInTheDocument();
  });

  it("with zero fights the chronology still lists the plain deaths", async () => {
    const response = teamLayerResponse();
    response.teamLayer!.fights = [];
    vi.mocked(api.fetchTeamLayer).mockResolvedValue(response);
    renderHeader();

    const chronology = await screen.findByRole("group", {
      name: "Смерті героїв, усі десятеро",
    });
    expect(within(chronology).getByText("Lich")).toBeInTheDocument();
    expect(within(chronology).getByText("Juggernaut")).toBeInTheDocument();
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
