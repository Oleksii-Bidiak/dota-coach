import { displayNameForKey } from "@dotacoach/core";
import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { ui } from "../i18n";
import {
  emptyAbilityMatrix,
  matchEffectsResponse,
} from "../test/effectsFixtures";
import { renderWithProviders } from "../test/renderWithProviders";
import { MatchEffectsView } from "./MatchEffectsView";

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  fetchMatchEffects: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(api.fetchMatchEffects).mockResolvedValue(
    matchEffectsResponse({ coverage: "no-parse" }),
  );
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
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      matchEffectsResponse({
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
      }),
    );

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

  it("renders the ability x hero matrix section ABOVE the declared-vs-actual section, each addressed by its own accessible name (07.1-01)", async () => {
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      matchEffectsResponse({
        matrix: emptyAbilityMatrix({
          rows: [
            {
              abilityKey: "drow_ranger_trueshot",
              // Hero 14 applies it to hero 31's ally block (07.1-06.2 Task 1).
              sourceHeroId: 14,
              cells: {
                self: {},
                ally: { "31": { count: 1, totalSeconds: 5 } },
                enemy: {},
              },
              totals: {
                self: { count: 0, totalSeconds: undefined },
                ally: { count: 1, totalSeconds: 5 },
                enemy: { count: 0, totalSeconds: undefined },
              },
            },
          ],
          heroIds: [14, 31],
          population: 1,
        }),
        // Hero 14 — the row's own caster — is the viewer (07.1-06.2 Task 3),
        // so the default «he applied it» direction shows the row above.
        roster: [
          { heroId: 14, isRadiant: true, isViewer: true },
          { heroId: 31, isRadiant: false, isViewer: false },
        ],
      }),
    );

    renderWithProviders(
      <MatchEffectsView steamAccountId={1088267496} matchId={8879735392} />,
    );

    // The exemplar was ADDED above the shipped table, never swapped for it —
    // both landmarks must be reachable, each by its own name.
    const matrixSection = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    const declaredSection = screen.getByRole("region", {
      name: "Ефекти: тривалості контролю, заявлено проти фактичного",
    });
    expect(matrixSection).toBeInTheDocument();
    expect(declaredSection).toBeInTheDocument();
    // Addressed by its human name (07.1-02, D-03) — never the raw key,
    // never a hardcoded name string (07.1-RESEARCH.md Trap 8).
    const abilityName = displayNameForKey("drow_ranger_trueshot");
    expect(abilityName).toBeDefined();
    expect(
      within(matrixSection).getAllByText(abilityName!).length,
    ).toBeGreaterThan(0);
    // Document order: the matrix section precedes the declared/actual one.
    expect(
      matrixSection.compareDocumentPosition(declaredSection) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
});
