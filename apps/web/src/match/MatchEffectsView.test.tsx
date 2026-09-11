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

  it("no longer renders the declared-vs-actual section at all (founder, 2026-09-10)", async () => {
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

    await screen.findByRole("region", { name: "Подробиці про ефекти" });
    // «Ефекти: тривалості контролю, заявлено проти фактичного» — «я раніше
    // просив прибрати це». The entries are still in the response and
    // `EffectsSection` is still a component; it is simply not mounted on
    // this view any more, so reviving it is one line and nothing else that
    // reads `entries` breaks.
    expect(
      screen.queryByRole("region", {
        name: "Ефекти: тривалості контролю, заявлено проти фактичного",
      }),
    ).not.toBeInTheDocument();
  });

  it("renders the ability x hero matrix section, addressed by its own accessible name (07.1-01)", async () => {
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

    // 07.1-01 added the exemplar ABOVE the shipped declared-vs-actual table
    // and this test asserted both landmarks plus their document order. The
    // second landmark is gone (founder, 2026-09-10), so what survives is the
    // half that was always the point: the matrix is a named landmark of its
    // own and it renders the row by its HUMAN name.
    const matrixSection = await screen.findByRole("region", {
      name: ui.uk.abilityMatrixHeading,
    });
    // Addressed by its human name (07.1-02, D-03) — never the raw key,
    // never a hardcoded name string (07.1-RESEARCH.md Trap 8).
    const abilityName = displayNameForKey("drow_ranger_trueshot");
    expect(abilityName).toBeDefined();
    expect(
      within(matrixSection).getAllByText(abilityName!).length,
    ).toBeGreaterThan(0);
  });
});
