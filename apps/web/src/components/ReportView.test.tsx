import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import type { CoachInsight, Report } from "@dotacoach/core";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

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

/**
 * Finds the `<li>` row whose SUMMARY carries `title` — a plain array `.find`
 * over an accessible-role query, never a raw DOM traversal or a CSS-class
 * lookup (`.claude/rules/frontend.md`; this file's own acceptance gate greps
 * for exactly that kind of assertion).
 */
function rowFor(region: HTMLElement, title: string): HTMLElement {
  const rows = within(region).getAllByRole("listitem");
  const match = rows.find((row) => within(row).queryByText(title) !== null);
  if (match === undefined) {
    throw new Error(`no finding row found for "${title}"`);
  }
  return match;
}

describe("ReportView — the verdict band and expand-in-place findings (REPORT-04, SPEC-0083)", () => {
  const verdictReport: Report = {
    ...report,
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
        id: "laning.lane-cs-diff",
        phase: "laning",
        severity: "minor",
        kind: "observation",
        title: "Lane economy fell slightly behind",
        evidence: "23 cs@10 vs 30 for the lane opponent.",
        metric: { value: 23, benchmark: 30, unit: "cs@10" },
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
      {
        id: "macro.kill-participation",
        phase: "macro",
        severity: "minor",
        kind: "observation",
        title: "Map moved without you",
        evidence: "Participated in 23 of 50 team kills (46%).",
        // No `.metric` — matching the real detector (CR-02, 01.2 code
        // review, corrected): `HeroBenchmark` carries no per-bracket kill/
        // assist data, so there is no honest benchmark to attach. An earlier
        // attempt at this fix invented `benchmark: 50` (the detector's own
        // calibrated cutoff) and broke `reportUncalibrated.test.ts`'s
        // proxy-prohibition check (SPEC-0054) — a real signal that this
        // would have been a fabricated bracket comparison, not a real one.
        timestamps: [],
      },
    ],
    focus: undefined,
  };

  it("renders one labelled verdict region whose headline is the highest-severity major insight's title", () => {
    render(<ReportView report={verdictReport} />);
    const region = screen.getByRole("region", { name: "Вердикт" });
    expect(
      within(region).getByRole("heading", {
        name: "Deaths fed the enemy's tempo",
      }),
    ).toBeInTheDocument();
    expect(
      within(region).getByText(verdictReport.narrative),
    ).toBeInTheDocument();
  });

  it("falls back to the FIRST insight's title when no insight is major — never a synthetic score", () => {
    const noMajor: Report = {
      ...verdictReport,
      insights: verdictReport.insights.map((i) => ({
        ...i,
        severity: "minor",
      })),
    };
    render(<ReportView report={noMajor} />);
    const region = screen.getByRole("region", { name: "Вердикт" });
    expect(
      within(region).getByRole("heading", { name: "Strong lane economy" }),
    ).toBeInTheDocument();
  });

  it("renders no headline (and no `undefined` text) when the report has no insights", () => {
    render(<ReportView report={{ ...verdictReport, insights: [] }} />);
    const region = screen.getByRole("region", { name: "Вердикт" });
    expect(within(region).queryByText("undefined")).toBeNull();
    expect(
      within(region).getByText(verdictReport.narrative),
    ).toBeInTheDocument();
  });

  it("renders one stat cell per measured fact the report actually carries — never a fabricated one", () => {
    render(<ReportView report={verdictReport} />);
    const region = screen.getByRole("region", { name: "Вердикт" });
    expect(within(region).getByText("CS @10")).toBeInTheDocument();
    expect(within(region).getByText("23")).toBeInTheDocument();
    expect(within(region).getByText("Смерті")).toBeInTheDocument();
    expect(within(region).getByText("9")).toBeInTheDocument();
    // K/D/A has no home on `Report` today (SPEC-0083 § Data & dependencies) —
    // a deliberate, recorded deviation (01.2-06-SUMMARY.md), not a silent gap.
    expect(within(region).queryByText(/K \/ D \/ A/)).toBeNull();
    // Kill participation has no cell either (CR-02, 01.2 code review,
    // corrected) — `HeroBenchmark` carries no per-bracket kill/assist data,
    // so a metric here would fabricate a benchmark that was never measured.
    // The stat strip reaches at most 2 cells today: CS@10 and deaths.
    expect(within(region).queryByText("Участь у вбивствах")).toBeNull();
  });

  it("renders the findings band as a labelled region of collapsed detail rows", () => {
    render(<ReportView report={verdictReport} />);
    const region = screen.getByRole("region", {
      name: "Розбір · за важливістю",
    });
    expect(within(region).getAllByRole("listitem")).toHaveLength(4);
  });

  it("expands a coaching finding IN PLACE — lesson.why and lesson.action live inside the same row as its summary", () => {
    render(<ReportView report={verdictReport} />);
    const region = screen.getByRole("region", {
      name: "Розбір · за важливістю",
    });
    const row = rowFor(region, "Deaths fed the enemy's tempo");
    expect(
      within(row).getByText("Deaths fed the enemy's tempo"),
    ).toBeInTheDocument();
    expect(within(row).getByText("Чому це сталось")).toBeInTheDocument();
    expect(within(row).getByText("Що змінити")).toBeInTheDocument();
    const coaching = verdictReport.insights.find(
      (i) => i.id === "macro.deaths",
    )!;
    expect(within(row).getByText(coaching.lesson!.why)).toBeInTheDocument();
    expect(within(row).getByText(coaching.lesson!.action)).toBeInTheDocument();
  });

  it("expands an observation finding IN PLACE — an explicit no-mechanism sentence, never blank space or lesson-shaped text", () => {
    render(<ReportView report={verdictReport} />);
    const region = screen.getByRole("region", {
      name: "Розбір · за важливістю",
    });
    const row = rowFor(region, "Map moved without you");
    expect(
      within(row).getByText(
        "Спостереження — механізму немає, тож припису теж немає.",
      ),
    ).toBeInTheDocument();
    expect(within(row).queryByText("Чому це сталось")).toBeNull();
    expect(within(row).queryByText("Що змінити")).toBeNull();
  });

  it("keeps the empty-insights sentence inside the findings region", () => {
    render(<ReportView report={{ ...verdictReport, insights: [] }} />);
    const region = screen.getByRole("region", {
      name: "Розбір · за важливістю",
    });
    expect(
      within(region).getByText(/не знайшлося нічого, що варто записати/),
    ).toBeInTheDocument();
  });

  it("renders the verdict and findings bands' English names inside an en LocaleProvider", async () => {
    localStorage.setItem("dotacoach.locale", "en");
    try {
      const { LocaleProvider } = await import("../i18n");
      render(
        <LocaleProvider>
          <ReportView report={verdictReport} />
        </LocaleProvider>,
      );
      expect(
        screen.getByRole("region", { name: "Verdict" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("region", { name: "Findings, by importance" }),
      ).toBeInTheDocument();
    } finally {
      localStorage.removeItem("dotacoach.locale");
    }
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

  it("never doubles the coverage note as the verdict headline (WR-02, all-quiet case)", () => {
    // The all-quiet edge case: 0 substantive insights fired, so
    // `report.insights` holds ONLY the coverage note. Reading the RAW,
    // unfiltered array for the verdict headline let `?? report.insights[0]`
    // pick the coverage note when no insight was `major` — rendering the
    // report's own "completeness" statement twice: once as the verdict
    // band's big headline, once as the `Callout` a few lines below it.
    const allQuiet = reportOf(0, { withCoverage: true });
    expect(allQuiet.insights).toHaveLength(1);
    render(<ReportView report={allQuiet} />);

    const verdict = screen.getByRole("region", { name: "Вердикт" });
    expect(within(verdict).queryByText(COVERAGE_INSIGHT.title)).toBeNull();

    const section = screen.getByRole("region", { name: "Звіт коуча" });
    // Still shown exactly once, as its own Callout notice.
    expect(within(section).getAllByText(COVERAGE_INSIGHT.title)).toHaveLength(
      1,
    );
  });
});

describe("ReportView — mobile-first base layout (SPEC-0083, Task 2)", () => {
  /**
   * SUPERSEDED, 2026-08-30 (`01.2-10`, SPEC-0083 § Mobile contract) — kept
   * rather than deleted, per this repo's own convention of pinning a gap
   * with a comment instead of hiding it. This case's premise was the
   * breakpoint-prefix mechanism: every `sm:`/`md:`/`lg:`/`xl:` utility must
   * sit beside an unprefixed counterpart for the same property. That
   * mechanism is now replaced by `ReportLayout` — one named parameter,
   * resolved once by `useReportLayout()` and passed down, never a
   * responsive prefix inside this file. The assertion below still holds
   * (this file never carried a `sm:`/`md:`/`lg:`/`xl:` class of its own —
   * those lived in `packages/ui`'s `VerdictBand`/`StatStrip`, which Task 1
   * of `01.2-10` already migrated off the prefix mechanism too), so it
   * passes vacuously now: a real regression (a NEW responsive prefix
   * reintroduced into this file) would still fail it. jsdom cannot render a
   * real viewport, so this reads the SOURCE text rather than emulating a
   * width. The genuinely VISUAL judgement — whether the result actually
   * reads as a phone-shaped design — is the founder's own walkthrough
   * (`01.2-VERIFICATION.md`'s `human_verification` block), never something
   * this test can stand in for.
   */
  it("carries no responsive Tailwind prefix of its own — the phone mechanism moved to ReportLayout", () => {
    const source = readFileSync(
      resolve(process.cwd(), "src/components/ReportView.tsx"),
      "utf8",
    );
    const classLists = [
      ...source.matchAll(/className=\{?[`"']([^`"'}]+)/g),
    ].map((m) => m[1]!);
    const offenders: string[] = [];
    for (const list of classLists) {
      const tokens = list.split(/\s+/);
      for (const token of tokens) {
        const match = /^(sm|md|lg|xl):(.+?)-/.exec(token);
        if (match === null) continue;
        const prop = match[2];
        const hasUnprefixedBase = tokens.some(
          (other) =>
            !/^(sm|md|lg|xl):/.test(other) && other.startsWith(`${prop}-`),
        );
        if (!hasUnprefixedBase) offenders.push(token);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("carries no viewport-reading hook or platform API — the component Plan 07 will move stays web-agnostic", () => {
    const source = readFileSync(
      resolve(process.cwd(), "src/components/ReportView.tsx"),
      "utf8",
    );
    expect(source).not.toMatch(/matchMedia|window\.|document\./);
  });

  it("keeps every band addressable regardless of the stat-strip column count", () => {
    // A real structural `ReportLayout` prop now drives the stat-strip
    // column count (SPEC-0083 § Mobile contract, `01.2-10`) — this case
    // predates it and originally noted that no such prop existed yet and
    // that the genuine phone-first pass was UNDESIGNED; both are now false.
    // The assertion itself is unaffected: the same aria-labelled regions
    // must hold whether the strip renders 2 columns (phone) or 4 (wide).
    // Explicit per-layout coverage lives in the new describe block below.
    render(<ReportView report={report} />);
    expect(screen.getByRole("region", { name: "Вердикт" })).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "Розбір · за важливістю" }),
    ).toBeInTheDocument();
  });
});

/**
 * Mocks the module boundary `useReportLayout()` itself reads
 * (`window.matchMedia`), never the hook — a component test mocks what it
 * depends on, not the transport (`.claude/rules/frontend.md`). Mirrors the
 * pattern already proven in this repo at `apps/web/src/theme.test.tsx`.
 */
function mockViewport(layout: "phone" | "wide") {
  window.matchMedia = ((query: string) => ({
    matches: layout === "wide",
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
}

describe("ReportView — the phone layout (SPEC-0083 § Mobile contract, Task 2)", () => {
  const originalMatchMedia = window.matchMedia;

  afterEach(() => {
    // Other describe blocks in this file render with no mock at all, relying
    // on jsdom's own default (`matchMedia` undefined ⇒ `"wide"`, SPEC-0083's
    // own pre-measurement default) — this restores exactly that.
    window.matchMedia = originalMatchMedia;
  });

  const phoneReport: Report = {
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
    ],
  };

  it("keeps every band addressable and every finding title reachable under the phone layout — the phone changes presentation, never content", () => {
    mockViewport("phone");
    render(<ReportView report={phoneReport} />);
    expect(screen.getByRole("region", { name: "Вердикт" })).toBeInTheDocument();
    const findingsRegion = screen.getByRole("region", {
      name: "Розбір · за важливістю",
    });
    expect(findingsRegion).toBeInTheDocument();
    expect(
      screen.getByRole("complementary", { name: "Епізоди матчу" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Фокус на наступну гру")).toBeInTheDocument();
    // Both finding titles from `report`'s own fixture, still reachable —
    // scoped to the findings region since "Deaths fed the enemy's tempo"
    // also appears as the verdict band's own headline (same text, different
    // band, by design — SPEC-0083's own highest-severity-insight rule).
    expect(
      within(findingsRegion).getByText("Strong lane economy"),
    ).toBeInTheDocument();
    expect(
      within(findingsRegion).getByText("Deaths fed the enemy's tempo"),
    ).toBeInTheDocument();
  });

  it("still shows both lesson headings and lesson bodies on a coaching finding under the phone layout — «урок або мовчання» is not a wide-viewport feature", () => {
    mockViewport("phone");
    render(<ReportView report={phoneReport} />);
    const region = screen.getByRole("region", {
      name: "Розбір · за важливістю",
    });
    const row = rowFor(region, "Deaths fed the enemy's tempo");
    expect(within(row).getByText("Чому це сталось")).toBeInTheDocument();
    expect(within(row).getByText("Що змінити")).toBeInTheDocument();
    const coaching = phoneReport.insights.find((i) => i.id === "macro.deaths")!;
    expect(within(row).getByText(coaching.lesson!.why)).toBeInTheDocument();
    expect(within(row).getByText(coaching.lesson!.action)).toBeInTheDocument();
  });

  it("still shows the explicit no-mechanism sentence on an observation finding under the phone layout", () => {
    mockViewport("phone");
    render(<ReportView report={phoneReport} />);
    const region = screen.getByRole("region", {
      name: "Розбір · за важливістю",
    });
    const row = rowFor(region, "Strong lane economy");
    expect(
      within(row).getByText(
        "Спостереження — механізму немає, тож припису теж немає.",
      ),
    ).toBeInTheDocument();
  });

  it("renders one episode card per report.episodes entry on phone — no collapse into a summary count", () => {
    const twoEpisodeReport: Report = {
      ...phoneReport,
      episodes: [
        ...phoneReport.episodes!,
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
    mockViewport("phone");
    render(<ReportView report={twoEpisodeReport} />);
    const region = screen.getByRole("complementary", {
      name: "Епізоди матчу",
    });
    // One clock per episode CARD — not `getAllByRole("listitem")`, which
    // would also count the phone digest's own per-factor `<li>` items
    // nested inside each card.
    expect(within(region).getAllByText(/^\d{1,2}:\d{2}$/)).toHaveLength(2);
  });

  it("stacks an episode's measured-factor digest into separate facts on phone, instead of one joined line", () => {
    mockViewport("phone");
    render(<ReportView report={phoneReport} />);
    const region = screen.getByRole("complementary", {
      name: "Епізоди матчу",
    });
    // The joined line no longer exists as ONE text node...
    expect(within(region).queryByText(/ворогів поруч: 3 ·/)).toBeNull();
    // ...but each fact is still present as its own reachable text.
    expect(within(region).getByText(/ворогів поруч: 3/)).toBeInTheDocument();
    expect(within(region).getByText(/−240 золота/)).toBeInTheDocument();
    expect(within(region).getByText(/~300 недофарму/)).toBeInTheDocument();
  });

  it("keeps an episode's measured-factor digest as one middle-dot-joined line on wide — unchanged from SPEC-0070", () => {
    mockViewport("wide");
    render(<ReportView report={phoneReport} />);
    const region = screen.getByRole("complementary", {
      name: "Епізоди матчу",
    });
    expect(
      within(region).getByText(/ворогів поруч: 3 · .*−240 золота/),
    ).toBeInTheDocument();
  });

  it("renders the six bands in the same document order under both named layout values", () => {
    // A visible-text order check — the accessible-query equivalent of
    // reading the bands' document order (`.claude/rules/frontend.md`: text
    // is an allowed assertion basis; a CSS/DOM-structure query is not). No
    // branch in this file is conditioned on `layout` for ORDER, only for
    // presentation within a band — this pins that fact against a future
    // edit that might reorder one.
    const orderReport: Report = {
      ...phoneReport,
      bracket: undefined,
      playerStory: "Певно, слабший суперник.",
    };
    const markers = [
      "Template narrative for the card-split component test.", // band 1: verdict
      "На акаунті немає рангу", // band 2: notices (no-rank Callout)
      "Певно, слабший суперник.", // band 3: player-story
      "Розбір · за важливістю", // band 4: findings (region label)
      "Епізоди", // band 5: episodes (heading)
      "Finish with at most 5 deaths next game.", // band 6: focus
    ];
    for (const layout of ["phone", "wide"] as const) {
      mockViewport(layout);
      const { container, unmount } = render(
        <ReportView report={orderReport} />,
      );
      const text = container.textContent ?? "";
      const positions = markers.map((marker) => text.indexOf(marker));
      expect(positions.every((position) => position !== -1)).toBe(true);
      const sorted = [...positions].sort((a, b) => a - b);
      expect(positions).toEqual(sorted);
      unmount();
    }
  });
});
