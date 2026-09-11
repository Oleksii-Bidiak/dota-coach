import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { LocaleProvider, ui } from "../i18n";
import { matchEffectsResponse } from "../test/effectsFixtures";
import { renderWithProviders } from "../test/renderWithProviders";
import { ScoreboardSection } from "./ScoreboardSection";
import { emptyHealMatrix } from "../test/healingFixtures";

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  fetchMatchRecord: vi.fn(),
  fetchMatchHealing: vi.fn(),
  fetchMatchEffects: vi.fn(),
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

function healingHero(over: Partial<api.HealingHero> = {}): api.HealingHero {
  return {
    heroId: 8,
    heroName: "Juggernaut",
    isRadiant: true,
    healingReceived: 0,
    healingGiven: 0,
    receivedFromRegen: 0,
    receivedFromLifesteal: 0,
    givenToIllusions: 0,
    ...over,
  };
}

function effectsEntry(over: Partial<api.EffectsEntry> = {}): api.EffectsEntry {
  return {
    sourceHeroId: 8,
    bearerHeroId: 31,
    kind: "stun",
    declaredSeconds: 2,
    actualSeconds: 2,
    unverified: false,
    ...over,
  };
}

// D-20's summary columns (07-09) fire MORE queries on every render,
// independent of the tests above this line — a benign empty default keeps
// every pre-07-09 test passing without having to touch each one, per this
// plan's own "leaves the rest of the scoreboard intact" contract. Tests that
// care about these columns override the mock per-case below. A third query,
// mitigation, fired here until 07.1-05 (D-08/D-10) deleted the column and
// `fetchMatchMitigation` itself along with it — there is nothing left to mock.
beforeEach(() => {
  vi.mocked(api.fetchMatchHealing).mockResolvedValue({
    coverage: "ok",
    heroes: [],
    unattributed: [],
    events: 0,
    matrix: emptyHealMatrix(),
  });
  vi.mocked(api.fetchMatchEffects).mockResolvedValue(matchEffectsResponse());
});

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
      "Дано хілу",
      "Тривалість контролю",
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

describe("ScoreboardSection (Phase 7, 07-09 — D-20's three summary columns)", () => {
  const TWO_ROWS = [
    row({ heroId: 8, heroName: "Juggernaut", isRadiant: true }),
    row({ heroId: 31, heroName: "Lich", isRadiant: false }),
  ];

  it("renders two linking columns whose accessible name carries both the hero and the destination view", async () => {
    // Was three (mitigation/healing/duration) before 07.1-05 (D-08/D-10)
    // retired the mitigation column along with the whole view it linked to.
    vi.mocked(api.fetchMatchRecord).mockResolvedValue({
      coverage: "ok",
      rows: TWO_ROWS,
    });
    vi.mocked(api.fetchMatchHealing).mockResolvedValue({
      coverage: "ok",
      heroes: [
        healingHero({ heroId: 8, healingGiven: 800 }),
        healingHero({ heroId: 31, heroName: "Lich", healingGiven: 0 }),
      ],
      unattributed: [],
      events: 1,
      matrix: emptyHealMatrix(),
    });
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      matchEffectsResponse({
        entries: [
          effectsEntry({
            sourceHeroId: 8,
            bearerHeroId: 31,
            actualSeconds: 45,
            unverified: false,
          }),
        ],
      }),
    );

    render();

    const healingLink = await screen.findByRole("link", {
      name: ui.uk.scoreboardSummaryLinkLabel(
        "Juggernaut",
        "800",
        ui.uk.viewHealing,
      ),
    });
    expect(healingLink).toHaveTextContent("800");
    expect(healingLink).toHaveAttribute("href", `#/match/${MATCH_ID}/healing`);

    const durationLink = screen.getByRole("link", {
      name: ui.uk.scoreboardSummaryLinkLabel(
        "Juggernaut",
        ui.uk.effectsSecondsValue(45),
        ui.uk.viewEffects,
      ),
    });
    expect(durationLink).toHaveTextContent("45");
    expect(durationLink).toHaveAttribute("href", `#/match/${MATCH_ID}/effects`);
  });

  it("a hero with no control-duration entries renders 0 for that column", async () => {
    vi.mocked(api.fetchMatchRecord).mockResolvedValue({
      coverage: "ok",
      rows: TWO_ROWS,
    });
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      matchEffectsResponse({
        entries: [
          effectsEntry({
            sourceHeroId: 8,
            bearerHeroId: 31,
            actualSeconds: 12,
          }),
        ],
      }),
    );

    render();

    const lichLink = await screen.findByRole("link", {
      name: ui.uk.scoreboardSummaryLinkLabel(
        "Lich",
        ui.uk.effectsSecondsValue(0),
        ui.uk.viewEffects,
      ),
    });
    expect(lichLink).toHaveTextContent("0");
  });

  it("a failed healing query renders — in that column only, leaving duration and the rest of the scoreboard intact", async () => {
    vi.mocked(api.fetchMatchRecord).mockResolvedValue({
      coverage: "ok",
      rows: [row({ heroId: 8, heroName: "Juggernaut", isRadiant: true })],
    });
    vi.mocked(api.fetchMatchHealing).mockRejectedValue(new Error("boom"));
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      matchEffectsResponse({
        entries: [
          effectsEntry({ sourceHeroId: 8, bearerHeroId: 8, actualSeconds: 10 }),
        ],
      }),
    );

    render();

    const table = await screen.findByRole("table", { name: "Radiant" });
    // Column order: 22 base columns (index 0-21), then healing(22),
    // duration(23) — the failed query touches only index 22.
    await waitFor(() => {
      const cells = within(table).getAllByRole("cell");
      expect(cells[22]).toHaveTextContent("—");
    });
    const cells = within(table).getAllByRole("cell");
    expect(cells[23]).toHaveTextContent(ui.uk.effectsSecondsValue(10));
    // The rest of the scoreboard is untouched by the one failed column.
    expect(within(table).getByText("Juggernaut")).toBeInTheDocument();
    expect(cells[0]).toHaveTextContent("Juggernaut");
  });

  it("no longer offers the deleted mitigation column's header by its accessible name, while every other column still is (07.1-05, D-08/D-10)", async () => {
    vi.mocked(api.fetchMatchRecord).mockResolvedValue({
      coverage: "ok",
      rows: [row()],
    });

    render();

    const table = await screen.findByRole("table", { name: "Radiant" });
    expect(
      within(table).queryByRole("columnheader", { name: "Захисні вікна" }),
    ).not.toBeInTheDocument();
    for (const stillPresent of [
      ui.uk.scoreboardHeroColumnLabel,
      ui.uk.scoreboardHealingGiven,
      ui.uk.scoreboardControlDuration,
    ]) {
      expect(
        within(table).getByRole("columnheader", { name: stillPresent }),
      ).toBeInTheDocument();
    }
  });

  it("issues one fewer request than before — the query that fed the deleted mitigation column is gone, not merely unread (07.1-05, D-08/D-10)", async () => {
    // This file has no shared beforeEach mock-call reset, so counts
    // accumulate across the whole file (like every other test here) —
    // baselines make the assertion correct regardless of run order, the
    // same fix 07.1-02-SUMMARY.md records for an identical trap.
    const recordCallsBefore = vi.mocked(api.fetchMatchRecord).mock.calls.length;
    const healingCallsBefore = vi.mocked(api.fetchMatchHealing).mock.calls
      .length;
    const effectsCallsBefore = vi.mocked(api.fetchMatchEffects).mock.calls
      .length;

    vi.mocked(api.fetchMatchRecord).mockResolvedValue({
      coverage: "ok",
      rows: [row()],
    });

    render();
    await screen.findByRole("table", { name: "Radiant" });

    // Structural proof, not a network-call count: apps/web/src/api.ts's own
    // UN-mocked module (imported past the `vi.mock` above) no longer exports
    // fetchMatchMitigation at all (deleted, not merely unreferenced), so this
    // component has nothing left to import and call — a query it fires
    // cannot silently come back, unlike deleting only the column while
    // leaving the query mounted would allow.
    const realApi = await vi.importActual<typeof import("../api")>("../api");
    expect(
      (realApi as Record<string, unknown>).fetchMatchMitigation,
    ).toBeUndefined();
    // The three surviving queries each fire exactly once MORE — no fourth
    // query joins them.
    expect(api.fetchMatchRecord).toHaveBeenCalledTimes(recordCallsBefore + 1);
    expect(api.fetchMatchHealing).toHaveBeenCalledTimes(healingCallsBefore + 1);
    expect(api.fetchMatchEffects).toHaveBeenCalledTimes(effectsCallsBefore + 1);
  });

  it("shows the criterion-5 verdict label when the summed row is unverified — mixed sum still carries it", async () => {
    vi.mocked(api.fetchMatchRecord).mockResolvedValue({
      coverage: "ok",
      rows: [row({ heroId: 8, heroName: "Juggernaut", isRadiant: true })],
    });
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      matchEffectsResponse({
        entries: [
          effectsEntry({
            sourceHeroId: 8,
            bearerHeroId: 31,
            actualSeconds: 3,
            unverified: false,
          }),
          effectsEntry({
            sourceHeroId: 8,
            bearerHeroId: 31,
            actualSeconds: 4,
            unverified: true,
          }),
        ],
      }),
    );

    render();

    // Reused verbatim from EffectsSection.tsx (07-08) — no second copy of
    // this label's strings.
    expect(
      await screen.findByText(ui.uk.effectsUnverifiedHeading),
    ).toBeInTheDocument();
  });

  it("shows no criterion-5 verdict label when every summed entry is verified", async () => {
    vi.mocked(api.fetchMatchRecord).mockResolvedValue({
      coverage: "ok",
      rows: [row({ heroId: 8, heroName: "Juggernaut", isRadiant: true })],
    });
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      matchEffectsResponse({
        entries: [
          effectsEntry({
            sourceHeroId: 8,
            bearerHeroId: 31,
            actualSeconds: 3,
            unverified: false,
          }),
        ],
      }),
    );

    render();

    await screen.findByRole("table", { name: "Radiant" });
    expect(
      screen.queryByText(ui.uk.effectsUnverifiedHeading),
    ).not.toBeInTheDocument();
  });
});
