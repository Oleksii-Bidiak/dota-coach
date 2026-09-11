import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "./api";
import { App } from "./App";
import { ui } from "./i18n";
import {
  emptyAbilityMatrix,
  matchEffectsResponse,
} from "./test/effectsFixtures";
import { renderWithProviders } from "./test/renderWithProviders";
import { emptyDamageMatrix } from "./test/damageFixtures";
import { emptyHealMatrix } from "./test/healingFixtures";

// Same boundary the other App test mocks: these are App's contract, and
// mocking `fetch` instead would drag URL shapes into assertions about routing.
vi.mock("./api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./api")>()),
  fetchRecentMatches: vi.fn(),
  requestReport: vi.fn(),
  fetchProgress: vi.fn(),
  requestPeriodReport: vi.fn(),
  exchangeSteamCode: vi.fn(),
  fetchFocusCatalog: vi.fn(),
  fetchMetricsTable: vi.fn(),
  fetchMatchDamage: vi.fn(),
  fetchMatchRecord: vi.fn(),
  fetchTeamLayer: vi.fn(),
  fetchRoom: vi.fn(),
  fetchRoomDamage: vi.fn(),
  fetchMatchHealing: vi.fn(),
  fetchMatchEffects: vi.fn(),
}));

function signedIn(): void {
  localStorage.setItem(
    "dotacoach.session",
    JSON.stringify({
      token: "tok",
      steamAccountId: 1088267496,
      verifiedAt: new Date().toISOString(),
    }),
  );
}

beforeEach(() => {
  // Call history, not implementations — every mock is re-armed just below.
  // Without this an assertion that something was NOT called can pass or fail
  // depending on which test ran first.
  vi.clearAllMocks();
  localStorage.clear();
  window.location.hash = "";
  vi.mocked(api.fetchRecentMatches).mockResolvedValue({
    matches: [],
    source: "live",
  });
  vi.mocked(api.fetchTeamLayer).mockResolvedValue({ coverage: "no-match" });
  vi.mocked(api.fetchProgress).mockRejectedValue(new Error("not under test"));
  vi.mocked(api.exchangeSteamCode).mockRejectedValue(new Error("spent"));
  vi.mocked(api.fetchFocusCatalog).mockResolvedValue({
    steamAccountId: 1088267496,
    role: "pos1",
    historyGames: 20,
    active: [],
    groups: [],
  });
  vi.mocked(api.fetchMetricsTable).mockResolvedValue({
    steamAccountId: 1088267496,
    rows: [],
  });
});

describe("routing (SPEC-0016 §A)", () => {
  it("serves the curriculum at #/learn and suppresses the match picker", async () => {
    // Signed in on purpose: the picker must be gone because of the ROUTE, not
    // because there is no account.
    signedIn();
    window.location.hash = "#/learn";
    renderWithProviders(<App />);

    expect(
      await screen.findByRole("region", { name: "Знання гри" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Вибір матчу" })).toBeNull();
    expect(api.fetchRecentMatches).not.toHaveBeenCalled();
  });

  it.each(["#admin", "#/admin"])(
    "reaches the operator console at %s",
    async (hash) => {
      // The legacy spelling is in SPEC-0011, the RUNBOOK and a bookmark.
      window.location.hash = hash;
      renderWithProviders(<App />);
      expect(
        await screen.findByRole("heading", { name: /оператор/ }),
      ).toBeInTheDocument();
    },
  );

  it("treats a Steam sign-in code as the app and still exchanges it", async () => {
    // The fragment is a credential transport. A 404 here would land in the
    // middle of a successful sign-in.
    window.location.hash = "#code=abc123";
    renderWithProviders(<App />);

    await waitFor(() =>
      expect(api.exchangeSteamCode).toHaveBeenCalledWith("abc123"),
    );
    expect(screen.queryByRole("region", { name: "Знання гри" })).toBeNull();
  });

  it("renders the default surface for an unrecognised fragment — no 404", async () => {
    window.location.hash = "#nonsense";
    renderWithProviders(<App />);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Вхід і матчі" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Знання гри" })).toBeNull();
  });

  it("follows a hash change WITHOUT a reload", async () => {
    renderWithProviders(<App />);
    expect(
      await screen.findByRole("heading", { level: 1, name: "Вхід і матчі" }),
    ).toBeInTheDocument();

    window.location.hash = "#/learn";

    expect(
      await screen.findByRole("region", { name: "Знання гри" }),
    ).toBeInTheDocument();
  });

  it("lets a signed-OUT visitor answer a question end to end", async () => {
    // The whole premise of SPEC-0016: since SPEC-0014 a signed-out visitor saw
    // a sign-in button and nothing else.
    window.location.hash = "#/learn/towers";
    renderWithProviders(<App />);

    const question = await screen.findByRole("group", {
      name: /Ти атакуєш ворожого героя/,
    });
    expect(question).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole("radio", { name: "Переключиться на тебе" }),
    );
    expect(screen.getByRole("status")).toHaveTextContent("Правильно");
  });
});

describe("the focus catalog (SPEC-0017 §G, folded in by SPEC-0060)", () => {
  it("serves the catalog at #/progress for a signed-in player", async () => {
    signedIn();
    window.location.hash = "#/progress";
    renderWithProviders(<App />);

    expect(
      await screen.findByRole("region", { name: "Каталог фокусів" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Вибір матчу" })).toBeNull();
  });

  it("lands the old #/focus bookmark on the surface that now contains it", async () => {
    // A resolution, not a redirect: the URL that named the catalog still finds
    // it, and no history entry is spent saying so.
    signedIn();
    window.location.hash = "#/focus";
    renderWithProviders(<App />);

    expect(
      await screen.findByRole("region", { name: "Каталог фокусів" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: "Прогрес і фокус" }),
    ).toBeInTheDocument();
  });

  it("tells a signed-out visitor WHY the screen is empty", async () => {
    // The curriculum is the screen that works signed out; a goal cannot be,
    // because there is nothing to measure it against (SPEC-0017 §G).
    window.location.hash = "#/progress";
    renderWithProviders(<App />);

    expect(await screen.findByText(/Увійди через Steam/)).toBeInTheDocument();
    expect(api.fetchFocusCatalog).not.toHaveBeenCalled();
  });
});

describe("the surface navigation (SPEC-0060)", () => {
  it("offers all three surfaces to a signed-OUT visitor", async () => {
    // Deliberately constant. A nav that appears and disappears with a session
    // teaches a visitor that the product changes shape; each surface explains
    // its own signed-out state instead.
    renderWithProviders(<App />);
    const nav = await screen.findByRole("navigation", {
      name: "Розділи застосунку",
    });

    expect(
      within(nav).getByRole("link", { name: "Вхід і матчі" }),
    ).toHaveAttribute("href", "#/");
    expect(
      within(nav).getByRole("link", { name: "Прогрес і фокус" }),
    ).toHaveAttribute("href", "#/progress");
    expect(within(nav).getByRole("link", { name: "Підписка" })).toHaveAttribute(
      "href",
      "#/subscription",
    );
  });

  it("keeps the curriculum a rail link rather than a surface", async () => {
    window.location.hash = "#/learn";
    renderWithProviders(<App />);

    expect(
      await screen.findByRole("region", { name: "Знання гри" }),
    ).toBeInTheDocument();
    // On a page that is not a surface, nothing in the surface row is current —
    // highlighting one would be a lie about where you are.
    expect(screen.queryAllByRole("link", { current: "page" })).toHaveLength(0);
    expect(screen.getAllByRole("navigation")).toHaveLength(1);
  });

  it("serves a room link to a signed-out guest as an addressed page (SPEC-0073)", async () => {
    // No signedIn() on purpose: the token is the credential, and the rail
    // must render its constant signed-out shape with nothing marked current.
    window.location.hash = `#/room/${"a".repeat(43)}`;
    vi.mocked(api.fetchRoom).mockResolvedValue({ matchId: 42, attached: [] });
    vi.mocked(api.fetchRoomDamage).mockResolvedValue({
      coverage: "no-parse",
      heroes: [],
      unattributed: [],
      events: 0,
      matrix: emptyDamageMatrix(),
    });
    renderWithProviders(<App />);

    expect(
      await screen.findByRole("region", { name: "Розбори гравців" }),
    ).toBeInTheDocument();
    expect(screen.queryAllByRole("link", { current: "page" })).toHaveLength(0);
    expect(screen.getAllByRole("navigation")).toHaveLength(1);
    expect(api.fetchRecentMatches).not.toHaveBeenCalled();
  });

  it("the matches surface carries the canonical header and keeps its shipped features (SPEC-0075)", async () => {
    signedIn();
    vi.mocked(api.fetchRecentMatches).mockResolvedValue({
      matches: [
        {
          matchId: 8879735392,
          heroId: 42,
          won: false,
          durationSeconds: 2700,
          startDateTime: 1751500000,
          kills: 8,
          deaths: 9,
          assists: 10,
        },
      ],
      source: "live",
    });
    renderWithProviders(<App />);

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Матчі, які застосунок бачить",
      }),
    ).toBeInTheDocument();
    // A match row is a LINK — middle-click and copy work (SPEC-0075).
    const picker = await screen.findByRole("region", { name: "Вибір матчу" });
    const rows = within(picker).getAllByRole("link");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toHaveAttribute("href", "#/match/8879735392/report");
    // Decision 2: the ports must not lose shipped features — the SPEC-0018
    // story textarea and the account panel survive the canonical layout.
    expect(within(picker).getByLabelText(/Як тобі ця гра/)).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "Твій акаунт" }),
    ).toBeInTheDocument();
    // SPEC-0076: a live list carries no stored-window note.
    expect(within(picker).queryByText(/збережене вікно/)).toBeNull();
  });

  it("names the stored window honestly when the list came from cache (SPEC-0076)", async () => {
    signedIn();
    vi.mocked(api.fetchRecentMatches).mockResolvedValue({
      matches: [
        {
          matchId: 8879735392,
          heroId: 42,
          won: false,
          durationSeconds: 2700,
          startDateTime: 1751500000,
          kills: 8,
          deaths: 9,
          assists: 10,
        },
      ],
      source: "cache",
    });
    renderWithProviders(<App />);

    const picker = await screen.findByRole("region", { name: "Вибір матчу" });
    // An information note, not an error state: the list itself still renders.
    expect(
      within(picker).getByText(
        "Джерело матчів зараз недоступне — показую збережене вікно.",
      ),
    ).toBeInTheDocument();
    expect(within(picker).getAllByRole("link")).toHaveLength(1);
  });

  it("signed out, the matches surface names the main state with the canonical hierarchy", async () => {
    renderWithProviders(<App />);
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Спершу — вхід через Steam",
      }),
    ).toBeInTheDocument();
    expect(api.fetchRecentMatches).not.toHaveBeenCalled();
  });

  it("the progress surface leads with the focus hero when a goal is chosen (SPEC-0075)", async () => {
    signedIn();
    window.location.hash = "#/progress";
    vi.mocked(api.fetchFocusCatalog).mockResolvedValue({
      steamAccountId: 1088267496,
      role: "pos1",
      historyGames: 20,
      active: [
        {
          text: "Щонайбільше 6 смертей за гру",
          metricId: "deaths",
          comparator: "<=" as const,
          target: 6,
          chosenAt: "2026-08-18T00:00:00Z",
          basis: { games: 15, achievedShare: 0.6 },
        },
      ],
      groups: [],
    });
    renderWithProviders(<App />);

    const hero = await screen.findByRole("region", { name: "Активний фокус" });
    expect(
      within(hero).getByText("Щонайбільше 6 смертей за гру"),
    ).toBeInTheDocument();
    expect(within(hero).getByText("deaths · <= 6 · n=15")).toBeInTheDocument();
  });

  it("shows the subscription surface without inventing a plan", async () => {
    window.location.hash = "#/subscription";
    renderWithProviders(<App />);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Підписка" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Підписки ще немає/)).toBeInTheDocument();
  });
});

describe("the match page (SPEC-0060)", () => {
  const REPORT = {
    report: {
      matchId: 8879735392,
      role: "pos1" as const,
      bracket: "archon" as const,
      narrative: "Наратив.",
      narrativeSource: "template" as const,
      insights: [],
    },
    stored: true,
  };

  it("serves a match at its own address, with a view row", async () => {
    signedIn();
    vi.mocked(api.requestReport).mockResolvedValue(REPORT);
    window.location.hash = "#/match/8879735392";
    renderWithProviders(<App />);

    expect(
      await screen.findByRole("region", { name: "Звіт коуча" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("navigation", { name: "Ракурси матчу" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Звіт", current: "page" }),
    ).toBeInTheDocument();
  });

  it("resolves an unknown view to the report — the no-404 rule, one level down", async () => {
    signedIn();
    vi.mocked(api.requestReport).mockResolvedValue(REPORT);
    window.location.hash = "#/match/8879735392/nonsense";
    renderWithProviders(<App />);

    expect(
      await screen.findByRole("region", { name: "Звіт коуча" }),
    ).toBeInTheDocument();
  });

  it("serves each of the views at its own address (SPEC-0061; frames died with SPEC-0072; Лікування/Ефекти added by 07-08; Мітигація retired by 07.1-05)", async () => {
    // `routing.test.ts` proves the URL grammar; this proves the page actually
    // renders the view that grammar names. Between them there was a gap wide
    // enough to ship a view row whose entries all showed the report.
    signedIn();
    vi.mocked(api.requestReport).mockResolvedValue(REPORT);
    vi.mocked(api.fetchMatchDamage).mockResolvedValue({
      coverage: "no-parse",
      heroes: [],
      unattributed: [],
      events: 0,
      matrix: emptyDamageMatrix(),
    });
    vi.mocked(api.fetchMatchHealing).mockResolvedValue({
      coverage: "no-parse",
      heroes: [],
      unattributed: [],
      events: 0,
      matrix: emptyHealMatrix(),
    });
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(
      matchEffectsResponse({ coverage: "no-parse" }),
    );

    const views = [
      ["timeline", "Хронологія"],
      ["damage", "Подробиці про шкоду"],
      ["healing", "Подробиці про лікування"],
      ["effects", "Подробиці про ефекти"],
    ] as const;
    for (const [viewId, region] of views) {
      window.location.hash = `#/match/8879735392/${viewId}`;
      const { unmount } = renderWithProviders(<App />);
      expect(
        await screen.findByRole("region", { name: region }),
      ).toBeInTheDocument();
      unmount();
    }
  });

  it("resolves the retired «mitigation» view to the report — the same no-404 rule an old bookmark already relies on (07.1-05, D-08/D-10)", async () => {
    signedIn();
    vi.mocked(api.requestReport).mockResolvedValue(REPORT);
    window.location.hash = "#/match/8879735392/mitigation";
    renderWithProviders(<App />);

    expect(
      await screen.findByRole("region", { name: "Звіт коуча" }),
    ).toBeInTheDocument();
  });

  it("asks a signed-OUT visitor to sign in rather than drawing an empty report", async () => {
    // Said once for the whole page: no view of a match has anything to draw
    // without an account, and an empty report shell would be worse than the
    // sentence.
    window.location.hash = "#/match/8879735392/timeline";
    renderWithProviders(<App />);

    expect(await screen.findByRole("status")).toHaveTextContent(
      /Увійди через Steam/,
    );
    expect(api.requestReport).not.toHaveBeenCalled();
  });

  it("falls to the default surface for a match id that cannot survive the round trip", async () => {
    signedIn();
    window.location.hash = "#/match/999999999999999999999999999999";
    renderWithProviders(<App />);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Вхід і матчі" }),
    ).toBeInTheDocument();
    expect(api.requestReport).not.toHaveBeenCalled();
  });
});

describe("«Табло» — Phase 7 Plan 02 Task 3's two structural guards", () => {
  /** Ten floor rows, five per side — enough to render both DataTables. */
  const TEN_ROWS: api.MatchRecordRow[] = Array.from({ length: 10 }, (_, i) => ({
    heroId: i + 1,
    heroName: `Hero ${i + 1}`,
    isRadiant: i < 5,
    steamAccountId: 1000 + i,
    networth: 10000 + i * 100,
    level: 10 + i,
    kills: i,
    deaths: i,
    assists: i,
    goldPerMinute: 400 + i * 5,
    experiencePerMinute: 450 + i * 5,
    lastHits: 100 + i,
    denies: i,
  }));

  it("Guard 2a: puts «Табло» first in the view row, before «Звіт» and «Хронологія» (D-07)", async () => {
    signedIn();
    vi.mocked(api.fetchMatchRecord).mockResolvedValue({
      coverage: "ok",
      rows: TEN_ROWS,
    });
    window.location.hash = "#/match/8879735392/scoreboard";
    renderWithProviders(<App />);

    const nav = await screen.findByRole("navigation", {
      name: "Ракурси матчу",
    });
    const links = within(nav)
      .getAllByRole("link")
      .map((link) => link.textContent);
    expect(links[0]).toBe("Табло");
    expect(links.indexOf("Табло")).toBeLessThan(links.indexOf("Звіт"));
    expect(links.indexOf("Звіт")).toBeLessThan(links.indexOf("Хронологія"));
    // «Шкода» left this row on 2026-09-11: the three data matrices moved
    // inside «Подробиці», which is the row's fourth and last entry.
    expect(links.indexOf("Хронологія")).toBeLessThan(
      links.indexOf("Подробиці"),
    );
  });

  it("Guard 2b: wraps «Табло»'s wide tables in an overflow-x-auto ancestor (1.5 D-25)", async () => {
    signedIn();
    vi.mocked(api.fetchMatchRecord).mockResolvedValue({
      coverage: "ok",
      rows: TEN_ROWS,
    });
    window.location.hash = "#/match/8879735392/scoreboard";
    renderWithProviders(<App />);

    const table = await screen.findByRole("table", { name: "Radiant" });
    // Walk up from the table for the nearest ancestor carrying the SCROLL
    // wrapper's own class specifically — not merely the nearest ancestor
    // with any className at all, because `ScoreboardSection`'s own inner
    // `min-w-` div (D-25) sits between the table and the `overflow-x-auto`
    // ancestor. No `grep` over `ScoreboardSection.tsx` anywhere here — a
    // section that forgets the wrapper fails THIS assertion regardless of
    // what its source looks like.
    let ancestor: HTMLElement | null = table.parentElement;
    while (
      ancestor !== null &&
      !ancestor.classList.contains("overflow-x-auto")
    ) {
      ancestor = ancestor.parentElement;
    }
    expect(ancestor).not.toBeNull();
  });
});

describe("the six-view row (Phase 7, 07-08 — the phone floor survives the row doubling; Мітигація retired by 07.1-05)", () => {
  /**
   * An «Ефекти» response that actually renders panels. Until 2026-09-10 the
   * wide table on this view was `EffectsSection`'s, which an `entries` array
   * alone was enough to draw; the founder took that section off the view, so
   * a scroll-containment test now has to supply the matrix — a roster (or
   * the panels have nothing to stand on) and a row with cells in two
   * different relation blocks (or two of the three panels are empty).
   */
  function effectsWithMatrix() {
    return matchEffectsResponse({
      roster: [
        { heroId: 14, isRadiant: true, isViewer: true },
        { heroId: 8, isRadiant: true, isViewer: false },
        { heroId: 31, isRadiant: false, isViewer: false },
      ],
      matrix: emptyAbilityMatrix({
        rows: [
          {
            abilityKey: "drow_ranger_trueshot",
            sourceHeroId: 14,
            cells: {
              self: {},
              ally: { "8": { count: 1, magnitude: 5 } },
              enemy: { "31": { count: 1, magnitude: 9 } },
            },
            totals: {
              self: { count: 0, magnitude: undefined },
              ally: { count: 1, magnitude: 5 },
              enemy: { count: 1, magnitude: 9 },
            },
          },
        ],
        heroIds: [14, 8, 31],
        population: 2,
      }),
    });
  }

  /** The nearest ancestor carrying `overflow-x-auto`, walking UP from a node. */
  function nearestOverflowAncestor(node: HTMLElement): HTMLElement | null {
    let ancestor: HTMLElement | null = node.parentElement;
    while (
      ancestor !== null &&
      !ancestor.classList.contains("overflow-x-auto")
    ) {
      ancestor = ancestor.parentElement;
    }
    return ancestor;
  }

  it("shows FOUR links in order, starting with «Табло», and the row wraps rather than forcing a scroll", async () => {
    window.location.hash = "#/match/8879735392/scoreboard";
    renderWithProviders(<App />);

    const nav = await screen.findByRole("navigation", {
      name: "Ракурси матчу",
    });
    const links = within(nav)
      .getAllByRole("link")
      .map((link) => link.textContent);
    // Six until 2026-09-11, when the founder split the row in two: «Табло |
    // Звіт | Хронологія — це шапка матчу, Ефекти|Шкода|Лікування будуть
    // всередині нового пункту шапки Подробиці». The three data matrices are
    // a second row now, and it only exists while a reader is inside one —
    // this route is «Табло», so there is no second row to find here.
    expect(links).toEqual(["Табло", "Звіт", "Хронологія", "Подробиці"]);
    expect(
      screen.queryByRole("navigation", { name: "Подробиці матчу" }),
    ).not.toBeInTheDocument();
    // `AppShell`'s own `NavRow` renders every view row with `flex-wrap` —
    // asserted here rather than assumed, so a future edit that drops the
    // class fails THIS test instead of only being noticed on a phone.
    expect(nav.className).toContain("flex-wrap");
  });
  it("marks «Подробиці» in the top row and the open matrix in the second (founder ruling 2026-09-11)", async () => {
    signedIn();
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(effectsWithMatrix());
    window.location.hash = "#/match/8879735392/effects";
    renderWithProviders(<App />);

    const top = await screen.findByRole("navigation", {
      name: "Ракурси матчу",
    });
    const sub = screen.getByRole("navigation", { name: "Подробиці матчу" });
    // The reader IS inside «Подробиці» and IS on «Ефекти». Both marks are
    // true at once — that is what a second level means, and marking only one
    // of them would make the row a list of unrelated destinations again.
    expect(
      within(top).getByRole("link", { name: "Подробиці" }),
    ).toHaveAttribute("aria-current", "page");
    expect(
      within(sub)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["Ефекти", "Шкода", "Лікування"]);
    expect(within(sub).getByRole("link", { name: "Ефекти" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("keeps every detail view at the address it always had — the grouping is nav, not routing", async () => {
    signedIn();
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(effectsWithMatrix());
    window.location.hash = "#/match/8879735392/effects";
    renderWithProviders(<App />);

    const sub = await screen.findByRole("navigation", {
      name: "Подробиці матчу",
    });
    // No route changed on 2026-09-11: «Подробиці» is a grouping in the NAV,
    // so every bookmark that pointed at a matrix still resolves and
    // `MATCH_VIEW_IDS` is untouched.
    expect(within(sub).getByRole("link", { name: "Ефекти" })).toHaveAttribute(
      "href",
      "#/match/8879735392/effects",
    );
    expect(within(sub).getByRole("link", { name: "Шкода" })).toHaveAttribute(
      "href",
      "#/match/8879735392/damage",
    );
    expect(
      within(
        screen.getByRole("navigation", { name: "Ракурси матчу" }),
      ).getByRole("link", { name: "Подробиці" }),
    ).toHaveAttribute("href", "#/match/8879735392/effects");
  });

  it("introduces no NEW horizontal-scroll ancestor between the page body and any wide table (1.5 D-25)", async () => {
    signedIn();
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(effectsWithMatrix());
    window.location.hash = "#/match/8879735392/effects";
    renderWithProviders(<App />);

    // Scoped by NAME, never «the one table on the page»: this view carries
    // the three relation panels plus the split table above them. The panel
    // asserted here is the widest of them, so it is the one whose scroll
    // containment actually matters. (Until 2026-09-10 this read
    // `EffectsSection`'s own table, which the founder took off the view.)
    const table = await screen.findByRole("table", {
      name: ui.uk.abilityMatrixPanelEnemies,
    });
    const wrapper = nearestOverflowAncestor(table);
    expect(wrapper).not.toBeNull();
    // Above the table's OWN scroll wrapper, nothing else up to the document
    // body carries `overflow-x-auto` too — the scroll stays contained to the
    // table, never doubled onto an outer container (which is what would let
    // the PAGE BODY itself scroll sideways).
    let node: HTMLElement | null = wrapper!.parentElement;
    let extraScrollAncestors = 0;
    while (node !== null) {
      if (node.classList.contains("overflow-x-auto")) {
        extraScrollAncestors += 1;
      }
      node = node.parentElement;
    }
    expect(extraScrollAncestors).toBe(0);
  });

  it.each([
    ["healing", "Подробиці про лікування"],
    ["effects", "Подробиці про ефекти"],
  ] as const)(
    "wraps %s's wide table in its own overflow-x-auto ancestor",
    async (viewId, region) => {
      signedIn();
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
            givenToIllusions: 0,
          },
        ],
        unattributed: [],
        events: 500,
        matrix: emptyHealMatrix(),
      });
      vi.mocked(api.fetchMatchEffects).mockResolvedValue(effectsWithMatrix());

      window.location.hash = `#/match/8879735392/${viewId}`;
      renderWithProviders(<App />);

      const section = await screen.findByRole("region", { name: region });
      // "effects" carries the three relation panels — every one of them must
      // sit inside its own overflow-x-auto ancestor, not only the first one
      // `getByRole` would have found. The split table above them is two
      // columns wide and deliberately has no scroller of its own, so it is
      // excluded by NAME rather than by position.
      const tables = within(section)
        .getAllByRole("table")
        .filter(
          (table) =>
            within(section).queryByRole("table", {
              name: ui.uk.abilityMatrixSplitName,
            }) !== table,
        );
      expect(tables.length).toBeGreaterThan(0);
      for (const table of tables) {
        expect(nearestOverflowAncestor(table)).not.toBeNull();
      }
    },
  );

  it("«Табло»'s scoreboard still scrolls inside its own container with D-20's three summary columns present (07-09)", async () => {
    signedIn();
    vi.mocked(api.fetchMatchRecord).mockResolvedValue({
      coverage: "ok",
      rows: [
        {
          heroId: 1,
          heroName: "Hero 1",
          isRadiant: true,
          kills: 0,
          deaths: 0,
          assists: 0,
          goldPerMinute: 400,
          experiencePerMinute: 450,
          lastHits: 100,
          denies: 0,
        },
      ],
    });
    vi.mocked(api.fetchMatchHealing).mockResolvedValue({
      coverage: "ok",
      heroes: [],
      unattributed: [],
      events: 0,
      matrix: emptyHealMatrix(),
    });
    vi.mocked(api.fetchMatchEffects).mockResolvedValue(matchEffectsResponse());

    window.location.hash = "#/match/8879735392/scoreboard";
    renderWithProviders(<App />);

    const table = await screen.findByRole("table", { name: "Radiant" });
    const headers = within(table)
      .getAllByRole("columnheader")
      .map((header) => header.textContent);
    // D-20's summary columns append after the rare-event counters — asserted
    // present here rather than assumed, so a column that silently vanished
    // (or that broke the row's wrap) fails THIS test rather than only being
    // noticed on a phone. A third column, "Захисні вікна", was retired by
    // 07.1-05 (D-08/D-10) and must NOT reappear here.
    expect(headers).toEqual(
      expect.arrayContaining(["Дано хілу", "Тривалість контролю"]),
    );
    expect(headers).not.toContain("Захисні вікна");
    // The same D-25 guard Guard 2b already proves for the pre-07-09 columns —
    // re-run here with the two summary columns present, so the row doubling
    // this plan adds does not reopen the phone floor.
    expect(nearestOverflowAncestor(table)).not.toBeNull();
  });
});
