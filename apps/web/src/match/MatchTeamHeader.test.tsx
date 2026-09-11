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
  it("renders ONE line of context and ONE row of portraits, names kept for assistive technology", async () => {
    vi.mocked(api.fetchTeamLayer).mockResolvedValue(teamLayerResponse());
    renderHeader();

    const team = await screen.findByRole("region", { name: "Командний шар" });
    // Result, score and duration on one line since 2026-09-11 (founder,
    // canvas variant B): this block sits above EVERY view of a match, so its
    // height is paid on every scroll of every ракурс.
    expect(
      within(team).getByText(
        /Перемога Radiant · Рахунок за вбивствами 20 : 15 · Тривалість/,
      ),
    ).toBeInTheDocument();
    // Portraits without painted names — the names stay addressable, which is
    // the whole reason dropping them is not a loss.
    expect(
      within(within(team).getByRole("list", { name: "Radiant" })).getByRole(
        "img",
        { name: "Juggernaut" },
      ),
    ).toBeInTheDocument();
    expect(
      within(within(team).getByRole("list", { name: "Dire" })).getByRole("img", {
        name: "Lich",
      }),
    ).toBeInTheDocument();
    expect(within(team).queryByText("Juggernaut")).not.toBeInTheDocument();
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
