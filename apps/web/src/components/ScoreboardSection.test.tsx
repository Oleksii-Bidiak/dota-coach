import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { LocaleProvider } from "../i18n";
import { renderWithProviders } from "../test/renderWithProviders";
import { ScoreboardSection } from "./ScoreboardSection";

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  fetchMatchRecord: vi.fn(),
}));

const STEAM_ID = 1088267496;
const MATCH_ID = 8916184791;

function row(over: Partial<api.MatchRecordRow> = {}): api.MatchRecordRow {
  return {
    heroId: 8,
    heroName: "Juggernaut",
    isRadiant: true,
    networth: 15000,
    level: 18,
    kills: 5,
    deaths: 2,
    assists: 7,
    goldPerMinute: 550,
    experiencePerMinute: 620,
    lastHits: 210,
    denies: 12,
    ...over,
  };
}

function render() {
  return renderWithProviders(
    <LocaleProvider>
      <ScoreboardSection steamAccountId={STEAM_ID} matchId={MATCH_ID} />
    </LocaleProvider>,
  );
}

describe("ScoreboardSection (Phase 7, D-07/D-08 — Task 1: hero + net worth)", () => {
  it("splits players into Radiant and Dire tables by isRadiant", async () => {
    vi.mocked(api.fetchMatchRecord).mockResolvedValue({
      coverage: "ok",
      rows: [
        row({ heroId: 8, heroName: "Juggernaut", isRadiant: true }),
        row({ heroId: 31, heroName: "Lich", isRadiant: false }),
      ],
    });

    render();

    const radiant = await screen.findByRole("table", { name: "Radiant" });
    const dire = screen.getByRole("table", { name: "Dire" });
    expect(within(radiant).getByText("Juggernaut")).toBeInTheDocument();
    expect(within(dire).getByText("Lich")).toBeInTheDocument();
    expect(within(radiant).queryByText("Lich")).not.toBeInTheDocument();
  });

  it("shows the you chip only on the viewer's own row", async () => {
    vi.mocked(api.fetchMatchRecord).mockResolvedValue({
      coverage: "ok",
      rows: [
        row({ heroId: 8, heroName: "Juggernaut", steamAccountId: STEAM_ID }),
        row({ heroId: 31, heroName: "Lich", steamAccountId: 999 }),
      ],
    });

    render();

    const section = await screen.findByText("Juggernaut");
    expect(section.closest("td")).toHaveTextContent("ти");
    const lichRow = (await screen.findByText("Lich")).closest("td");
    expect(lichRow).not.toHaveTextContent("ти");
  });

  it("renders an absent networth as a dash, never as 0", async () => {
    vi.mocked(api.fetchMatchRecord).mockResolvedValue({
      coverage: "ok",
      rows: [row({ networth: undefined })],
    });

    render();

    const table = await screen.findByRole("table", { name: "Radiant" });
    const cells = within(table).getAllByRole("cell");
    // Column order (D-19): hero, level, K, D, A, net worth, GPM, XPM, LH, DN, hero damage.
    expect(cells[5]).toHaveTextContent("—");
  });

  it("names the empty side rather than rendering a zero-row table silently", async () => {
    vi.mocked(api.fetchMatchRecord).mockResolvedValue({
      coverage: "ok",
      rows: [row({ heroId: 8, heroName: "Juggernaut", isRadiant: true })],
    });

    render();

    const dire = await screen.findByRole("table", { name: "Dire" });
    expect(
      within(dire).getByText("Немає запису для цієї сторони."),
    ).toBeInTheDocument();
  });

  it("shows an error state and no table when the request fails", async () => {
    vi.mocked(api.fetchMatchRecord).mockRejectedValue(new Error("boom"));

    render();

    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});

describe("ScoreboardSection (Phase 7, D-07/D-08 — Task 2: D-19's full column order)", () => {
  it("renders the column headers in D-19's order", async () => {
    vi.mocked(api.fetchMatchRecord).mockResolvedValue({
      coverage: "ok",
      rows: [row()],
    });

    render();

    const table = await screen.findByRole("table", { name: "Radiant" });
    const headers = within(table)
      .getAllByRole("columnheader")
      .map((header) => header.textContent);
    expect(headers).toEqual([
      "Герой",
      "Рівень",
      "K",
      "D",
      "A",
      "Багатство",
      "GPM",
      "XPM",
      "LH",
      "DN",
      "Шкода героям",
      "Місце за багатством",
      "Постав. спостереж. вардів",
      "Постав. сентрі вардів",
      "Знищено вардів",
      "Витрачено на саппорт",
      "Вбито кур'єрів",
      "Застаковано таборів",
      "Рампейджі",
      "Потрійні вбивства",
      "Забрано Aegis",
      "Куплено Рапір",
    ]);
  });

  it("renders a row whose denies is 0 as the text 0, never a blank cell", async () => {
    vi.mocked(api.fetchMatchRecord).mockResolvedValue({
      coverage: "ok",
      rows: [row({ denies: 0 })],
    });

    render();

    const table = await screen.findByRole("table", { name: "Radiant" });
    const cells = within(table).getAllByRole("cell");
    // Column order: hero, level, K, D, A, net worth, GPM, XPM, LH, denies.
    expect(cells[9]).toHaveTextContent("0");
  });
});

describe("ScoreboardSection (Phase 7, 07-03 — Task 1: the — vs 0 convention)", () => {
  it("renders an undefined campsStacked as —", async () => {
    vi.mocked(api.fetchMatchRecord).mockResolvedValue({
      coverage: "ok",
      rows: [row({ campsStacked: undefined })],
    });

    render();

    const table = await screen.findByRole("table", { name: "Radiant" });
    const cells = within(table).getAllByRole("cell");
    // Column order after hero damage: netWorthRank, observerWardsPlaced,
    // sentryWardsPlaced, wardsDewarded, supportGoldSpent, couriersKilled,
    // campsStacked (index 17 — 11 base columns + 6 above), rampages, ...
    expect(cells[17]).toHaveTextContent("—");
  });

  it("renders a campsStacked of 0 as 0, never a blank or a dash", async () => {
    vi.mocked(api.fetchMatchRecord).mockResolvedValue({
      coverage: "ok",
      rows: [row({ campsStacked: 0 })],
    });

    render();

    const table = await screen.findByRole("table", { name: "Radiant" });
    const cells = within(table).getAllByRole("cell");
    expect(cells[17]).toHaveTextContent("0");
  });

  it("renders a present campsStacked of 7 as 7", async () => {
    vi.mocked(api.fetchMatchRecord).mockResolvedValue({
      coverage: "ok",
      rows: [row({ campsStacked: 7 })],
    });

    render();

    const table = await screen.findByRole("table", { name: "Radiant" });
    const cells = within(table).getAllByRole("cell");
    expect(cells[17]).toHaveTextContent("7");
  });

  it("holds the same — vs 0 convention for netWorthRank and observerWardsPlaced", async () => {
    vi.mocked(api.fetchMatchRecord).mockResolvedValue({
      coverage: "ok",
      rows: [
        row({
          netWorthRank: undefined,
          observerWardsPlaced: 0,
        }),
      ],
    });

    render();

    const table = await screen.findByRole("table", { name: "Radiant" });
    const cells = within(table).getAllByRole("cell");
    // netWorthRank at index 11, observerWardsPlaced at index 12.
    expect(cells[11]).toHaveTextContent("—");
    expect(cells[12]).toHaveTextContent("0");
  });
});
