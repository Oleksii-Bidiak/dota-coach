import type { Report } from "@dotacoach/core";
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { LocaleProvider, ui } from "../i18n";
import { matchEffectsResponse } from "../test/effectsFixtures";
import { renderWithProviders } from "../test/renderWithProviders";
import { EffectsSection } from "./EffectsSection";
import { ReportView } from "./ReportView";

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  fetchMatchEffects: vi.fn(),
}));

const STEAM_ID = 1088267496;
const MATCH_ID = 8916184791;

function entry(over: Partial<api.EffectsEntry> = {}): api.EffectsEntry {
  return {
    sourceHeroId: 14,
    bearerHeroId: 31,
    kind: "stun",
    declaredSeconds: 2.5,
    actualSeconds: 2.4,
    purgedSeconds: undefined,
    unverified: true,
    ...over,
  };
}

function render() {
  return renderWithProviders(
    <LocaleProvider>
      <EffectsSection steamAccountId={STEAM_ID} matchId={MATCH_ID} />
    </LocaleProvider>,
  );
}

describe("EffectsSection (Phase 7, 07-08 — Task 1: hero-to-hero entries)", () => {
  it("renders every entry for both teams, hero names resolved client-side", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      matchEffectsResponse({
        entries: [
          entry({ sourceHeroId: 14, bearerHeroId: 31 }),
          entry({ sourceHeroId: 8, bearerHeroId: 5, kind: "root" }),
        ],
      }),
    );

    render();

    const section = await screen.findByRole("region", { name: /Ефекти/ });
    // heroName() is a pure lookup — Lich (31), Pudge (14), Juggernaut (8),
    // Crystal Maiden (5) are the real ids the fixture uses.
    expect(within(section).getByText("Pudge")).toBeInTheDocument();
    expect(within(section).getByText("Lich")).toBeInTheDocument();
    expect(within(section).getByText("Juggernaut")).toBeInTheDocument();
    expect(within(section).getByText("Crystal Maiden")).toBeInTheDocument();
  });

  it("shows declared and actual side by side, plus purged, with no delta computed", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      matchEffectsResponse({ entries: [entry({ purgedSeconds: 1.1 })] }),
    );

    render();

    const table = await screen.findByRole("table");
    const headers = within(table)
      .getAllByRole("columnheader")
      .map((header) => header.textContent);
    expect(headers).toEqual([
      "Наклав",
      "На кого",
      "Тип",
      "Заявлено",
      "Фактично",
      "Знято",
    ]);
    expect(within(table).getByText("2.5 с")).toBeInTheDocument();
    expect(within(table).getByText("2.4 с")).toBeInTheDocument();
    expect(within(table).getByText("1.1 с")).toBeInTheDocument();
    expect(
      within(table).queryByText(/різниц|delta|difference/i),
    ).not.toBeInTheDocument();
  });

  it("prints a whole-second duration with no decimal point, and a fractional one to exactly one decimal place (07.1-06.1 Task 5)", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      matchEffectsResponse({
        entries: [
          entry({
            declaredSeconds: 3,
            actualSeconds: 2.567,
            purgedSeconds: undefined,
          }),
        ],
      }),
    );

    render();

    const table = await screen.findByRole("table");
    expect(within(table).getByText("3 с")).toBeInTheDocument();
    expect(within(table).getByText("2.6 с")).toBeInTheDocument();
  });

  it("prints the same rounding in English — whole bare, fractional to one decimal", async () => {
    localStorage.setItem("dotacoach.locale", "en");
    try {
      vi.mocked(api.fetchMatchEffects).mockResolvedValue(
        matchEffectsResponse({
          entries: [
            entry({
              declaredSeconds: 3,
              actualSeconds: 2.567,
              purgedSeconds: undefined,
            }),
          ],
        }),
      );

      renderWithProviders(
        <LocaleProvider>
          <EffectsSection steamAccountId={STEAM_ID} matchId={MATCH_ID} />
        </LocaleProvider>,
      );

      const table = await screen.findByRole("table");
      expect(within(table).getByText("3s")).toBeInTheDocument();
      expect(within(table).getByText("2.6s")).toBeInTheDocument();
    } finally {
      localStorage.removeItem("dotacoach.locale");
    }
  });

  it("renders a dash for an open-ended duration, never a zero (D-15)", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      matchEffectsResponse({
        entries: [
          entry({ actualSeconds: undefined, purgedSeconds: undefined }),
        ],
      }),
    );

    render();

    const table = await screen.findByRole("table");
    const cells = within(table).getAllByRole("cell");
    // Column order: source, bearer, kind, declared, actual, purged.
    expect(cells[4]).toHaveTextContent("—");
    expect(cells[5]).toHaveTextContent("—");
  });
});

describe("EffectsSection (Phase 7, 07-08 — criterion 5's visible verdict label)", () => {
  it("shows the verdict label when the payload says unverified", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      matchEffectsResponse({ entries: [entry({ unverified: true })] }),
    );

    render();

    const section = await screen.findByRole("region", { name: /Ефекти/ });
    expect(
      within(section).getByText("Суддя тривалості контролю"),
    ).toBeInTheDocument();
    // The measured figure and the bar it was measured against, both as
    // digits — quoted from `.planning/STATE.md`'s 01.5-07 line.
    expect(within(section).getByText(/4\/140/)).toBeInTheDocument();
    expect(within(section).getByText(/2,9%|2\.9%/)).toBeInTheDocument();
    expect(within(section).getByText(/90%/)).toBeInTheDocument();
  });

  it("hides the verdict label when every entry says verified — driven by the flag, never hardcoded", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      matchEffectsResponse({ entries: [entry({ unverified: false })] }),
    );

    render();

    await screen.findByRole("table");
    expect(
      screen.queryByText("Суддя тривалості контролю"),
    ).not.toBeInTheDocument();
  });

  it("hides the verdict label when there are no entries at all", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(matchEffectsResponse());

    render();

    await screen.findByRole("region", { name: /Ефекти/ });
    expect(
      screen.queryByText("Суддя тривалості контролю"),
    ).not.toBeInTheDocument();
  });
});

describe("EffectsSection (Phase 7, 07-08 — coverage and query states)", () => {
  it("names the absent stream instead of rendering an empty table", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      matchEffectsResponse({ coverage: "no-modifier-stream" }),
    );

    render();

    const section = await screen.findByRole("region", { name: /Ефекти/ });
    expect(
      within(section).getByText(/потік модифікаторів не забанковано/),
    ).toBeInTheDocument();
    expect(within(section).queryByRole("table")).not.toBeInTheDocument();
  });

  it("renders nothing at all while the query is loading", async () => {
    let resolve: (value: api.MatchEffectsResponse) => void = () => {};
    vi.mocked(api.fetchMatchEffects).mockReturnValue(
      new Promise<api.MatchEffectsResponse>((r) => {
        resolve = r;
      }),
    );

    render();

    expect(screen.queryByRole("region", { name: /Ефекти/ })).toBeNull();
    resolve(matchEffectsResponse({ entries: [entry()] }));
    await waitFor(() =>
      expect(screen.getByRole("region", { name: /Ефекти/ })).toBeDefined(),
    );
  });

  it("renders nothing when the request fails", async () => {
    vi.mocked(api.fetchMatchEffects).mockRejectedValue(new Error("boom"));

    render();

    await waitFor(() =>
      expect(screen.queryByRole("region", { name: /Ефекти/ })).toBeNull(),
    );
  });
});

describe("criterion 5's web-side fence — the durations value never reaches a report component", () => {
  it("ReportView's rendered output carries none of EffectsSection's verdict text", () => {
    // `ReportView` renders a `Report`/`CoachInsight[]` tree — a structurally
    // separate path from `EffectsSection`'s `/effects` endpoint. This test
    // asserts the two stay disjoint at the DOM level, mirroring the core
    // fence's own "no converter exists" assertion
    // (`unverifiedFence.test.ts`) on the web side.
    const report: Report = {
      matchId: MATCH_ID,
      role: "pos1",
      bracket: "archon",
      narrative: "Наратив.",
      narrativeSource: "template",
      insights: [],
    };
    const { container } = renderWithProviders(<ReportView report={report} />);
    expect(container.textContent).not.toContain(ui.uk.effectsUnverifiedNote);
    expect(container.textContent).not.toContain(ui.en.effectsUnverifiedNote);
    expect(container.textContent).not.toContain("stun_duration");
  });
});
