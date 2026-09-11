import type { Report } from "@dotacoach/core";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AccountProvider } from "../account";
import * as api from "../api";
import { LocaleProvider } from "../i18n";
import { renderWithProviders } from "../test/renderWithProviders";
import { RoomPage } from "./RoomPage";
import { emptyDamageMatrix } from "../test/damageFixtures";

// The module boundary, not the transport (frontend rule) — and a PARTIAL
// mock, so ApiError stays the real class the page's 404 branch checks.
vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  fetchRoom: vi.fn(),
  fetchRoomReport: vi.fn(),
  fetchRoomReconstruction: vi.fn(),
  fetchRoomDamage: vi.fn(),
  attachRoomReport: vi.fn(),
  detachRoomReport: vi.fn(),
}));

const TOKEN = "t".repeat(43);
const CREATOR = 111;
const TEAMMATE = 222;

function roomView(): api.RoomView {
  return {
    matchId: 42,
    teamLayer: {
      matchId: 42,
      didRadiantWin: true,
      durationSeconds: 2300,
      startDateTime: 1_753_700_000,
      radiantKills: 20,
      direKills: 15,
      lineup: [
        { heroId: 8, isRadiant: true },
        { heroId: 31, isRadiant: false },
      ],
      radiantNetworthLeads: [0, 1_000, 3_000],
      deaths: [{ timeSeconds: 300, victimHeroId: 31, killerHeroId: 8 }],
      // Zero fights: the chronology must render exactly as before SPEC-0077.
      fights: [],
      deathsCoverage: "full",
    },
    attached: [
      { steamAccountId: CREATOR, heroId: 8 },
      { steamAccountId: TEAMMATE, heroId: 31 },
    ],
  };
}

function storedReport(steamAccountId: number): Report {
  return {
    matchId: 42,
    role: "pos1",
    narrative: `narrative of ${steamAccountId}`,
    narrativeSource: "template",
    insights: [],
  } as unknown as Report;
}

function renderRoom() {
  return renderWithProviders(
    <LocaleProvider>
      <AccountProvider>
        <RoomPage token={TOKEN} />
      </AccountProvider>
    </LocaleProvider>,
  );
}

function signedIn(steamAccountId: number): void {
  localStorage.setItem(
    "dotacoach.session",
    JSON.stringify({
      token: "tok",
      steamAccountId,
      verifiedAt: new Date().toISOString(),
    }),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  vi.mocked(api.fetchRoom).mockResolvedValue(roomView());
  vi.mocked(api.fetchRoomReport).mockImplementation((_token, account) =>
    Promise.resolve(storedReport(account)),
  );
  vi.mocked(api.fetchRoomDamage).mockResolvedValue({
    coverage: "no-parse",
    heroes: [],
    unattributed: [],
    matrix: emptyDamageMatrix(),
    events: 0,
  });
});

describe("RoomPage — the guest view (SPEC-0073)", () => {
  it("announces loading, then renders the team layer for a sessionless guest", async () => {
    let serve: (view: api.RoomView) => void = () => undefined;
    vi.mocked(api.fetchRoom).mockReturnValue(
      new Promise((resolve) => {
        serve = resolve;
      }),
    );
    renderRoom();

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Дивлюсь на твої останні ігри…",
    );
    serve(roomView());

    const team = await screen.findByRole("region", { name: "Командний шар" });
    expect(within(team).getByText("Перемога Radiant")).toBeInTheDocument();
    expect(
      within(team).getByText(/Рахунок за вбивствами 20 : 15/),
    ).toBeInTheDocument();
    // The all-ten chronology names the killer the vendor named.
    const chronology = within(team).getByRole("group", {
      name: "Смерті героїв, усі десятеро",
    });
    expect(within(chronology).getByText("Lich")).toBeInTheDocument();
    expect(within(chronology).getByText("від Juggernaut")).toBeInTheDocument();
    // The canonical axis (SPEC-0075), static mode — a list, not a listbox.
    expect(
      within(chronology).getByRole("list", {
        name: "Смерті героїв, усі десятеро",
      }),
    ).toBeInTheDocument();
    // The neutral net-worth summary, in the game's own side words.
    expect(
      within(team).getByText(/Фінальна перевага: Radiant \+3/),
    ).toBeInTheDocument();
  });

  it("folds chained deaths into ONE interval fight moment (SPEC-0077)", async () => {
    const view = roomView();
    view.teamLayer!.deaths = [
      { timeSeconds: 300, victimHeroId: 31, killerHeroId: 8 },
      { timeSeconds: 310, victimHeroId: 8, killerHeroId: 31 },
    ];
    view.teamLayer!.fights = [
      {
        startSeconds: 300,
        endSeconds: 310,
        startIndex: 0,
        endIndex: 1,
        radiantDeaths: 1,
        direDeaths: 1,
        networthSwing: 800,
      },
    ];
    vi.mocked(api.fetchRoom).mockResolvedValue(view);
    renderRoom();

    const chronology = await screen.findByRole("group", {
      name: "Смерті героїв, усі десятеро",
    });
    // The creator (Juggernaut, radiant) is the viewer — counts viewer-first,
    // the swing viewer-signed, «≈» naming the minute-bucket coarseness.
    expect(
      within(chronology).getByText("1×1 смертей · свінг ≈+800"),
    ).toBeInTheDocument();
    // Member deaths live in the fight's detail — hero, clock, killed-by.
    expect(
      within(chronology).getByText(/Lich.*від Juggernaut/),
    ).toBeInTheDocument();
    expect(
      within(chronology).getByText(/Juggernaut.*від Lich/),
    ).toBeInTheDocument();
    // The interval moment stacks both clocks.
    expect(within(chronology).getAllByText("5:00").length).toBeGreaterThan(0);
    expect(within(chronology).getAllByText("5:10").length).toBeGreaterThan(0);
  });

  it("renders one 404 sentence for a dead link — revoked or never real", async () => {
    vi.mocked(api.fetchRoom).mockRejectedValue(
      new api.ApiError("NOT_FOUND", "No such room", 404),
    );
    renderRoom();

    // findByText rather than the status role: the loading line carries the
    // same role and would win the race.
    expect(await screen.findByText(/Кімнати тут немає/)).toBeInTheDocument();
  });

  it("shows attached reports as tabs and switches between owners", async () => {
    renderRoom();

    const reports = await screen.findByRole("region", {
      name: "Розбори гравців",
    });
    const tabs = within(reports).getByRole("tablist", {
      name: "Приєднані розбори",
    });
    // The creator's report leads; its content is on screen.
    expect(
      within(reports).getByRole("tab", { name: "Juggernaut" }),
    ).toHaveAttribute("aria-selected", "true");
    expect(
      await within(reports).findByText(`narrative of ${CREATOR}`),
    ).toBeInTheDocument();

    await userEvent.click(within(tabs).getByRole("tab", { name: "Lich" }));
    expect(
      await within(reports).findByText(`narrative of ${TEAMMATE}`),
    ).toBeInTheDocument();
    expect(api.fetchRoomReport).toHaveBeenCalledWith(TOKEN, TEAMMATE, "uk");
  });

  it("says so when nobody attached a report", async () => {
    vi.mocked(api.fetchRoom).mockResolvedValue({
      ...roomView(),
      attached: [],
    });
    renderRoom();

    expect(
      await screen.findByText(
        "Жоден гравець ще не відкрив кімнаті свій особистий розбір.",
      ),
    ).toBeInTheDocument();
  });

  it("renders the damage view from the token door, honest about absence", async () => {
    renderRoom();

    const damage = await screen.findByRole("region", {
      name: "Шкода: усі десятеро",
    });
    // `no-parse` renders the named sentence, never an empty table or a zero.
    expect(damage).toHaveTextContent("потік шкоди не забанковано");
    expect(api.fetchRoomDamage).toHaveBeenCalledWith(TOKEN);
  });

  it("offers no attach affordance to a signed-out guest", async () => {
    renderRoom();
    await screen.findByRole("region", { name: "Розбори гравців" });
    expect(
      screen.queryByRole("button", { name: "Приєднати мій розбір" }),
    ).toBeNull();
  });

  it("lets a signed-in teammate attach their report — and only their own", async () => {
    const OUTSIDER_FREE_ACCOUNT = 333;
    signedIn(OUTSIDER_FREE_ACCOUNT);
    vi.mocked(api.attachRoomReport).mockResolvedValue(undefined);
    renderRoom();

    const attach = await screen.findByRole("button", {
      name: "Приєднати мій розбір",
    });
    await userEvent.click(attach);

    await waitFor(() =>
      expect(api.attachRoomReport).toHaveBeenCalledWith(
        OUTSIDER_FREE_ACCOUNT,
        TOKEN,
      ),
    );
  });

  it("offers detach to an owner whose report is already attached", async () => {
    signedIn(CREATOR);
    vi.mocked(api.detachRoomReport).mockResolvedValue(undefined);
    renderRoom();

    const detach = await screen.findByRole("button", {
      name: "Закрити мій розбір",
    });
    await userEvent.click(detach);

    await waitFor(() =>
      expect(api.detachRoomReport).toHaveBeenCalledWith(CREATOR, TOKEN),
    );
  });
});
