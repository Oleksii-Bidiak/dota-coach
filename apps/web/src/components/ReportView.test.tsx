import type { CoachInsight, Report } from "@dotacoach/core";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { renderWithProviders } from "../test/renderWithProviders";
import { ReportView } from "./ReportView";

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  fetchReconstruction: vi.fn(),
}));

const report: Report = {
  matchId: 8879735392,
  role: "pos3",
  bracket: "crusader",
  narrative: "Template narrative for the card-split component test.",
  narrativeSource: "template",
  insights: [
    {
      id: "laning.last-hits",
      phase: "laning",
      severity: "strength",
      kind: "observation",
      title: "Strong lane economy",
      evidence: "58 last hits by 10:00 as pos3.",
      timestamps: [],
    },
    {
      id: "macro.deaths",
      phase: "macro",
      severity: "major",
      kind: "coaching",
      title: "Deaths fed the enemy's tempo",
      evidence: "9 deaths vs ~5 average for crusader on this hero.",
      metric: { value: 9, benchmark: 5, unit: "deaths" },
      lesson: {
        why: "All 3 laning deaths came from the enemy mid rotating after 4:00.",
        action:
          "Place an observer on the river flank before 2:00 against a roamer.",
        source: "explicit-rule",
      },
      timestamps: [250, 380, 545],
    },
  ],
  focus: {
    text: "Finish with at most 5 deaths next game.",
    metricId: "deaths",
    comparator: "<=",
    target: 5,
    insightId: "macro.deaths",
  },
};

describe("ReportView — observation vs coaching cards (SPEC-0003)", () => {
  it("renders the lesson blocks only on the coaching card", () => {
    render(<ReportView report={report} />);

    // Coaching card: both lesson blocks with their Ukrainian headers.
    expect(screen.getByText("Чому це сталось")).toBeDefined();
    expect(screen.getByText("Що змінити")).toBeDefined();
    expect(screen.getByText(report.insights[1]!.lesson!.why)).toBeDefined();
    expect(screen.getByText(report.insights[1]!.lesson!.action)).toBeDefined();

    // Exactly one card carries them (the observation card shows facts only).
    expect(screen.getAllByText("Чому це сталось")).toHaveLength(1);
    expect(screen.getAllByText("Що змінити")).toHaveLength(1);
  });

  it("renders the focus aside from focus.text", () => {
    render(<ReportView report={report} />);
    expect(
      screen.getByText("Finish with at most 5 deaths next game."),
    ).toBeDefined();
  });

  it("hides the focus aside when the report has no measurable focus", () => {
    render(<ReportView report={{ ...report, focus: undefined }} />);
    expect(screen.queryByText("Фокус на наступну гру")).toBeNull();
  });

  it("shows the focus heading from the dictionary (uk default)", () => {
    render(<ReportView report={report} />);
    expect(screen.getByText("Фокус на наступну гру")).toBeDefined();
  });

  it("renders English chrome inside an en LocaleProvider after a toggle", async () => {
    localStorage.setItem("dotacoach.locale", "en");
    try {
      const { LocaleProvider } = await import("../i18n");
      render(
        <LocaleProvider>
          <ReportView report={report} />
        </LocaleProvider>,
      );
      expect(screen.getByText("Next game focus")).toBeDefined();
      expect(screen.getByText("Why it happened")).toBeDefined();
    } finally {
      localStorage.removeItem("dotacoach.locale");
    }
  });
});

describe("ReportView with nothing to report", () => {
  it("says so rather than rendering an empty list", () => {
    // A report can honestly have nothing to say (SPEC-0003: silence beats
    // padding). A blank panel reads as a broken app; a sentence does not.
    render(<ReportView report={{ ...report, insights: [] }} />);
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
    expect(
      screen.getByText(/не знайшлося нічого, що варто записати/),
    ).toBeInTheDocument();
  });
});

describe("ReportView — the uncalibrated player (SPEC-0054)", () => {
  const uncalibrated: Report = { ...report, bracket: undefined };

  it("states the rank in the header instead of printing nothing", () => {
    // The header is the ONE place the rank state is always visible: the
    // coverage note only appears on a short report, so a silently dropped
    // segment would leave a thick report looking normal and unexplained.
    render(<ReportView report={uncalibrated} />);
    const section = screen.getByRole("region", { name: "Звіт коуча" });
    expect(
      within(section).getByRole("heading", { name: /без рангу/ }),
    ).toBeInTheDocument();
  });

  it("names the bracket when there IS one", () => {
    render(<ReportView report={report} />);
    const section = screen.getByRole("region", { name: "Звіт коуча" });
    expect(
      within(section).getByRole("heading", { name: /crusader/ }),
    ).toBeInTheDocument();
    expect(
      within(section).queryByRole("heading", { name: /без рангу/ }),
    ).toBeNull();
  });

  it("states it in English inside an en LocaleProvider", async () => {
    localStorage.setItem("dotacoach.locale", "en");
    try {
      const { LocaleProvider } = await import("../i18n");
      render(
        <LocaleProvider>
          <ReportView report={uncalibrated} />
        </LocaleProvider>,
      );
      const section = screen.getByRole("region", { name: "Coach report" });
      expect(
        within(section).getByRole("heading", { name: /no rank on record/ }),
      ).toBeInTheDocument();
    } finally {
      localStorage.removeItem("dotacoach.locale");
    }
  });
});

describe("ReportView — the player's story block (SPEC-0018)", () => {
  it("renders the story as the player's own labeled words", () => {
    render(
      <ReportView
        report={{ ...report, playerStory: "Певно, слабший суперник." }}
      />,
    );
    const block = screen.getByRole("complementary", {
      name: "Твоя версія гри",
    });
    expect(within(block).getByText("Певно, слабший суперник.")).toBeDefined();
  });

  it("renders no story block when the report carries none", () => {
    render(<ReportView report={report} />);
    expect(
      screen.queryByRole("complementary", { name: "Твоя версія гри" }),
    ).toBeNull();
  });
});

/** The `macro.data-coverage` shape `coverageNote()` produces (analyze.ts:809-851). */
const COVERAGE_INSIGHT: CoachInsight = {
  id: "macro.data-coverage",
  phase: "macro",
  severity: "minor",
  kind: "observation",
  title: "Повні дані по цьому матчу",
  evidence: "Джерело даних віддало всі відстежувані метрики цього матчу.",
  timestamps: [],
};

/**
 * A report of N insights that is otherwise identical — the only thing under
 * test is the count, so nothing else may vary with it. `withCoverage` appends
 * the `macro.data-coverage` entry on top of the N fillers (REPORT-03), so a
 * caller can build the exact "N substantive + note" shape without hand-rolling
 * the insights array.
 */
function reportOf(
  count: number,
  options: { withCoverage?: boolean } = {},
): Report {
  const filler = Array.from({ length: count }, (_, index) => ({
    id: `filler.${index}`,
    phase: "macro" as const,
    severity: "minor" as const,
    kind: "observation" as const,
    title: `Finding ${index}`,
    evidence: `Evidence ${index}.`,
    timestamps: [],
  }));
  return {
    ...report,
    insights: options.withCoverage ? [...filler, COVERAGE_INSIGHT] : filler,
  };
}

describe("ReportView — the report's states at full size (SPEC-0061)", () => {
  it("draws the SHORT composition at three insights and the full one at four", () => {
    // The boundary is the only place an off-by-one can hide, so it is asserted
    // from both sides. Four is `MIN_INSIGHTS` — the analyzer's own threshold,
    // imported rather than restated, so a report that draws the short
    // composition is exactly a report the engine already judged short.
    const { unmount } = render(<ReportView report={reportOf(3)} />);
    expect(screen.getByText("Чому висновків так мало")).toBeInTheDocument();
    unmount();

    render(<ReportView report={reportOf(4)} />);
    expect(screen.queryByText("Чому висновків так мало")).toBeNull();
  });

  it("says why a short report is short instead of looking broken", () => {
    render(<ReportView report={reportOf(2)} />);
    // The claim must be about SOURCES, never about the player: an honest thin
    // report is complete for the data it has.
    expect(screen.getByText(/Товщина купується джерелами/)).toBeInTheDocument();
  });

  it("keeps the rank state in the header when the comparative half is dropped", () => {
    // Both halves in one assertion on purpose. Dropping the comparisons and
    // saying nothing would make a no-rank report merely look thinner, which is
    // the failure SPEC-0054 shipped and this state exists to answer.
    render(<ReportView report={{ ...reportOf(5), bracket: undefined }} />);
    const section = screen.getByRole("region", { name: "Звіт коуча" });
    expect(
      within(section).getByRole("heading", { name: /без рангу/ }),
    ).toBeInTheDocument();
    expect(
      within(section).getByText("Порівнянь за брекетом немає"),
    ).toBeInTheDocument();
  });

  it("draws no bracket note when there is a bracket", () => {
    render(<ReportView report={reportOf(5)} />);
    expect(screen.queryByText("Порівнянь за брекетом немає")).toBeNull();
  });
});

describe("ReportView — episodes and the one-line focus (SPEC-0070)", () => {
  const withEpisodes: Report = {
    ...report,
    episodes: [
      {
        clockSeconds: 700,
        preHorn: false,
        enemiesSameRegion: 3,
        alliesSameRegion: 0,
        goldLost: 240,
        downtimeSeconds: 30,
        unfarmedGoldEstimate: 300,
        firedRuleIds: ["episode:slark:outnumbered-brawl"],
        partial: true,
      },
      {
        clockSeconds: 400,
        preHorn: false,
        enemiesSameRegion: 1,
        alliesSameRegion: 2,
        firedRuleIds: [],
        partial: true,
      },
    ],
  };

  it("renders the episodes region with digests and the pattern chip", () => {
    render(<ReportView report={withEpisodes} />);
    const region = screen.getByRole("complementary", {
      name: "Епізоди матчу",
    });
    expect(within(region).getByText("11:40")).toBeDefined();
    expect(within(region).getByText(/ворогів поруч: 3/)).toBeDefined();
    expect(within(region).getByText(/−240 золота/)).toBeDefined();
    expect(within(region).getByText(/~300 недофарму/)).toBeDefined();
    // Exactly ONE episode fired a rule — one pattern chip.
    expect(within(region).getAllByText("патерн")).toHaveLength(1);
    // Absent factors render nothing: the quiet episode shows no gold text.
    expect(within(region).queryByText(/−.*золота.*−/)).toBeNull();
  });

  it("omits the episodes region when the report has none", () => {
    render(<ReportView report={report} />);
    expect(
      screen.queryByRole("complementary", { name: "Епізоди матчу" }),
    ).toBeNull();
  });

  it("offers the reconstruction only WITH an account, wired to this match (SPEC-0072)", async () => {
    // Without an account the card carries no replay offer at all.
    const bare = render(<ReportView report={withEpisodes} />);
    expect(
      screen.queryByRole("button", { name: "Відтворити епізод" }),
    ).toBeNull();
    bare.unmount();

    vi.mocked(api.fetchReconstruction).mockResolvedValue({
      coverage: "no-positions",
      episodes: [],
    });
    renderWithProviders(
      <ReportView report={withEpisodes} steamAccountId={111} />,
    );
    // One offer per episode card, collapsed by default — nothing fetched yet.
    const offers = screen.getAllByRole("button", {
      name: "Відтворити епізод",
    });
    expect(offers).toHaveLength(2);
    expect(api.fetchReconstruction).not.toHaveBeenCalled();

    await userEvent.click(offers[0]!);
    // The expand mounts the view with THIS account and THIS match.
    expect(
      await screen.findByText(/позиції не забанковані/),
    ).toBeInTheDocument();
    expect(api.fetchReconstruction).toHaveBeenCalledWith(
      111,
      withEpisodes.matchId,
    );
  });

  it("renders the focus as ONE line, follow-through included", () => {
    const withProgress: Report = {
      ...withEpisodes,
      focusProgress: {
        focus: {
          text: "Finish with at most 5 deaths next game.",
          metricId: "deaths",
          comparator: "<=",
          target: 5,
        },
        locale: "uk",
        verdict: "insufficient-data",
        gamesConsidered: 2,
        gamesHit: 1,
        medianValue: 4,
      },
    };
    render(<ReportView report={withProgress} />);
    const line = screen.getByLabelText("Фокус на наступну гру");
    expect(line.textContent).toContain("Finish with at most 5 deaths");
    expect(line.textContent).toContain("Минулий фокус");
    // The old large blocks are gone: no "Наступна гра" card heading role.
    expect(
      screen.queryByRole("heading", { name: "Фокус на наступну гру" }),
    ).toBeNull();
  });
});

describe("ReportView — the coverage note lives in its own slot, not the lesson band (REPORT-03)", () => {
  it("renders the coverage note as a Callout outside the insights list", () => {
    render(<ReportView report={reportOf(2, { withCoverage: true })} />);
    const section = screen.getByRole("region", { name: "Звіт коуча" });
    const list = within(section).getByRole("list");
    // Not among the lesson-bearing cards...
    expect(within(list).queryByText(COVERAGE_INSIGHT.title)).toBeNull();
    // ...but visible in the report as its own notice.
    expect(
      within(section).getByText(COVERAGE_INSIGHT.title),
    ).toBeInTheDocument();
    expect(
      within(section).getByText(COVERAGE_INSIGHT.evidence),
    ).toBeInTheDocument();
  });

  it("still renders the coverage note at insights.length === 4, where isThin reads false", () => {
    // Three substantive insights + the note === four total, so isThin (keyed
    // on the UNFILTERED count) is false here — the case that fails if the
    // note's visibility is folded into the isThin Callout instead of kept on
    // its own presence.
    const withCoverage = reportOf(3, { withCoverage: true });
    expect(withCoverage.insights).toHaveLength(4);
    render(<ReportView report={withCoverage} />);
    const section = screen.getByRole("region", { name: "Звіт коуча" });
    expect(
      within(section).getByText(COVERAGE_INSIGHT.title),
    ).toBeInTheDocument();
    expect(within(section).queryByText("Чому висновків так мало")).toBeNull();
  });

  it("renders no coverage Callout and an unchanged list when the entry is absent", () => {
    render(<ReportView report={reportOf(4)} />);
    const section = screen.getByRole("region", { name: "Звіт коуча" });
    const list = within(section).getByRole("list");
    expect(within(list).getAllByRole("listitem")).toHaveLength(4);
    expect(screen.queryByText(COVERAGE_INSIGHT.title)).toBeNull();
  });
});
