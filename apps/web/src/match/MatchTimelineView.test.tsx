import type { Report } from "@dotacoach/core";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { renderWithProviders } from "../test/renderWithProviders";
import { MatchTimelineView } from "./MatchTimelineView";

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  requestReport: vi.fn(),
  fetchFreezeFrames: vi.fn(),
}));

const report: Report = {
  matchId: 8879735392,
  role: "pos3",
  bracket: "crusader",
  narrative: "Шаблонний наратив.",
  narrativeSource: "template",
  locale: "uk",
  insights: [
    {
      id: "laning.deaths",
      phase: "laning",
      severity: "minor",
      kind: "observation",
      // The insight names two seconds and two killers as two INDEPENDENT
      // lists — pairing them would be inventing an association.
      title: "Ранні смерті коштували темпу",
      evidence:
        "2 смерті до 10:00 (о 5:24, 7:07). Вбивали: Snapfire, Disruptor.",
      timestamps: [324, 427],
    },
    {
      id: "laning.last-hits",
      phase: "laning",
      severity: "major",
      kind: "observation",
      title: "Економіка лайнінгу відстала",
      evidence: "23 cs@10 проти ~40 у пулі.",
      metric: { value: 23, benchmark: 40, unit: "cs" },
      timestamps: [600],
    },
  ],
};

function frames(list: api.FreezeFrame[] = []): api.FreezeFramesResponse {
  return { coverage: list.length > 0 ? "ok" : "no-deaths", frames: list };
}

const snapfireKill: api.FreezeFrame = {
  deathTimeSeconds: 324,
  frameTimeSeconds: 319,
  victimHeroId: 84,
  victimHeroName: "Ogre Magi",
  killerHeroId: 104,
  killerHeroName: "Snapfire",
  positions: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(api.requestReport).mockResolvedValue({ report, stored: true });
  vi.mocked(api.fetchFreezeFrames).mockResolvedValue(frames());
});

function renderTimeline() {
  return renderWithProviders(
    <MatchTimelineView steamAccountId={1088267496} matchId={8879735392} />,
  );
}

describe("MatchTimelineView (SPEC-0061)", () => {
  it("lays the report's own findings out in time, one row per timestamp", async () => {
    renderTimeline();
    const axis = await screen.findByRole("region", { name: "Хронологія" });

    // Three rows from two insights: an insight that names two seconds names two
    // moments. The clocks are the insight's own numbers, formatted.
    const rows = within(axis).getAllByRole("button");
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent("5:24");
    expect(rows[1]).toHaveTextContent("7:07");
    expect(rows[2]).toHaveTextContent("10:00");
  });

  it("names a killer only where a freeze-frame stands at that second", async () => {
    vi.mocked(api.fetchFreezeFrames).mockResolvedValue(frames([snapfireKill]));
    renderTimeline();
    const axis = await screen.findByRole("region", { name: "Хронологія" });

    // 5:24 is selected first and HAS a frame, so the pairing is available.
    expect(screen.getByText("джерело урону: Snapfire")).toBeInTheDocument();

    // 7:07 has none. The insight lists Disruptor as one of two killers, and
    // reading that list positionally would be inventing an association — the
    // same defect class as inventing a number. (Addressed by position rather
    // than by name: a row's accessible name includes its evidence, and that
    // evidence names every second the insight refers to.)
    await userEvent.click(within(axis).getAllByRole("button")[1]!);
    expect(screen.queryByText(/джерело урону/)).toBeNull();
    // Deliberately NOT asserting that "Disruptor" is absent from the DOM: the
    // insight's own evidence names both killers as a list, and that sentence is
    // the report's to print. What must not exist is the PAIRING — a line
    // attaching one of those names to this second — and that is what the
    // assertion above checks.
  });

  it("refuses the pairing when a NON-death finding shares the second", async () => {
    // The trap review found. A farm flatline marks the start of a window a
    // death very plausibly caused, so the two land on the same second — and
    // printing a killer beside «Фарм зупинився» would assert a link nothing in
    // the payload makes. Matching on the second alone is not enough; the
    // finding itself has to be about deaths.
    vi.mocked(api.requestReport).mockResolvedValue({
      report: {
        ...report,
        insights: [
          {
            id: "mid.farm-flatline",
            phase: "mid",
            severity: "major",
            kind: "observation",
            title: "Фарм провалився на відрізку",
            evidence: "11:00–15:00: 5 ластхітів.",
            timestamps: [324],
          },
        ],
      },
      stored: true,
    });
    vi.mocked(api.fetchFreezeFrames).mockResolvedValue(frames([snapfireKill]));
    renderTimeline();
    await screen.findByRole("region", { name: "Хронологія" });

    expect(screen.queryByText(/джерело урону/)).toBeNull();
    // …and no placeholder breakdown either: that block is the death panel.
    expect(screen.queryByText("<урон>")).toBeNull();
  });

  it("shows a measurement's own numbers, and only those", async () => {
    renderTimeline();
    const axis = await screen.findByRole("region", { name: "Хронологія" });
    await userEvent.click(within(axis).getAllByRole("button")[2]!);

    // The insight's own `metric` — the only comparison this payload carries for
    // this moment. Nothing else in the DOM reads exactly "23 cs".
    expect(screen.getByText("23 cs")).toBeInTheDocument();
    expect(screen.getByText("40 cs")).toBeInTheDocument();
  });

  it("draws the per-moment damage as angle-bracketed placeholders, never zeros", async () => {
    // The stream is banked per MATCH, and the matches carrying it are games
    // whose replays no longer exist. A zero would claim nothing happened; the
    // placeholder says nobody looked, which is the true statement.
    vi.mocked(api.fetchFreezeFrames).mockResolvedValue(frames([snapfireKill]));
    renderTimeline();
    await screen.findByRole("region", { name: "Хронологія" });

    expect(screen.getAllByText("<урон>").length).toBeGreaterThan(0);
    expect(screen.getByText("<не названо>")).toBeInTheDocument();
    expect(screen.queryByText("0")).toBeNull();
  });

  it("says there is no axis rather than drawing an empty one", async () => {
    vi.mocked(api.requestReport).mockResolvedValue({
      report: {
        ...report,
        insights: report.insights.map((insight) => ({
          ...insight,
          timestamps: [],
        })),
      },
      stored: true,
    });
    renderTimeline();
    const axis = await screen.findByRole("region", { name: "Хронологія" });
    expect(within(axis).queryAllByRole("button")).toHaveLength(0);
    expect(
      within(axis).getByText(/осі нема з чого зібрати/),
    ).toBeInTheDocument();
  });
});
