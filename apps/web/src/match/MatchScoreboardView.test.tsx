import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { renderWithProviders } from "../test/renderWithProviders";
import { MatchScoreboardView } from "./MatchScoreboardView";

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  fetchMatchRecord: vi.fn(),
}));

const STEAM_ID = 1088267496;
const MATCH_ID = 8978267656;

const HERO_NAMES = [
  "Anti-Mage",
  "Axe",
  "Bane",
  "Bloodseeker",
  "Crystal Maiden",
  "Drow Ranger",
  "Earthshaker",
  "Juggernaut",
  "Lich",
  "Lion",
];

/** Ten floor rows, five per side, in vendor order (radiant then dire). */
function tenRows(): api.MatchRecordRow[] {
  return HERO_NAMES.map((heroName, i) => ({
    heroId: i + 1,
    heroName,
    isRadiant: i < 5,
    steamAccountId: i === 0 ? STEAM_ID : 1000 + i,
    networth: 10000 + i * 100,
    level: 10 + i,
    kills: i,
    deaths: i,
    assists: i,
    goldPerMinute: 400 + i * 10,
    experiencePerMinute: 450 + i * 10,
    lastHits: 100 + i,
    denies: i,
  }));
}

function render() {
  return renderWithProviders(
    <MatchScoreboardView steamAccountId={STEAM_ID} matchId={MATCH_ID} />,
  );
}

describe("MatchScoreboardView (Phase 7, D-07 — «Табло»)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("is its own named landmark and renders five rows per side, plus Valve's own scores table", async () => {
    vi.mocked(api.fetchMatchRecord).mockResolvedValue({
      coverage: "ok",
      rows: tenRows(),
    });

    render();

    const section = await screen.findByRole("region", {
      name: "Запис матчу",
    });
    const tables = await waitFor(() => {
      // Two scoreboard side tables (Radiant/Dire) plus CountersSection's
      // one combined table of Valve's four scores (D-18).
      const found = within(section).getAllByRole("table");
      expect(found).toHaveLength(3);
      return found;
    });
    const [radiant, dire, valveScores] = tables;
    for (const table of [radiant, dire]) {
      // Header row + five player rows.
      expect(within(table!).getAllByRole("row")).toHaveLength(6);
    }
    // Header row + all ten players, unsplit by side.
    expect(within(valveScores!).getAllByRole("row")).toHaveLength(11);
  });

  it("still renders all ten hero names when the floor is served with coverage no-parse", async () => {
    // D-05: the floor renders regardless of `coverage` — the replay stream
    // being unparsed must never delete the vendor-cache rows.
    vi.mocked(api.fetchMatchRecord).mockResolvedValue({
      coverage: "no-parse",
      rows: tenRows(),
    });

    render();

    const section = await screen.findByRole("region", {
      name: "Запис матчу",
    });
    for (const heroName of HERO_NAMES) {
      // Each hero name now appears TWICE — once in a scoreboard side table,
      // once in CountersSection's combined table (D-18) — so this asserts
      // presence rather than singular uniqueness.
      expect(
        (await within(section).findAllByText(heroName)).length,
      ).toBeGreaterThan(0);
    }
  });

  it("renders the ten-player coverage pair — the digit 10, never a percentage", async () => {
    vi.mocked(api.fetchMatchRecord).mockResolvedValue({
      coverage: "ok",
      rows: tenRows(),
    });

    render();

    const section = await screen.findByRole("region", {
      name: "Запис матчу",
    });
    // Every row in `tenRows()` carries `level` — a metadata-sourced field —
    // so all ten players count as banked: 10 of 10, the digit this line
    // must carry, and never a `%`.
    const line = await within(section).findByText(
      "Запис матчу: 10 з 10 гравців мають банковані метадані",
    );
    expect(line.textContent).toContain("10");
    expect(line.textContent).not.toContain("%");
  });

  it("renders an error state and no table when the request fails", async () => {
    vi.mocked(api.fetchMatchRecord).mockRejectedValue(new Error("boom"));

    render();

    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("renders a loading state while the query is pending", async () => {
    let resolve: (value: api.MatchRecordResponse) => void = () => {};
    vi.mocked(api.fetchMatchRecord).mockReturnValue(
      new Promise<api.MatchRecordResponse>((r) => {
        resolve = r;
      }),
    );

    render();

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Аналізую матч…",
    );
    resolve({ coverage: "ok", rows: tenRows() });
    await waitFor(() => expect(screen.getAllByRole("table")).toHaveLength(3));
  });
});

describe("MatchScoreboardView — Phase 7, D-13's tab shell (07-05 Task 3) and D-09's itemisation tab (07-07 Task 3)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.fetchMatchRecord).mockResolvedValue({
      coverage: "ok",
      rows: tenRows(),
      curves: {
        netWorth: tenRows().map((row) => ({
          heroId: row.heroId,
          isRadiant: row.isRadiant,
          points: [500, 600],
        })),
        level: tenRows().map((row) => ({
          heroId: row.heroId,
          isRadiant: row.isRadiant,
          points: undefined,
        })),
      },
      deaths: [],
      purchases: [],
      itemisation: {
        axis: { fromSeconds: 0, toSeconds: 2000 },
        rows: tenRows().map((row) => ({
          heroId: row.heroId,
          isRadiant: row.isRadiant,
          purchases: [],
        })),
      },
    });
  });

  it("exposes exactly three tabs by getByRole, all keyboard-reachable and labelled", async () => {
    render();

    const tablist = await screen.findByRole("tablist", {
      name: "Розділи запису матчу",
    });
    const tabs = within(tablist).getAllByRole("tab");
    expect(tabs).toHaveLength(3);

    const scoreboardTab = within(tablist).getByRole("tab", {
      name: "Рахунок",
    });
    const economyTab = within(tablist).getByRole("tab", { name: "Економіка" });
    const itemisationTab = within(tablist).getByRole("tab", {
      name: "Предмети",
    });
    expect(scoreboardTab).toHaveAttribute("aria-selected", "true");
    expect(economyTab).toHaveAttribute("aria-selected", "false");
    expect(itemisationTab).toHaveAttribute("aria-selected", "false");

    // Tab to focus, Enter to activate — no mouse — through all three.
    await userEvent.tab();
    expect(scoreboardTab).toHaveFocus();
    await userEvent.tab();
    expect(economyTab).toHaveFocus();
    await userEvent.tab();
    expect(itemisationTab).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(itemisationTab).toHaveAttribute("aria-selected", "true");
  });

  it("activating the economy tab reveals the curve panel and hides the scoreboard panel", async () => {
    render();

    // Default: the scoreboard's own tables are visible, the economy tab's
    // content is not yet in the accessible tree — `getByRole` (unlike
    // `getByText`) excludes a `hidden` ancestor by default, which is the
    // property this assertion actually needs.
    expect(await screen.findAllByRole("table")).toHaveLength(3);
    expect(
      screen.queryByRole("heading", { name: "Чиста вартість" }),
    ).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("tab", { name: "Економіка" }));

    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "Чиста вартість" }),
    ).toBeInTheDocument();
  });

  it("activating the itemisation tab reveals its panel and hides the scoreboard and economy panels", async () => {
    render();

    await userEvent.click(screen.getByRole("tab", { name: "Предмети" }));

    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Чиста вартість" }),
    ).not.toBeInTheDocument();
    // The itemisation panel's own axis+rows group — `ItemisationTimelineSection`'s
    // own aria-label, distinct from the tab's own accessible name.
    expect(
      await screen.findByRole("group", { name: "Таймлайн предметів" }),
    ).toBeInTheDocument();
  });

  it("does not turn the tab into a new address — MATCH_VIEW_IDS is untouched by this component", async () => {
    render();
    await userEvent.click(screen.getByRole("tab", { name: "Економіка" }));
    await userEvent.click(screen.getByRole("tab", { name: "Предмети" }));
    // The hash-based view row lives in routing.ts, which this component never
    // touches — asserted structurally here by confirming no navigation
    // element re-renders as a side effect of the tab click.
    expect(window.location.hash).toBe("");
  });
});
