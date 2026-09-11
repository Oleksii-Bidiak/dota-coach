import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { LocaleProvider } from "../i18n";
import { renderWithProviders } from "../test/renderWithProviders";
import { HealingSection } from "./HealingSection";
import { emptyHealMatrix } from "../test/healingFixtures";

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  fetchMatchHealing: vi.fn(),
}));

const STEAM_ID = 1088267496;
const MATCH_ID = 8916184791;

function hero(over: Partial<api.HealingHero> = {}): api.HealingHero {
  return {
    heroId: 5,
    heroName: "Crystal Maiden",
    isRadiant: true,
    healingReceived: 1200,
    healingGiven: 4300,
    receivedFromRegen: 200,
    receivedFromLifesteal: 0,
    givenToIllusions: 0,
    ...over,
  };
}

function render() {
  return renderWithProviders(
    <LocaleProvider>
      <HealingSection steamAccountId={STEAM_ID} matchId={MATCH_ID} />
    </LocaleProvider>,
  );
}

describe("HealingSection (Phase 7, 07-08)", () => {
  it("splits players into Radiant and Dire tables by isRadiant", async () => {
    vi.mocked(api.fetchMatchHealing).mockResolvedValue({
      coverage: "ok",
      heroes: [
        hero({ heroId: 5, heroName: "Crystal Maiden", isRadiant: true }),
        hero({ heroId: 31, heroName: "Lich", isRadiant: false }),
      ],
      unattributed: [],
      events: 500,
      matrix: emptyHealMatrix(),
    });

    render();

    const radiant = await screen.findByRole("table", { name: "Radiant" });
    const dire = screen.getByRole("table", { name: "Dire" });
    expect(within(radiant).getByText("Crystal Maiden")).toBeInTheDocument();
    expect(within(dire).getByText("Lich")).toBeInTheDocument();
    expect(within(radiant).queryByText("Lich")).not.toBeInTheDocument();
  });

  it("keeps regen and lifesteal in their own columns, never folded into the total", async () => {
    vi.mocked(api.fetchMatchHealing).mockResolvedValue({
      coverage: "ok",
      heroes: [hero({ receivedFromRegen: 340, receivedFromLifesteal: 220 })],
      unattributed: [],
      events: 500,
      matrix: emptyHealMatrix(),
    });

    render();

    const table = await screen.findByRole("table", { name: "Radiant" });
    const headers = within(table)
      .getAllByRole("columnheader")
      .map((header) => header.textContent);
    expect(headers).toEqual([
      "Герой",
      "Отримано",
      "Надано",
      "З регену",
      "З лайфстілу",
    ]);
    expect(within(table).getByText("340")).toBeInTheDocument();
    expect(within(table).getByText("220")).toBeInTheDocument();
  });

  it("shows what we cannot credit to a hero, with the reason", async () => {
    vi.mocked(api.fetchMatchHealing).mockResolvedValue({
      coverage: "ok",
      heroes: [hero()],
      unattributed: [
        { unit: "npc_dota_hero_target_dummy", value: 900, events: 3 },
      ],
      events: 500,
      matrix: emptyHealMatrix(),
    });

    render();

    const section = await screen.findByRole("region", { name: /Лікування/ });
    expect(
      within(section).getByText(/не можемо приписати герою/),
    ).toBeInTheDocument();
    expect(within(section).getByText(/hero target dummy/)).toBeInTheDocument();
  });

  it("names the absent stream instead of rendering an empty table", async () => {
    vi.mocked(api.fetchMatchHealing).mockResolvedValue({
      coverage: "no-healing-stream",
      heroes: [],
      unattributed: [],
      events: 0,
      matrix: emptyHealMatrix(),
    });

    render();

    const section = await screen.findByRole("region", { name: /Лікування/ });
    expect(
      within(section).getByText(/потік лікування не забанковано/),
    ).toBeInTheDocument();
    expect(within(section).queryByRole("table")).not.toBeInTheDocument();
  });

  it("renders nothing at all while the query is loading", async () => {
    let resolve: (value: api.MatchHealingResponse) => void = () => {};
    vi.mocked(api.fetchMatchHealing).mockReturnValue(
      new Promise<api.MatchHealingResponse>((r) => {
        resolve = r;
      }),
    );

    render();

    expect(screen.queryByRole("region", { name: /Лікування/ })).toBeNull();
    resolve({
      coverage: "ok",
      heroes: [hero()],
      unattributed: [],
      events: 1,
      matrix: emptyHealMatrix(),
    });
    await waitFor(() =>
      expect(screen.getByRole("region", { name: /Лікування/ })).toBeDefined(),
    );
  });

  it("renders nothing when the request fails", async () => {
    vi.mocked(api.fetchMatchHealing).mockRejectedValue(new Error("boom"));

    render();

    await waitFor(() =>
      expect(screen.queryByRole("region", { name: /Лікування/ })).toBeNull(),
    );
  });
});
