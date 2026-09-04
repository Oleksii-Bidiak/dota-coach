import { heroName } from "@dotacoach/core";
import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { ui } from "../i18n";
import { renderWithProviders } from "../test/renderWithProviders";
import { ItemisationTimelineSection } from "./ItemisationTimelineSection";

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  fetchMatchRecord: vi.fn(),
}));

const STEAM_ID = 1088267496;
const MATCH_ID = 8978267656;

// Hero ids 1-10 through the REAL `heroName` lookup (`@dotacoach/core`) —
// `ItemisationTimelineSection` calls the same function for its row labels,
// so the fixture's expectations must come from it too.
const HERO_NAMES = Array.from({ length: 10 }, (_, i) => heroName(i + 1));

function tenScoreboardRows(): api.MatchRecordRow[] {
  return HERO_NAMES.map((name, i) => ({
    heroId: i + 1,
    heroName: name,
    isRadiant: i < 5,
    steamAccountId: i === 0 ? STEAM_ID : 1000 + i,
    kills: 0,
    deaths: 0,
    assists: 0,
    goldPerMinute: 0,
    experiencePerMinute: 0,
    lastHits: 0,
    denies: 0,
  }));
}

function purchase(
  item: string,
  itemName: string,
  clockSeconds: number,
): api.ItemisationPurchaseResponse {
  return { item, itemName, clockSeconds };
}

function timelineRow(
  heroId: number,
  over: Partial<api.ItemisationTimelineRow> = {},
): api.ItemisationTimelineRow {
  return { heroId, isRadiant: heroId <= 5, purchases: [], ...over };
}

function render(itemisation: api.ItemisationTimelineResponse) {
  vi.mocked(api.fetchMatchRecord).mockResolvedValue({
    coverage: "ok",
    rows: tenScoreboardRows(),
    itemisation,
  });
  return renderWithProviders(
    <ItemisationTimelineSection steamAccountId={STEAM_ID} matchId={MATCH_ID} />,
  );
}

describe("ItemisationTimelineSection (Phase 7, D-09 — the shared-axis timeline)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders all ten hero names as row labels", async () => {
    const rows = Array.from({ length: 10 }, (_, i) => timelineRow(i + 1));
    render({ axis: { fromSeconds: 0, toSeconds: 2000 }, rows });

    for (const hero of HERO_NAMES) {
      expect(
        await screen.findByRole("group", { name: hero }),
      ).toBeInTheDocument();
    }
  });

  it(
    "positions the same second at the same fraction of the shared axis across two rows with " +
      "different purchase spans — the shared-axis property, pinned by behaviour",
    async () => {
      const rows = [
        timelineRow(1, {
          purchases: [
            purchase("item_tango", "Tango", 60),
            purchase("item_boots", "Boots of Speed", 120),
          ],
        }),
        timelineRow(6, {
          purchases: [
            purchase("item_ward_observer", "Observer Ward", 60),
            purchase("item_gem", "Gem of True Sight", 1800),
          ],
        }),
        ...Array.from({ length: 8 }, (_, i) => {
          const heroId = i < 4 ? i + 2 : i + 3;
          return timelineRow(heroId);
        }),
      ];
      render({ axis: { fromSeconds: 0, toSeconds: 1800 }, rows });

      const tango = await screen.findByRole("button", {
        name: ui.uk.itemisationPurchaseLabel("Tango", "1:00"),
      });
      const observerWard = await screen.findByRole("button", {
        name: ui.uk.itemisationPurchaseLabel("Observer Ward", "1:00"),
      });
      // Two rows with DIFFERENT total spans (60s..120s vs 60s..1800s), but
      // BOTH purchases at second 60 sit at the same fraction of the ONE
      // shared axis — a per-row normalisation would render this differently.
      expect(tango.style.left).toBe(observerWard.style.left);

      const boots = screen.getByRole("button", {
        name: ui.uk.itemisationPurchaseLabel("Boots of Speed", "2:00"),
      });
      expect(boots.style.left).not.toBe(tango.style.left);
    },
  );

  it(
    "asserts each purchase is reachable by getByRole with an accessible name carrying both the " +
      "item's display name and its timestamp",
    async () => {
      const rows = [
        timelineRow(1, {
          purchases: [purchase("item_blink", "Blink Dagger", 460)],
        }),
        ...Array.from({ length: 9 }, (_, i) => timelineRow(i + 2)),
      ];
      render({ axis: { fromSeconds: 0, toSeconds: 2000 }, rows });

      const button = await screen.findByRole("button", {
        name: ui.uk.itemisationPurchaseLabel("Blink Dagger", "7:40"),
      });
      expect(button.tagName).toBe("BUTTON");
    },
  );

  it(
    "renders a pre-horn purchase (clockSeconds: -35) at a different position from a 0s purchase, " +
      "with a label naming the negative time",
    async () => {
      const rows = [
        timelineRow(1, {
          purchases: [
            purchase("item_tango", "Tango", -35),
            purchase("item_boots", "Boots of Speed", 0),
          ],
        }),
        ...Array.from({ length: 9 }, (_, i) => timelineRow(i + 2)),
      ];
      render({ axis: { fromSeconds: -35, toSeconds: 1800 }, rows });

      const preHorn = await screen.findByRole("button", {
        name: ui.uk.itemisationPurchaseLabel("Tango", "-0:35"),
      });
      const atHorn = screen.getByRole("button", {
        name: ui.uk.itemisationPurchaseLabel("Boots of Speed", "0:00"),
      });
      expect(preHorn.style.left).not.toBe(atHorn.style.left);
    },
  );

  it("renders an error state when the request fails", async () => {
    vi.mocked(api.fetchMatchRecord).mockRejectedValue(new Error("boom"));

    renderWithProviders(
      <ItemisationTimelineSection
        steamAccountId={STEAM_ID}
        matchId={MATCH_ID}
      />,
    );

    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });

  it("renders a loading state while the query is pending", async () => {
    vi.mocked(api.fetchMatchRecord).mockReturnValue(new Promise(() => {}));

    renderWithProviders(
      <ItemisationTimelineSection
        steamAccountId={STEAM_ID}
        matchId={MATCH_ID}
      />,
    );

    expect(await screen.findByRole("status")).toBeInTheDocument();
  });
});
