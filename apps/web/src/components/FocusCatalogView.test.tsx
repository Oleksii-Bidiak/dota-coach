import type { ChosenFocus, FocusCatalogView } from "@dotacoach/core";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { LocaleProvider } from "../i18n";
import { renderWithProviders } from "../test/renderWithProviders";
import { FocusCatalog } from "./FocusCatalogView";

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  fetchFocusCatalog: vi.fn(),
  chooseFocus: vi.fn(),
}));

const STEAM_ID = 1088267496;

const deathsGoal = {
  text: "У 6 іграх із 10 — завершувати гру щонайбільше з 6 смертями. Ціль із твоїх останніх 15 ігор.",
  metricId: "deaths",
  comparator: "<=" as const,
  target: 6,
  basis: { games: 15, achievedShare: 0.4 },
};

const catalog = (over: Partial<FocusCatalogView> = {}): FocusCatalogView => ({
  steamAccountId: STEAM_ID,
  role: "pos1",
  historyGames: 20,
  active: [],
  offers: [
    { metricId: "deaths", goal: deathsGoal },
    {
      metricId: "laningDeaths",
      unavailable: {
        reason: "not-enough-games",
        games: 3,
        needed: 8,
        text: "смерті до 10:00: даних є у 3 ігор з потрібних 8.",
      },
    },
  ],
  ...over,
});

const chosen = (): ChosenFocus => ({
  ...deathsGoal,
  chosenAt: "2026-07-29T10:00:00.000Z",
});

const renderCatalog = () =>
  renderWithProviders(
    <LocaleProvider>
      <FocusCatalog steamAccountId={STEAM_ID} />
    </LocaleProvider>,
  );

beforeEach(() => {
  vi.mocked(api.fetchFocusCatalog).mockResolvedValue(catalog());
  vi.mocked(api.chooseFocus).mockResolvedValue({
    active: [chosen()],
    replaced: [],
  });
});

describe("FocusCatalog — query states", () => {
  it("announces the wait while the catalog loads", async () => {
    let release: ((view: FocusCatalogView) => void) | undefined;
    vi.mocked(api.fetchFocusCatalog).mockReturnValue(
      new Promise((resolve) => {
        release = resolve;
      }),
    );
    renderCatalog();

    expect(screen.getByRole("status")).toHaveTextContent(
      /Дивлюсь на твої останні ігри/,
    );
    release?.(catalog());
    await screen.findByText(deathsGoal.text);
  });

  it("shows an error instead of an empty list when the catalog fails", async () => {
    vi.mocked(api.fetchFocusCatalog).mockRejectedValue(new Error("boom"));
    renderCatalog();
    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });
});

describe("FocusCatalog — the offers", () => {
  it("renders the goal sentence exactly as the server phrased it", async () => {
    renderCatalog();
    // The sample size is part of that sentence; a screen that rebuilt the text
    // could drop it, which is why the screen never builds one.
    expect(await screen.findByText(deathsGoal.text)).toBeInTheDocument();
  });

  it("lists a goal it cannot offer yet, with the reason", async () => {
    renderCatalog();
    expect(
      await screen.findByText(/даних є у 3 ігор з потрібних 8/),
    ).toBeInTheDocument();
    // Listed, not hidden — and with no way to take it.
    const section = screen.getByRole("region", { name: "Каталог фокусів" });
    expect(within(section).getAllByRole("button")).toHaveLength(1);
  });

  it("explains why nothing is offered when the role never resolved", async () => {
    vi.mocked(api.fetchFocusCatalog).mockResolvedValue(
      catalog({ role: undefined, offers: [] }),
    );
    renderCatalog();
    expect(
      await screen.findByText(/Позицію не вдалося визначити/),
    ).toBeInTheDocument();
  });
});

describe("FocusCatalog — choosing", () => {
  it("sends only the metric, never a target", async () => {
    renderCatalog();
    await userEvent.click(
      await screen.findByRole("button", { name: "Зробити моїм фокусом" }),
    );
    expect(api.chooseFocus).toHaveBeenCalledWith(STEAM_ID, "deaths", "uk");
  });

  it("marks the active goal and stops offering it again", async () => {
    vi.mocked(api.fetchFocusCatalog).mockResolvedValue(
      catalog({ active: [chosen()] }),
    );
    renderCatalog();
    expect(await screen.findByText("Твій поточний фокус")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Зробити моїм фокусом" }),
    ).toBeNull();
  });

  it("surfaces a refusal rather than pretending the goal was set", async () => {
    vi.mocked(api.chooseFocus).mockRejectedValue(new Error("nope"));
    renderCatalog();
    await userEvent.click(
      await screen.findByRole("button", { name: "Зробити моїм фокусом" }),
    );
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
  });
});
