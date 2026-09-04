import { heroName } from "@dotacoach/core";
import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { ui } from "../i18n";
import { renderWithProviders } from "../test/renderWithProviders";
import { EconomyCurveSection } from "./EconomyCurveSection";

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  fetchMatchRecord: vi.fn(),
}));

const STEAM_ID = 1088267496;
const MATCH_ID = 8978267656;

// Hero ids 1-10 through the REAL `heroName` lookup (`@dotacoach/core`) —
// `EconomyCurveSection` calls the same function, so the fixture's names must
// come from it too rather than an invented list that happens to diverge on
// ids 9-10 (Mirana/Morphling, not the "Lich"/"Lion" some sibling fixtures use
// for their OWN `row.heroName` field, which this component never reads).
const HERO_NAMES = Array.from({ length: 10 }, (_, i) => heroName(i + 1));

function tenRows(): api.MatchRecordRow[] {
  return HERO_NAMES.map((name, i) => ({
    heroId: i + 1,
    heroName: name,
    isRadiant: i < 5,
    steamAccountId: i === 0 ? STEAM_ID : 1000 + i,
    kills: i,
    deaths: i,
    assists: i,
    goldPerMinute: 400 + i * 10,
    experiencePerMinute: 450 + i * 10,
    lastHits: 100 + i,
    denies: i,
  }));
}

/** Only three of ten heroes carry a banked net-worth series — D-12's
 * "nobody is hidden" needs all ten present in the response regardless. */
function tenHeroSeries(withPoints: number[]): api.HeroSeries[] {
  return HERO_NAMES.map((_, i) => ({
    heroId: i + 1,
    isRadiant: i < 5,
    points: withPoints.includes(i + 1) ? [500, 620, 740] : undefined,
  }));
}

function response(
  overrides: {
    deaths?: api.EconomyDeathMarker[];
    purchases?: api.EconomyPurchaseMarker[];
  } = {},
): api.MatchRecordResponse {
  return {
    coverage: "ok",
    rows: tenRows(),
    curves: {
      netWorth: tenHeroSeries([1, 8, 9]),
      level: tenHeroSeries([1, 8]),
    },
    deaths: overrides.deaths ?? [],
    purchases: overrides.purchases ?? [],
  };
}

function render() {
  return renderWithProviders(
    <EconomyCurveSection steamAccountId={STEAM_ID} matchId={MATCH_ID} />,
  );
}

describe("EconomyCurveSection (Phase 7, D-13 — the economy tab)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows all ten hero names in the accessible text equivalent for both curves", async () => {
    vi.mocked(api.fetchMatchRecord).mockResolvedValue(response());

    render();

    await waitFor(() => {
      for (const heroName of HERO_NAMES) {
        expect(screen.getAllByText(heroName).length).toBeGreaterThan(0);
      }
    });
  });

  it("renders a dash, never a fabricated value, for a hero absent from a curve", async () => {
    vi.mocked(api.fetchMatchRecord).mockResolvedValue(response());

    render();

    const netWorthSummary = await screen.findByRole("group", {
      name: ui.uk.economyCurveSummaryLabel(ui.uk.economyNetWorthLabel),
    });
    // Hero 2 carries no net-worth series in this fixture (only 1, 8, 9 do).
    const axeRow = within(netWorthSummary)
      .getByText(HERO_NAMES[1]!)
      .closest("div");
    expect(axeRow).not.toBeNull();
    expect(within(axeRow!).getByText("—")).toBeInTheDocument();
  });

  it("renders the final banked value for a hero the curve DOES carry", async () => {
    vi.mocked(api.fetchMatchRecord).mockResolvedValue(response());

    render();

    const netWorthSummary = await screen.findByRole("group", {
      name: ui.uk.economyCurveSummaryLabel(ui.uk.economyNetWorthLabel),
    });
    // Hero 1 carries [500, 620, 740] — the last point is 740.
    const amRow = within(netWorthSummary)
      .getByText(HERO_NAMES[0]!)
      .closest("div");
    expect(within(amRow!).getByText("740")).toBeInTheDocument();
  });

  it("labels the second curve LEVEL in both locales — never a token the data does not carry", () => {
    // D-11 is amended (STATE.md ruling X, 2026-09-04): the second curve is
    // LEVEL, not XP. A label the data does not carry is the defect
    // `.claude/rules/analysis-quality.md` names.
    expect(ui.en.economyLevelLabel.toUpperCase()).not.toContain("XP");
    expect(ui.uk.economyLevelLabel.toUpperCase()).not.toContain("XP");
    expect(ui.en.economyLevelLabel).toBe("Level");
    expect(ui.uk.economyLevelLabel).toBe("Рівень");
  });

  it(
    "draws two markers at the SAME minute when the server says so, even though their clockSeconds " +
      "differ — the component obeys minuteIndex verbatim and never recomputes it from clockSeconds " +
      "(a renderer that divided would place the second marker at minute 16 and fail this test)",
    async () => {
      vi.mocked(api.fetchMatchRecord).mockResolvedValue(
        response({
          purchases: [
            {
              heroId: 1,
              clockSeconds: 460,
              minuteIndex: 7,
              item: "item_blink",
            },
            { heroId: 8, clockSeconds: 999, minuteIndex: 7, item: "item_bkb" },
          ],
        }),
      );

      render();

      const markers = await screen.findByRole("list", {
        name: ui.uk.economyMarkersLabel,
      });
      // Both lines carry "Хвилина 7" — the given field, not a recomputed one.
      const items = within(markers).getAllByRole("listitem");
      expect(items).toHaveLength(2);
      for (const item of items) {
        expect(item.textContent).toContain("Хвилина 7");
      }
      // The exact second still differs and is shown alongside the minute —
      // formatMatchClock(460) and formatMatchClock(999) are different clocks.
      expect(items[0]!.textContent).toContain("7:40");
      expect(items[1]!.textContent).toContain("16:39");
    },
  );

  it("shows the exact second in the marker's own line for a death at clockSeconds: 460 (minute 7)", async () => {
    vi.mocked(api.fetchMatchRecord).mockResolvedValue(
      response({
        deaths: [
          { heroId: 1, clockSeconds: 460, minuteIndex: 7, goldLost: 900 },
        ],
      }),
    );

    render();

    const markers = await screen.findByRole("list", {
      name: ui.uk.economyMarkersLabel,
    });
    const item = within(markers).getByRole("listitem");
    expect(item.textContent).toContain("Хвилина 7");
    expect(item.textContent).toContain("7:40");
    expect(item.textContent).toContain("900");
  });

  it("renders an error state when the request fails", async () => {
    vi.mocked(api.fetchMatchRecord).mockRejectedValue(new Error("boom"));

    render();

    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });

  it("renders a loading state while the query is pending", async () => {
    let resolve: (value: api.MatchRecordResponse) => void = () => {};
    vi.mocked(api.fetchMatchRecord).mockReturnValue(
      new Promise<api.MatchRecordResponse>((r) => {
        resolve = r;
      }),
    );

    render();

    expect(await screen.findByRole("status")).toBeInTheDocument();
    resolve(response());
    await waitFor(() =>
      expect(screen.getAllByText(HERO_NAMES[0]!).length).toBeGreaterThan(0),
    );
  });
});
