import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { LocaleProvider } from "../i18n";
import { renderWithProviders } from "../test/renderWithProviders";
import { CountersSection } from "./CountersSection";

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
      <CountersSection steamAccountId={STEAM_ID} matchId={MATCH_ID} />
    </LocaleProvider>,
  );
}

describe("CountersSection (Phase 7, 07-03 Task 2 — Valve's four scores, D-18)", () => {
  it("renders the four score labels and a note naming Valve and the undocumented formula", async () => {
    vi.mocked(api.fetchMatchRecord).mockResolvedValue({
      coverage: "ok",
      rows: [
        row({
          farmScore: 55.5,
          fightScore: 12.1,
          pushScore: 33.3,
          supportScore: 0,
        }),
      ],
    });

    render();

    const heading = await screen.findByRole("heading", {
      name: "Власні оцінки Valve",
    });
    expect(heading).toBeInTheDocument();

    const card = heading.closest("div");
    expect(card).not.toBeNull();
    const note = within(card!).getByText(/формула не задокументована/);
    expect(note).toBeInTheDocument();
    expect(note.textContent).toContain("Valve");

    const table = within(card!).getByRole("table", {
      name: "Власні оцінки Valve",
    });
    for (const label of [
      "Оцінка фарму",
      "Оцінка файтів",
      "Оцінка пушу",
      "Оцінка саппорту",
    ]) {
      expect(within(table).getByText(label)).toBeInTheDocument();
    }
  });

  it("renders an undefined score as — and a genuine 0 as 0", async () => {
    vi.mocked(api.fetchMatchRecord).mockResolvedValue({
      coverage: "ok",
      rows: [row({ farmScore: undefined, supportScore: 0 })],
    });

    render();

    const table = await screen.findByRole("table", {
      name: "Власні оцінки Valve",
    });
    const cells = within(table).getAllByRole("cell");
    // Column order: hero, farmScore, fightScore, pushScore, supportScore.
    expect(cells[1]).toHaveTextContent("—");
    expect(cells[4]).toHaveTextContent("0");
  });

  it("renders nothing while the query has not settled — ScoreboardSection owns loading/error", async () => {
    let resolve: (value: api.MatchRecordResponse) => void = () => {};
    vi.mocked(api.fetchMatchRecord).mockReturnValue(
      new Promise<api.MatchRecordResponse>((r) => {
        resolve = r;
      }),
    );

    render();

    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    resolve({ coverage: "ok", rows: [row()] });
    await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());
  });
});
