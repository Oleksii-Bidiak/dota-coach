import type { Report } from "@dotacoach/core";
import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { renderWithProviders } from "../test/renderWithProviders";
import { MatchReportView } from "./MatchReportView";

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  requestReport: vi.fn(),
  fetchFreezeFrames: vi.fn(),
  fetchMatchDamage: vi.fn(),
}));

const report: Report = {
  matchId: 8879735392,
  role: "pos3",
  bracket: "crusader",
  narrative: "Шаблонний наратив.",
  narrativeSource: "template",
  locale: "uk",
  insights: [],
};

beforeEach(() => {
  // Call history, not implementations — every mock is re-armed just below.
  vi.clearAllMocks();
  vi.mocked(api.requestReport).mockResolvedValue({ report, stored: false });
  // `no-deaths` rather than `no-playback`: the frames section renders nothing
  // at all when the player has no capture, so the state that draws a section is
  // the one this ordering test needs.
  vi.mocked(api.fetchFreezeFrames).mockResolvedValue({
    coverage: "no-deaths",
    frames: [],
  });
  vi.mocked(api.fetchMatchDamage).mockResolvedValue({
    coverage: "no-parse",
    heroes: [],
    unattributed: [],
    events: 0,
  });
});

describe("MatchReportView", () => {
  it("is the report and nothing else", async () => {
    // The frames and the damage table hung below the report for months, and
    // the rule that ordered them (frames above damage — a freeze-frame asks a
    // question, a dashboard only shows numbers) was asserted here by document
    // position. SPEC-0061 gave each its own view, so the rule has nothing left
    // to order and this asserts the MOVE instead: drawing either of them here
    // as well would make the view row decoration and show the same content
    // twice.
    renderWithProviders(
      <MatchReportView
        steamAccountId={1088267496}
        matchId={8879735392}
        storyForReport={undefined}
      />,
    );

    await screen.findByRole("region", { name: "Звіт коуча" });
    expect(screen.queryByRole("region", { name: "Стоп-кадри" })).toBeNull();
    expect(
      screen.queryByRole("region", { name: "Урон: усі десятеро" }),
    ).toBeNull();
  });

  it("asks for nothing until it has both an account and a match", () => {
    renderWithProviders(
      <MatchReportView
        steamAccountId={null}
        matchId={8879735392}
        storyForReport={undefined}
      />,
    );

    expect(api.requestReport).not.toHaveBeenCalled();
  });
});
