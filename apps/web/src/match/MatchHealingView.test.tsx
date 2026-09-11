import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { renderWithProviders } from "../test/renderWithProviders";
import { MatchHealingView } from "./MatchHealingView";

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  fetchMatchHealing: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(api.fetchMatchHealing).mockResolvedValue({
    coverage: "no-parse",
    heroes: [],
    unattributed: [],
    events: 0,
  });
});

describe("MatchHealingView (Phase 7, 07-08)", () => {
  it("is its own named landmark", async () => {
    renderWithProviders(
      <MatchHealingView steamAccountId={1088267496} matchId={8879735392} />,
    );
    expect(
      await screen.findByRole("region", { name: "Подробиці про лікування" }),
    ).toBeInTheDocument();
  });

  it("renders the healing table once the query succeeds", async () => {
    vi.mocked(api.fetchMatchHealing).mockResolvedValue({
      coverage: "ok",
      heroes: [
        {
          heroId: 5,
          heroName: "Crystal Maiden",
          isRadiant: true,
          healingReceived: 1200,
          healingGiven: 4300,
          receivedFromRegen: 200,
          receivedFromLifesteal: 0,
        },
      ],
      unattributed: [],
      events: 500,
    });

    renderWithProviders(
      <MatchHealingView steamAccountId={1088267496} matchId={8879735392} />,
    );

    const section = await screen.findByRole("region", {
      name: "Лікування: усі десятеро",
    });
    expect(within(section).getByText("Crystal Maiden")).toBeInTheDocument();
  });
});
