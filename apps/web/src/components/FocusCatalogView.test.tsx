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

const gpmGoal = {
  text: "У 6 іграх із 10 — тримати щонайменше 480 золота за хвилину. Ціль із твоїх останніх 15 ігор.",
  metricId: "gpm",
  comparator: ">=" as const,
  target: 480,
  basis: { games: 15, achievedShare: 0.4 },
};

/** Groups since SPEC-0071 §A: browse-only entries carry no `offer` at all. */
const catalog = (over: Partial<FocusCatalogView> = {}): FocusCatalogView => ({
  steamAccountId: STEAM_ID,
  role: "pos1",
  historyGames: 20,
  active: [],
  groups: [
    {
      groupId: "general",
      entries: [
        {
          metricId: "deaths",
          description: "Чому смерті важливі всім.",
          offer: { metricId: "deaths", goal: deathsGoal },
        },
        {
          metricId: "laningDeaths",
          description: "Чому лінія важлива всім.",
          offer: {
            metricId: "laningDeaths",
            unavailable: {
              reason: "not-enough-games",
              games: 3,
              needed: 8,
              text: "смерті до 10:00: даних є у 3 ігор з потрібних 8.",
            },
          },
        },
      ],
    },
    {
      groupId: "pos1",
      entries: [
        {
          metricId: "gpm",
          description: "Чому GPM важливий керрі.",
          offer: { metricId: "gpm", goal: gpmGoal },
        },
      ],
    },
    {
      groupId: "pos4",
      entries: [
        {
          metricId: "killParticipation",
          description: "Чому участь важлива четвірці.",
        },
      ],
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
    // Listed, not hidden — and with no way to take it. Two buttons: deaths
    // (general) and gpm (own group); the unavailable and browse-only entries
    // offer none.
    const section = screen.getByRole("region", { name: "Каталог фокусів" });
    expect(within(section).getAllByRole("button")).toHaveLength(2);
  });

  it("renders every group with its curated description (SPEC-0071 §A)", async () => {
    renderCatalog();
    // A browse-only group: heading + description, and structurally no button.
    const pos4 = await screen.findByRole("region", {
      name: "Позиція 4 · саппорт",
    });
    expect(
      within(pos4).getByText("Чому участь важлива четвірці."),
    ).toBeInTheDocument();
    expect(within(pos4).queryAllByRole("button")).toHaveLength(0);
    // The player's own group is marked.
    const pos1 = screen.getByRole("region", { name: "Позиція 1 · керрі" });
    expect(within(pos1).getByText("твоя позиція")).toBeInTheDocument();
  });

  it("keeps the groups browsable when the role never resolved", async () => {
    // SPEC-0071 §A: the reason renders ABOVE the browse-only groups — no
    // longer instead of them.
    vi.mocked(api.fetchFocusCatalog).mockResolvedValue(
      catalog({
        role: undefined,
        groups: [
          {
            groupId: "pos4",
            entries: [
              {
                metricId: "killParticipation",
                description: "Чому участь важлива четвірці.",
              },
            ],
          },
        ],
      }),
    );
    renderCatalog();
    expect(
      await screen.findByText(/Позицію не вдалося визначити/),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Чому участь важлива четвірці."),
    ).toBeInTheDocument();
    const section = screen.getByRole("region", { name: "Каталог фокусів" });
    expect(within(section).queryAllByRole("button")).toHaveLength(0);
  });
});

describe("FocusCatalog — choosing", () => {
  it("sends only the metric, never a target", async () => {
    renderCatalog();
    const general = await screen.findByRole("region", {
      name: "Загальні цілі",
    });
    await userEvent.click(
      within(general).getByRole("button", { name: "Зробити моїм фокусом" }),
    );
    expect(api.chooseFocus).toHaveBeenCalledWith(STEAM_ID, "deaths", "uk");
  });

  it("marks the active goal and stops offering it again", async () => {
    vi.mocked(api.fetchFocusCatalog).mockResolvedValue(
      catalog({ active: [chosen()] }),
    );
    renderCatalog();
    expect(await screen.findByText("Твій поточний фокус")).toBeInTheDocument();
    // The other groups' goals stay offerable; the ACTIVE one does not.
    const general = screen.getByRole("region", { name: "Загальні цілі" });
    expect(
      within(general).queryByRole("button", { name: "Зробити моїм фокусом" }),
    ).toBeNull();
  });

  it("surfaces a refusal rather than pretending the goal was set", async () => {
    vi.mocked(api.chooseFocus).mockRejectedValue(new Error("nope"));
    renderCatalog();
    const general = await screen.findByRole("region", {
      name: "Загальні цілі",
    });
    await userEvent.click(
      within(general).getByRole("button", { name: "Зробити моїм фокусом" }),
    );
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
  });
});
