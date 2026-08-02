import type { PeriodReport } from "@dotacoach/core";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PeriodReportView } from "./PeriodReportView";

const report = (overrides: Partial<PeriodReport> = {}): PeriodReport => ({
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
    bracket: "legend",
  },
  worst: {
    kind: "worst",
    startDateTime: 1750100000,
    endDateTime: 1750500000,
    games: 15,
    wins: 4,
    winrate: 4 / 15,
  },
  findings: [
    {
      factor: "session-cadence",
      title: "Довжина сесії",
      best: { label: "3.1 гри за сесію", sample: 15 },
      worst: { label: "6.4 гри за сесію", sample: 15 },
      insight:
        "Довші сесії збігаються з гіршим відрізком — це кореляція, не причина.",
    },
    {
      factor: "hero-pool",
      title: "Пул героїв",
      best: { label: "6 героїв (топ 40%)", sample: 15 },
      worst: { label: "11 героїв (топ 18%)", sample: 15 },
      insight: "Вужчий пул збігається з кращим відрізком.",
    },
  ],
  developmentFocus: "Не більше 4 ігор поспіль за сесію наступні два тижні.",
  ...overrides,
});

describe("PeriodReportView", () => {
  it("shows both windows with their winrate and win–loss split", () => {
    render(<PeriodReportView report={report()} />);
    const section = screen.getByRole("region", { name: "Аналіз періоду" });

    expect(within(section).getByText("73%")).toBeInTheDocument();
    expect(within(section).getByText("(11–4)")).toBeInTheDocument();
    expect(within(section).getByText("27%")).toBeInTheDocument();
    expect(within(section).getByText("(4–11)")).toBeInTheDocument();
  });

  it("shows the noise gate it had to beat, with both numbers (SPEC-0002)", () => {
    render(<PeriodReportView report={report()} />);
    const section = screen.getByRole("region", { name: "Аналіз періоду" });
    expect(
      within(section).getByText(/47 пп проти p95 твого власного шуму 40 пп/),
    ).toBeInTheDocument();
  });

  it("names the sample size next to every compared value", () => {
    // SPEC-0002 / analysis-quality: a comparison without its denominator is
    // not a finding. Both windows carry 15 games, so all four labels show it.
    render(<PeriodReportView report={report()} />);
    expect(screen.getAllByText(/15/)).not.toHaveLength(0);
    expect(screen.getByText("3.1 гри за сесію")).toBeInTheDocument();
    expect(screen.getByText("6.4 гри за сесію")).toBeInTheDocument();
  });

  it("renders one row per finding, correlate phrasing and all", () => {
    render(<PeriodReportView report={report()} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(
      screen.getByText(/це кореляція, не причина/, { exact: false }),
    ).toBeInTheDocument();
  });

  it("always shows exactly one development focus", () => {
    render(<PeriodReportView report={report()} />);
    expect(
      screen.getByText("Не більше 4 ігор поспіль за сесію наступні два тижні."),
    ).toBeInTheDocument();
  });

  it("shows the lobby bracket only for the window that resolved one", () => {
    render(<PeriodReportView report={report()} />);
    expect(screen.getByText(/legend/)).toBeInTheDocument();
  });

  it("omits the coverage note entirely when there is no gap to report", () => {
    render(<PeriodReportView report={report()} />);
    expect(screen.queryByText(/Покриття даних/)).toBeNull();
  });

  it("shows the coverage note when a factor had to be dropped", () => {
    render(
      <PeriodReportView
        report={report({ dataCoverage: "party-share недоступний для 4 ігор" })}
      />,
    );
    expect(
      screen.getByText(/party-share недоступний для 4 ігор/),
    ).toBeInTheDocument();
  });

  it("renders a report with no findings without inventing rows", () => {
    render(<PeriodReportView report={report({ findings: [] })} />);
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
    // Silence looks like breakage; say plainly that nothing separated them.
    expect(
      screen.getByText(/Жодна звичка не відрізнила два відрізки/),
    ).toBeInTheDocument();
    // The focus still ships — it is not derived from the findings list.
    expect(
      screen.getByText("Не більше 4 ігор поспіль за сесію наступні два тижні."),
    ).toBeInTheDocument();
  });
});
