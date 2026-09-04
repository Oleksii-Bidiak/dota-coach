import { describe, expect, it } from "vitest";

import {
  clipSpanToWindow,
  defaultMatchWindow,
  timeInWindow,
  type MatchWindow,
} from "./matchWindow";

describe("clipSpanToWindow (Phase 7.1, D-07, criterion 8)", () => {
  it("a span entirely inside the window contributes its whole length", () => {
    const window: MatchWindow = { fromSeconds: 0, toSeconds: 100 };
    const result = clipSpanToWindow({ start: 10, end: 20 }, window);
    expect(result.overlapSeconds).toBe(10);
    expect(result.openEnded).toBe(false);
  });

  it("a span entirely outside the window contributes nothing and is not counted", () => {
    const window: MatchWindow = { fromSeconds: 50, toSeconds: 60 };
    const before = clipSpanToWindow({ start: 10, end: 20 }, window);
    expect(before.overlapSeconds).toBe(0);
    const after = clipSpanToWindow({ start: 70, end: 80 }, window);
    expect(after.overlapSeconds).toBe(0);
  });

  it("a span crossing the start of the window is clipped to the overlap", () => {
    const window: MatchWindow = { fromSeconds: 10, toSeconds: 100 };
    const result = clipSpanToWindow({ start: 5, end: 15 }, window);
    expect(result.overlapSeconds).toBe(5); // [10, 15]
  });

  it("a span crossing the end of the window is clipped to the overlap", () => {
    const window: MatchWindow = { fromSeconds: 0, toSeconds: 10 };
    const result = clipSpanToWindow({ start: 5, end: 15 }, window);
    expect(result.overlapSeconds).toBe(5); // [5, 10]
  });

  it("a span crossing BOTH the start and the end is clipped to the window's own length", () => {
    const window: MatchWindow = { fromSeconds: 10, toSeconds: 20 };
    const result = clipSpanToWindow({ start: 0, end: 30 }, window);
    expect(result.overlapSeconds).toBe(10); // [10, 20]
  });

  it("a boundary touch — the span's start lands exactly on the window's end — yields zero length, never a negative one", () => {
    const window: MatchWindow = { fromSeconds: 0, toSeconds: 10 };
    const result = clipSpanToWindow({ start: 10, end: 20 }, window);
    expect(result.overlapSeconds).toBe(0);
    expect(result.overlapSeconds).not.toBeLessThan(0);
  });

  it("a boundary touch — the span's own end lands exactly on the window's start — also yields zero, never negative", () => {
    const window: MatchWindow = { fromSeconds: 10, toSeconds: 20 };
    const result = clipSpanToWindow({ start: 0, end: 10 }, window);
    expect(result.overlapSeconds).toBe(0);
  });

  it("an open-ended span is flagged rather than guessed at — clipped to the window's own end, never past it", () => {
    const window: MatchWindow = { fromSeconds: 0, toSeconds: 30 };
    const result = clipSpanToWindow({ start: 20 }, window);
    expect(result.openEnded).toBe(true);
    expect(result.overlapSeconds).toBe(10); // [20, 30] — never guesses past the window's own end
  });

  it("an open-ended span that starts after the window contributes nothing, but is still flagged", () => {
    const window: MatchWindow = { fromSeconds: 0, toSeconds: 10 };
    const result = clipSpanToWindow({ start: 20 }, window);
    expect(result.openEnded).toBe(true);
    expect(result.overlapSeconds).toBe(0);
  });

  it("a window whose start is after its end yields no overlap for any span — inside, outside, or open-ended", () => {
    const inverted: MatchWindow = { fromSeconds: 100, toSeconds: 10 };
    expect(
      clipSpanToWindow({ start: 20, end: 30 }, inverted).overlapSeconds,
    ).toBe(0);
    expect(
      clipSpanToWindow({ start: -5, end: 200 }, inverted).overlapSeconds,
    ).toBe(0);
    expect(clipSpanToWindow({ start: 50 }, inverted).overlapSeconds).toBe(0);
  });

  it("negative pre-horn times clip exactly like positive ones", () => {
    const window: MatchWindow = { fromSeconds: -90, toSeconds: 0 };
    const result = clipSpanToWindow({ start: -100, end: -30 }, window);
    expect(result.overlapSeconds).toBe(60); // [-90, -30]
  });
});

describe("defaultMatchWindow (Phase 7.1, D-07) — the match's own bounds, never a magic number", () => {
  it("reads the earliest and latest event time as the whole-match window", () => {
    const events = [
      { timeSeconds: 12 },
      { timeSeconds: -75 },
      { timeSeconds: 2400 },
      { timeSeconds: 900 },
    ];
    expect(defaultMatchWindow(events)).toEqual({
      fromSeconds: -75,
      toSeconds: 2400,
    });
  });

  it("returns a zero-length window for an empty stream, the same 'nothing happened' reading an unwindowed caller gets", () => {
    expect(defaultMatchWindow([])).toEqual({ fromSeconds: 0, toSeconds: 0 });
  });

  it("a single-event stream produces a zero-length window at that one instant", () => {
    expect(defaultMatchWindow([{ timeSeconds: 42 }])).toEqual({
      fromSeconds: 42,
      toSeconds: 42,
    });
  });
});

describe("timeInWindow", () => {
  const window: MatchWindow = { fromSeconds: 10, toSeconds: 20 };

  it("both ends are inclusive", () => {
    expect(timeInWindow(10, window)).toBe(true);
    expect(timeInWindow(20, window)).toBe(true);
  });

  it("rejects a point outside either end", () => {
    expect(timeInWindow(9.999, window)).toBe(false);
    expect(timeInWindow(20.001, window)).toBe(false);
  });
});
