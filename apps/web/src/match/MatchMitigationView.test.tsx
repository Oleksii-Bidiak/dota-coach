import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { renderWithProviders } from "../test/renderWithProviders";
import { MatchMitigationView } from "./MatchMitigationView";

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  fetchMatchMitigation: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(api.fetchMatchMitigation).mockResolvedValue({
    coverage: "no-parse",
    windows: [],
  });
});

describe("MatchMitigationView (Phase 7, 07-08)", () => {
  it("is its own named landmark", async () => {
    renderWithProviders(
      <MatchMitigationView steamAccountId={1088267496} matchId={8879735392} />,
    );
    expect(
      await screen.findByRole("region", { name: "Подробиці про мітигацію" }),
    ).toBeInTheDocument();
  });

  it("renders the protection-windows table once the query succeeds", async () => {
    vi.mocked(api.fetchMatchMitigation).mockResolvedValue({
      coverage: "ok",
      windows: [
        {
          heroId: 14,
          heroName: "Pudge",
          ability: "antimage_spell_shield",
          fromSeconds: 605,
          toSeconds: 611,
        },
      ],
    });

    renderWithProviders(
      <MatchMitigationView steamAccountId={1088267496} matchId={8879735392} />,
    );

    const section = await screen.findByRole("region", {
      name: "Мітигація: вікна захисту",
    });
    expect(within(section).getByText("Pudge")).toBeInTheDocument();
  });
});
