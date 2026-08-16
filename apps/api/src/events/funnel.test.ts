import { describe, expect, it } from "vitest";

import { computeFunnel, type FunnelEventRow } from "./funnel";

const T0 = Date.UTC(2026, 6, 20, 12, 0, 0);
const HOUR_MS = 60 * 60 * 1000;

function row(
  steamAccountId: number,
  type: string,
  hoursAfterT0: number,
  payload: Record<string, unknown> = {},
): FunnelEventRow {
  return {
    steamAccountId,
    type,
    payload,
    createdAt: new Date(T0 + hoursAfterT0 * HOUR_MS),
  };
}

describe("computeFunnel (SPEC-0008)", () => {
  it("splits report counts by stored flag and counts focuses from hasFocus", () => {
    const { accounts } = computeFunnel([
      row(1, "session_created", 0),
      row(1, "report_generated", 0.1, { stored: false, hasFocus: true }),
      row(1, "report_generated", 0.2, { stored: true, hasFocus: true }),
      row(1, "report_generated", 0.3, { stored: false, hasFocus: false }),
      row(1, "progress_viewed", 0.4),
      row(1, "period_report_generated", 0.5),
      row(1, "feedback_submitted", 0.6, { text: "ок" }),
      row(1, "reconstruction_viewed", 0.7, { matchId: 1, episodes: 2 }),
    ]);
    expect(accounts).toEqual([
      expect.objectContaining({
        steamAccountId: 1,
        sessions: 1,
        reportsNew: 2,
        reportsStored: 1,
        focusesSet: 2,
        progressViews: 1,
        periodReports: 1,
        reconstructionViews: 1,
        feedback: 1,
        activated: true,
      }),
    ]);
  });

  it("marks activation only on a report, not on a session alone", () => {
    const { accounts, totals } = computeFunnel([
      row(1, "session_created", 0),
      row(2, "session_created", 0),
      row(2, "report_generated", 1, { stored: false, hasFocus: false }),
    ]);
    expect(accounts.find((a) => a.steamAccountId === 1)?.activated).toBe(false);
    expect(accounts.find((a) => a.steamAccountId === 2)?.activated).toBe(true);
    expect(totals).toEqual({
      accounts: 2,
      activated: 1,
      returnedWithin48h: 0,
      feedback: 0,
    });
  });

  it("counts a return only in the 6h–48h window after the first event", () => {
    const returned = (hoursLater: number): boolean => {
      const { accounts } = computeFunnel([
        row(1, "session_created", 0),
        row(1, "session_created", hoursLater),
      ]);
      return accounts[0]!.returnedWithin48h;
    };
    // 5h59m — the same sitting, not a return; 6h01m — a return;
    // exactly 48h still counts; 48h01m no longer does.
    expect(returned(5 + 59 / 60)).toBe(false);
    expect(returned(6 + 1 / 60)).toBe(true);
    expect(returned(48)).toBe(true);
    expect(returned(48 + 1 / 60)).toBe(false);
  });

  it("handles an empty log", () => {
    expect(computeFunnel([])).toEqual({
      accounts: [],
      totals: {
        accounts: 0,
        activated: 0,
        returnedWithin48h: 0,
        feedback: 0,
      },
    });
  });
});
