import type { ProgressReport } from "@dotacoach/core";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ProgressView } from "./ProgressView";


const baseProgress: ProgressReport = {
  steamAccountId: 1088267496,
  historyGames: 20,
  focusState: "no-focus",
  statDeltas: [],
};

const withPatterns: ProgressReport = {
  ...baseProgress,
  deathPatterns: {
    gamesConsidered: 20,
    gamesWithKillerData: 14,
    rotationShare: {
      count: 6,
      total: 21,
      games: 14,
      text: "6 з 21 смертей до 15:00 — від героя, що ротувався з іншої лінії (14 ігор з даними про вбивць).",
    },
    modalKillerRole: {
      role: "pos2",
      count: 18,
      total: 47,
      games: 14,
      text: "Найчастіше вбивала позиція pos2 — 18 з 47 упізнаних вбивств (14 ігор).",
    },
    firstDeathRotationShare: {
      count: 5,
      total: 14,
      games: 14,
      text: "Перша смерть була від ротації у 5 з 14 ігор.",
    },
  },
};

describe("ProgressView — cross-match death patterns (SPEC-0005 §4)", () => {
  it("renders every share line with its sample size", () => {
    render(<ProgressView progress={withPatterns} />);
    expect(screen.getByText(/6 з 21 смертей до 15:00/)).toBeDefined();
    expect(screen.getByText(/Найчастіше вбивала позиція pos2/)).toBeDefined();
    expect(screen.getByText(/у 5 з 14 ігор/)).toBeDefined();
  });

  it("omits the block entirely when there are no patterns to show", () => {
    render(<ProgressView progress={baseProgress} />);
    expect(screen.queryByText("Патерни смертей")).toBeNull();
  });

  it("renders the shares that exist and skips the absent ones", () => {
    const partial: ProgressReport = {
      ...baseProgress,
      deathPatterns: {
        gamesConsidered: 12,
        gamesWithKillerData: 11,
        modalKillerRole: withPatterns.deathPatterns!.modalKillerRole,
      },
    };
    render(<ProgressView progress={partial} />);
    expect(screen.getByText(/Найчастіше вбивала позиція pos2/)).toBeDefined();
    expect(screen.queryByText(/смертей до 15:00/)).toBeNull();
  });
});

describe("ProgressView with no movement yet", () => {
  it("explains the empty trend block instead of hiding it", () => {
    // Hiding the block entirely made "no data yet" and "feature missing"
    // look identical.
    render(<ProgressView progress={baseProgress} />);
    expect(
      screen.getByText(/Поки замало збережених ігор, щоб показати динаміку/),
    ).toBeInTheDocument();
  });
});
