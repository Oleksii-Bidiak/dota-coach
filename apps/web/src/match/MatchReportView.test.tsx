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
  it("keeps the freeze-frames above the damage", async () => {
    // A founder decision, not a layout preference: a freeze-frame asks the
    // player a question and the damage view only shows numbers, so ordering
    // damage first would put the dashboard where the coaching goes. It survived
    // for months as a comment beside two adjacent JSX blocks — this asserts it
    // instead, because moving that code into its own file is exactly the moment
    // a comment stops protecting anything.
    renderWithProviders(
      <MatchReportView
        steamAccountId={1088267496}
        matchId={8879735392}
        storyForReport={undefined}
      />,
    );

    const frames = await screen.findByRole("region", { name: "Стоп-кадри" });
    const damage = await screen.findByRole("region", {
      name: "Урон: усі десятеро",
    });

    // There is no accessible query for "is above", so the two are found by role
    // and compared by document position.
    expect(
      frames.compareDocumentPosition(damage) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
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
