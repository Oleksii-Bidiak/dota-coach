import type {
  MatchSummary,
  PeriodReport,
  ProgressReport,
  Report,
} from "@dotacoach/core";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "./api";
import { App } from "./App";
import { renderWithProviders } from "./test/renderWithProviders";

// The module boundary, not `fetch`: App's contract is with these four
// functions, and mocking transport instead would drag session handling and
// URL shapes into every assertion. `importOriginal` keeps `ApiError` real —
// ErrorNote does an `instanceof` check on it to decide what the user reads.
vi.mock("./api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./api")>()),
  fetchRecentMatches: vi.fn(),
  requestReport: vi.fn(),
  fetchProgress: vi.fn(),
  requestPeriodReport: vi.fn(),
}));

const match: MatchSummary = {
  matchId: 8879735392,
  heroId: 42,
  won: true,
  durationSeconds: 3060,
  startDateTime: 1751500000,
  kills: 14,
  deaths: 9,
  assists: 25,
};

const report: Report = {
  matchId: 8879735392,
  role: "pos3",
  bracket: "crusader",
  narrative: "Шаблонний наратив для тесту застосунку.",
  narrativeSource: "template",
  locale: "uk",
  insights: [
    {
      id: "laning.last-hits",
      phase: "laning",
      severity: "strength",
      kind: "observation",
      title: "Сильна економіка на лінії",
      evidence: "58 ластхітів на 10:00 на позиції pos3.",
      timestamps: [600],
    },
  ],
};

const progress: ProgressReport = {
  steamAccountId: 1088267496,
  historyGames: 40,
  focusState: "no-focus",
  statDeltas: [],
};

const period: PeriodReport = {
  steamAccountId: 1088267496,
  historyGames: 120,
  noiseGate: { realGap: 7 / 15, shuffledP95: 0.4, shuffles: 200 },
  best: {
    kind: "best",
    startDateTime: 1751500000,
    endDateTime: 1751900000,
    games: 15,
    wins: 11,
    winrate: 11 / 15,
  },
  worst: {
    kind: "worst",
    startDateTime: 1750100000,
    endDateTime: 1750500000,
    games: 15,
    wins: 4,
    winrate: 4 / 15,
  },
  findings: [],
  developmentFocus: "Не більше 4 ігор поспіль за сесію.",
};

/** A promise the test resolves by hand — the only way to observe `isLoading`. */
function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

/**
 * The way in since SPEC-0014: a session, not a typed account id. Seeded
 * before render because that is exactly how it reaches a real browser — the
 * Steam callback writes it and the app reads it at mount.
 */
function signedIn(steamAccountId = 1088267496): void {
  localStorage.setItem(
    "dotacoach.session",
    JSON.stringify({
      token: "tok",
      steamAccountId,
      verifiedAt: new Date().toISOString(),
    }),
  );
}

beforeEach(() => {
  localStorage.clear();
  // Picking a match NAVIGATES since SPEC-0060, and jsdom keeps the fragment
  // between tests in a file. Without this reset the first test that picks a
  // match starts every later one on the match page, and the failures read like
  // anything except what they are.
  window.location.hash = "";
  vi.mocked(api.fetchRecentMatches).mockResolvedValue({
    matches: [match],
    source: "live",
  });
  vi.mocked(api.requestReport).mockResolvedValue({ report, stored: false });
  vi.mocked(api.fetchProgress).mockResolvedValue(progress);
  vi.mocked(api.requestPeriodReport).mockResolvedValue(period);
});

describe("App — before an account is entered", () => {
  it("asks for nothing, and offers the only way in", () => {
    renderWithProviders(<App />);

    expect(api.fetchRecentMatches).not.toHaveBeenCalled();
    expect(api.fetchProgress).not.toHaveBeenCalled();
    expect(screen.queryByRole("region", { name: "Вибір матчу" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Прогрес" })).toBeNull();
    expect(
      screen.queryByRole("region", { name: "Керування аналізом періоду" }),
    ).toBeNull();
    // No account field any more — SPEC-0014 removed the mint it fed.
    expect(screen.queryByLabelText(/Steam ID/i)).toBeNull();
    expect(
      screen.getByRole("link", { name: "Увійти через Steam" }),
    ).toBeInTheDocument();
  });
});

describe("App — the matches query", () => {
  it("goes loading, then renders the picker", async () => {
    const gate = deferred<api.MatchListResponse>();
    vi.mocked(api.fetchRecentMatches).mockReturnValue(gate.promise);
    signedIn();
    renderWithProviders(<App />);

    expect(screen.getByText("Завантажую матчі…")).toBeInTheDocument();

    gate.resolve({ matches: [match], source: "live" });
    expect(
      await screen.findByRole("region", { name: "Вибір матчу" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Завантажую матчі…")).toBeNull();
  });

  it("shows the api's own message when the call fails", async () => {
    vi.mocked(api.fetchRecentMatches).mockRejectedValue(
      new api.ApiError("PLAYER_NOT_FOUND", "Профіль закритий", 404),
    );
    signedIn();
    renderWithProviders(<App />);

    const alerts = await screen.findAllByRole("alert");
    expect(alerts.some((a) => a.textContent === "Профіль закритий")).toBe(true);
    expect(screen.queryByRole("region", { name: "Вибір матчу" })).toBeNull();
  });

  it("falls back to a generic message for a non-api failure", async () => {
    // A TypeError from a dead dev server must not surface as raw JS text.
    vi.mocked(api.fetchRecentMatches).mockRejectedValue(
      new TypeError("Failed to fetch"),
    );
    signedIn();
    renderWithProviders(<App />);

    const alerts = await screen.findAllByRole("alert");
    const texts = alerts.map((a) => a.textContent);
    expect(texts).toContain("Щось пішло не так — чи запущений API?");
    expect(texts.join(" ")).not.toContain("Failed to fetch");
  });
});

describe("App — the report query", () => {
  it("stays idle until a match is picked, then loads and renders", async () => {
    const gate = deferred<api.ServedReport>();
    vi.mocked(api.requestReport).mockReturnValue(gate.promise);
    const user = userEvent.setup();
    signedIn();
    renderWithProviders(<App />);

    await screen.findByRole("region", { name: "Вибір матчу" });
    expect(api.requestReport).not.toHaveBeenCalled();

    const picker = screen.getByRole("region", { name: "Вибір матчу" });
    await user.click(within(picker).getAllByRole("link")[0]!);
    expect(screen.getByText("Аналізую матч…")).toBeInTheDocument();

    gate.resolve({ report, stored: false });
    // SPEC-0083: with exactly one insight, its title is legitimately both
    // the verdict headline and the finding row's own title — a plural wait
    // is what "the report has rendered" means now, not a single-node find.
    expect(
      await screen.findAllByText("Сильна економіка на лінії"),
    ).not.toHaveLength(0);
  });

  it("renders exactly one page-level heading once the report lands (CR-01 regression)", async () => {
    // AppShell.tsx documents its `screenName` heading, verbatim, as "the
    // document's only h1" — `AppShell.test.tsx` asserts it, but only with
    // AppShell rendered in isolation. `VerdictBand` used to render a SECOND
    // `<h1>` for its insight-derived headline, and nothing in this phase
    // rendered MatchPage/ReportView together inside the real app shell to
    // catch it (01.2 code review, CR-01). This renders the whole `App`, the
    // way a browser actually would reach the match report, and counts every
    // level-1 heading on the resulting page.
    const user = userEvent.setup();
    signedIn();
    renderWithProviders(<App />);

    const picker = await screen.findByRole("region", { name: "Вибір матчу" });
    await user.click(within(picker).getAllByRole("link")[0]!);
    await screen.findAllByText("Сильна економіка на лінії");

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("surfaces a report failure and leaves the way back in the rail", async () => {
    // Since SPEC-0060 the picker is a different surface, so a failed report can
    // no longer be "next to" it. What must survive instead is the way back —
    // a dead end on a failed report would be the same defect wearing a rail.
    vi.mocked(api.requestReport).mockRejectedValue(
      new api.ApiError("QUOTA_BUDGET", "Денний бюджет вичерпано", 429),
    );
    const user = userEvent.setup();
    signedIn();
    renderWithProviders(<App />);

    const picker = await screen.findByRole("region", { name: "Вибір матчу" });
    await user.click(within(picker).getAllByRole("link")[0]!);

    const alerts = await screen.findAllByRole("alert");
    expect(
      alerts.some((a) => a.textContent === "Денний бюджет вичерпано"),
    ).toBe(true);
    expect(screen.getByRole("link", { name: "Вхід і матчі" })).toHaveAttribute(
      "href",
      "#/",
    );
  });
});

describe("App — the progress query", () => {
  it("appears with the account and survives its own failure", async () => {
    vi.mocked(api.fetchProgress).mockRejectedValue(
      new api.ApiError("INTERNAL", "Прогрес недоступний", 500),
    );
    signedIn();
    window.location.hash = "#/progress";
    renderWithProviders(<App />);

    const section = await screen.findByRole("region", { name: "Прогрес" });
    await waitFor(() => {
      expect(
        within(section)
          .getAllByRole("alert")
          .some((a) => a.textContent === "Прогрес недоступний"),
      ).toBe(true);
    });
    // A failed progress panel must not take the rest of its surface down.
    expect(
      screen.getByRole("region", { name: "Керування аналізом періоду" }),
    ).toBeInTheDocument();
  });
});

describe("App — the period query", () => {
  it("runs only when asked, and only then offers a refresh", async () => {
    const user = userEvent.setup();
    signedIn();
    window.location.hash = "#/progress";
    renderWithProviders(<App />);

    const controls = await screen.findByRole("region", {
      name: "Керування аналізом періоду",
    });
    expect(api.requestPeriodReport).not.toHaveBeenCalled();
    expect(
      within(controls).queryByRole("button", {
        name: "Оновити історію і перерахувати",
      }),
    ).toBeNull();

    await user.click(
      within(controls).getByRole("button", {
        name: "Порівняти найкращий і найгірший відрізки",
      }),
    );

    expect(
      await screen.findByRole("region", { name: "Аналіз періоду" }),
    ).toBeInTheDocument();
    expect(api.requestPeriodReport).toHaveBeenCalledWith(1088267496, {
      refresh: false,
      locale: "uk",
    });
    expect(
      within(controls).getByRole("button", {
        name: "Оновити історію і перерахувати",
      }),
    ).toBeInTheDocument();
  });

  it("asks for a re-ingest only when refresh is clicked", async () => {
    const user = userEvent.setup();
    signedIn();
    window.location.hash = "#/progress";
    renderWithProviders(<App />);

    const controls = await screen.findByRole("region", {
      name: "Керування аналізом періоду",
    });
    await user.click(
      within(controls).getByRole("button", {
        name: "Порівняти найкращий і найгірший відрізки",
      }),
    );
    await screen.findByRole("region", { name: "Аналіз періоду" });

    await user.click(
      within(controls).getByRole("button", {
        name: "Оновити історію і перерахувати",
      }),
    );

    await waitFor(() => {
      expect(api.requestPeriodReport).toHaveBeenLastCalledWith(1088267496, {
        refresh: true,
        locale: "uk",
      });
    });
  });
});

describe("App — accessibility", () => {
  it("announces every wait instead of only drawing it", async () => {
    const gate = deferred<api.MatchListResponse>();
    vi.mocked(api.fetchRecentMatches).mockReturnValue(gate.promise);
    signedIn();
    renderWithProviders(<App />);

    // A silent spinner is a blank screen to a screen-reader user. Several
    // queries start together now that a session is present at mount, so pick
    // the one being asserted rather than assuming it is alone.
    const status = screen
      .getAllByRole("status")
      .find((el) => el.textContent === "Завантажую матчі…");
    expect(status).toBeDefined();
    expect(status).toHaveAttribute("aria-live", "polite");
    gate.resolve({ matches: [match], source: "live" });
  });

  it("names its landmarks in the reader’s language, not in English", async () => {
    const user = userEvent.setup();
    signedIn();
    renderWithProviders(<App />);

    expect(
      await screen.findByRole("region", { name: "Вибір матчу" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "eng" }));

    expect(
      await screen.findByRole("region", { name: "Match picker" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Вибір матчу" })).toBeNull();
  });

  it("keeps <html lang> on the language actually being read", async () => {
    const user = userEvent.setup();
    signedIn();
    renderWithProviders(<App />);

    // index.html ships lang="en" and the product default is Ukrainian.
    expect(document.documentElement.lang).toBe("uk");
    await user.click(screen.getByRole("button", { name: "eng" }));
    expect(document.documentElement.lang).toBe("en");
  });
});

describe("App — the locale toggle", () => {
  it("flips the chrome and re-requests the report in the new language", async () => {
    const user = userEvent.setup();
    signedIn();
    renderWithProviders(<App />);

    const picker = await screen.findByRole("region", { name: "Вибір матчу" });
    await user.click(within(picker).getAllByRole("link")[0]!);
    // SPEC-0083: the title can legitimately appear twice (verdict headline +
    // finding row) when a report has one insight — a plural wait either way.
    await screen.findAllByText("Сильна економіка на лінії");

    await user.click(screen.getByRole("button", { name: "eng" }));

    // The chrome flips wherever you are — here that is the match page, which
    // the picker navigated to.
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Match 8879735392",
      }),
    ).toBeInTheDocument();
    // Locale is part of the report query key (SPEC-0007): a fresh match must
    // generate in the active language.
    await waitFor(() => {
      expect(api.requestReport).toHaveBeenLastCalledWith(
        1088267496,
        8879735392,
        "en",
        undefined,
      );
    });
  });
});

describe("App — the player's story (SPEC-0018)", () => {
  it("snapshots the story at match pick and sends it with the request", async () => {
    const user = userEvent.setup();
    signedIn();
    renderWithProviders(<App />);

    const picker = await screen.findByRole("region", { name: "Вибір матчу" });
    await user.type(
      screen.getByLabelText("Як тобі ця гра? (не обов'язково)"),
      "Певно, слабший суперник.",
    );
    await user.click(within(picker).getAllByRole("link")[0]!);

    await waitFor(() => {
      expect(api.requestReport).toHaveBeenLastCalledWith(
        1088267496,
        8879735392,
        "uk",
        "Певно, слабший суперник.",
      );
    });
  });

  it("sends no story when the field was left empty", async () => {
    const user = userEvent.setup();
    signedIn();
    renderWithProviders(<App />);

    const picker = await screen.findByRole("region", { name: "Вибір матчу" });
    await user.click(within(picker).getAllByRole("link")[0]!);

    await waitFor(() => {
      expect(api.requestReport).toHaveBeenLastCalledWith(
        1088267496,
        8879735392,
        "uk",
        undefined,
      );
    });
  });

  it("surfaces the late-story drop and regenerates on request", async () => {
    // The stored report won (SPEC-0006) — the typed note is not in it. The
    // note must say so, and its button must re-request with regenerate.
    vi.mocked(api.requestReport).mockResolvedValue({
      report,
      stored: true,
      storyAttached: false,
    });
    const user = userEvent.setup();
    signedIn();
    renderWithProviders(<App />);

    const picker = await screen.findByRole("region", { name: "Вибір матчу" });
    await user.type(
      screen.getByLabelText("Як тобі ця гра? (не обов'язково)"),
      "Певно, слабший суперник.",
    );
    await user.click(within(picker).getAllByRole("link")[0]!);

    expect(
      await screen.findByText(
        "У цього матчу вже є збережений звіт, тож твоя нотатка до нього не потрапила.",
      ),
    ).toBeInTheDocument();

    vi.mocked(api.requestReport).mockResolvedValue({
      report: { ...report, playerStory: "Певно, слабший суперник." },
      stored: false,
      storyAttached: true,
    });
    await user.click(
      screen.getByRole("button", { name: "Згенерувати заново з нотаткою" }),
    );

    await waitFor(() => {
      expect(api.requestReport).toHaveBeenLastCalledWith(
        1088267496,
        8879735392,
        "uk",
        "Певно, слабший суперник.",
        true,
      );
    });
    // The note leaves once the story rides the served report.
    await waitFor(() => {
      expect(
        screen.queryByText(
          "У цього матчу вже є збережений звіт, тож твоя нотатка до нього не потрапила.",
        ),
      ).toBeNull();
    });

    // Regenerate is a one-shot mutation, never query state (review
    // 2026-08-03): a locale toggle after it re-reads in the new language —
    // it must NOT fire another live regenerate.
    await user.click(screen.getByRole("button", { name: "eng" }));
    await waitFor(() => {
      expect(api.requestReport).toHaveBeenLastCalledWith(
        1088267496,
        8879735392,
        "en",
        "Певно, слабший суперник.",
      );
    });
  });

  it("shows no drop note on an ordinary story-less re-view", async () => {
    // `stored: true` alone is NOT the trigger — nothing was sent, so nothing
    // was dropped.
    vi.mocked(api.requestReport).mockResolvedValue({ report, stored: true });
    const user = userEvent.setup();
    signedIn();
    renderWithProviders(<App />);

    const picker = await screen.findByRole("region", { name: "Вибір матчу" });
    await user.click(within(picker).getAllByRole("link")[0]!);
    // SPEC-0083: the title can legitimately appear twice (verdict headline +
    // finding row) when a report has one insight — a plural wait either way.
    await screen.findAllByText("Сильна економіка на лінії");

    expect(
      screen.queryByText(
        "У цього матчу вже є збережений звіт, тож твоя нотатка до нього не потрапила.",
      ),
    ).toBeNull();
  });
});
