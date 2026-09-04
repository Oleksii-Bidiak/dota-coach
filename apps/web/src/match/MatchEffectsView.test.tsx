import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { renderWithProviders } from "../test/renderWithProviders";
import { MatchEffectsView } from "./MatchEffectsView";

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  fetchMatchEffects: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(api.fetchMatchEffects).mockResolvedValue({
    coverage: "no-parse",
    entries: [],
  });
});

describe("MatchEffectsView (Phase 7, 07-08)", () => {
  it("is its own named landmark", async () => {
    renderWithProviders(
      <MatchEffectsView steamAccountId={1088267496} matchId={8879735392} />,
    );
    expect(
      await screen.findByRole("region", { name: "Подробиці про ефекти" }),
    ).toBeInTheDocument();
  });

  it("renders the control-duration table and the criterion-5 label once the query succeeds", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue({
      coverage: "ok",
      entries: [
        {
          sourceHeroId: 14,
          bearerHeroId: 31,
          kind: "stun",
          declaredSeconds: 2.5,
          actualSeconds: 2.4,
          purgedSeconds: undefined,
          unverified: true,
        },
      ],
    });

    renderWithProviders(
      <MatchEffectsView steamAccountId={1088267496} matchId={8879735392} />,
    );

    const section = await screen.findByRole("region", {
      name: "Ефекти: тривалості контролю, заявлено проти фактичного",
    });
    expect(within(section).getByText("Pudge")).toBeInTheDocument();
    expect(
      within(section).getByText("Суддя тривалості контролю"),
    ).toBeInTheDocument();
  });
});
