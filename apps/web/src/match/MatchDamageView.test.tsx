import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { renderWithProviders } from "../test/renderWithProviders";
import { MatchDamageView } from "./MatchDamageView";
import { emptyDamageMatrix } from "../test/damageFixtures";

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  fetchMatchDamage: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(api.fetchMatchDamage).mockResolvedValue({
    coverage: "no-parse",
    heroes: [],
    unattributed: [],
    events: 0,    matrix: emptyDamageMatrix(),
  });
});

describe("MatchDamageView (SPEC-0061, renamed from MatchBreakdownView by 01.5-06)", () => {
  it("is its own named landmark", async () => {
    // Every view is addressable by a screen reader on its own terms. This one
    // reached review without a landmark, which is how its dictionary entry
    // ended up orphaned.
    renderWithProviders(
      <MatchDamageView steamAccountId={1088267496} matchId={8879735392} />,
    );
    expect(
      await screen.findByRole("region", { name: "Подробиці про шкоду" }),
    ).toBeInTheDocument();
  });

  it("keeps the damage type as a named hole, never as a guess", async () => {
    // `damageCategory` holds 382 distinct values and neither enum was decoded;
    // SPEC-0056 closed on «не називати». So the column exists and says so — a
    // guess at physical/magical/pure is a plausible invented fact, and those
    // are the ones that destroy trust.
    renderWithProviders(
      <MatchDamageView steamAccountId={1088267496} matchId={8879735392} />,
    );
    const section = await screen.findByRole("region", {
      name: "Подробиці про шкоду",
    });
    expect(within(section).getByText("Тип шкоди")).toBeInTheDocument();
    expect(within(section).getByText("<не названо>")).toBeInTheDocument();
  });
});
