import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { LocaleProvider } from "../i18n";
import { renderWithProviders } from "../test/renderWithProviders";
import { MitigationSection } from "./MitigationSection";

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  fetchMatchMitigation: vi.fn(),
}));

const STEAM_ID = 1088267496;
const MATCH_ID = 8916184791;

function window_(
  over: Partial<api.MitigationWindow> = {},
): api.MitigationWindow {
  return {
    heroId: 14,
    heroName: "Pudge",
    ability: "antimage_spell_shield",
    fromSeconds: 605,
    toSeconds: 611,
    ...over,
  };
}

function render() {
  return renderWithProviders(
    <LocaleProvider>
      <MitigationSection steamAccountId={STEAM_ID} matchId={MATCH_ID} />
    </LocaleProvider>,
  );
}

describe("MitigationSection (Phase 7, 07-08)", () => {
  it("renders every protection window with hero, ability, from and to", async () => {
    vi.mocked(api.fetchMatchMitigation).mockResolvedValue({
      coverage: "ok",
      windows: [
        window_(),
        window_({
          heroId: 31,
          heroName: "Lich",
          ability: "lich_frost_shield",
          fromSeconds: 800,
          toSeconds: 804,
        }),
      ],
    });

    render();

    const section = await screen.findByRole("region", { name: /Мітигація/ });
    expect(within(section).getByText("Pudge")).toBeInTheDocument();
    expect(within(section).getByText("Lich")).toBeInTheDocument();
    expect(
      within(section).getByText("antimage_spell_shield"),
    ).toBeInTheDocument();
    expect(within(section).getByText("lich_frost_shield")).toBeInTheDocument();
    // fromSeconds/toSeconds render as a match clock, never a raw number.
    expect(within(section).getByText("10:05")).toBeInTheDocument();
    expect(within(section).getByText("10:11")).toBeInTheDocument();
  });

  it("shows exactly four columns — no amount column at any layer", async () => {
    vi.mocked(api.fetchMatchMitigation).mockResolvedValue({
      coverage: "ok",
      windows: [window_()],
    });

    render();

    const table = await screen.findByRole("table");
    const headers = within(table)
      .getAllByRole("columnheader")
      .map((header) => header.textContent);
    expect(headers).toHaveLength(4);
    for (const header of headers) {
      expect(header).not.toMatch(/обсяг|кількість шкоди|amount/i);
    }
  });

  it("names the named hole where the amount column would go, rather than guessing one", async () => {
    vi.mocked(api.fetchMatchMitigation).mockResolvedValue({
      coverage: "ok",
      windows: [window_()],
    });

    render();

    const section = await screen.findByRole("region", { name: /Мітигація/ });
    expect(within(section).getByText("Обсяг мітигації")).toBeInTheDocument();
    expect(
      within(section).getByText(/DOTA_COMBATLOG_PHYSICAL_DAMAGE_PREVENTED/),
    ).toBeInTheDocument();
    // No cell anywhere in the section renders a number labelled as a
    // mitigated amount — the hole's own note is prose, not a table cell.
    expect(within(section).queryByRole("cell", { name: /^\d+$/ })).toBeNull();
  });

  it("names the absent stream instead of rendering an empty table", async () => {
    vi.mocked(api.fetchMatchMitigation).mockResolvedValue({
      coverage: "no-modifier-stream",
      windows: [],
    });

    render();

    const section = await screen.findByRole("region", { name: /Мітигація/ });
    expect(
      within(section).getByText(/потік модифікаторів не забанковано/),
    ).toBeInTheDocument();
    expect(within(section).queryByRole("table")).not.toBeInTheDocument();
  });

  it("renders nothing at all while the query is loading", async () => {
    let resolve: (value: api.MatchMitigationResponse) => void = () => {};
    vi.mocked(api.fetchMatchMitigation).mockReturnValue(
      new Promise<api.MatchMitigationResponse>((r) => {
        resolve = r;
      }),
    );

    render();

    expect(screen.queryByRole("region", { name: /Мітигація/ })).toBeNull();
    resolve({ coverage: "ok", windows: [window_()] });
    await waitFor(() =>
      expect(screen.getByRole("region", { name: /Мітигація/ })).toBeDefined(),
    );
  });

  it("renders nothing when the request fails", async () => {
    vi.mocked(api.fetchMatchMitigation).mockRejectedValue(new Error("boom"));

    render();

    await waitFor(() =>
      expect(screen.queryByRole("region", { name: /Мітигація/ })).toBeNull(),
    );
  });
});
