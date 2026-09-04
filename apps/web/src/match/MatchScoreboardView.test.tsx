import { screen, waitFor, within } from "@testing-library/react";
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

  it("is its own named landmark and renders five rows per side", async () => {
    vi.mocked(api.fetchMatchRecord).mockResolvedValue({
      coverage: "ok",
      rows: tenRows(),
    });

    render();

    const section = await screen.findByRole("region", {
      name: "Запис матчу",
    });
    const tables = await waitFor(() => {
      const found = within(section).getAllByRole("table");
      expect(found).toHaveLength(2);
      return found;
    });
    for (const table of tables) {
      // Header row + five player rows.
      expect(within(table).getAllByRole("row")).toHaveLength(6);
    }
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
      expect(await within(section).findByText(heroName)).toBeInTheDocument();
    }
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
    await waitFor(() => expect(screen.getAllByRole("table")).toHaveLength(2));
  });
});
