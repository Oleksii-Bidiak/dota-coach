import { describe, expect, it } from "vitest";

import { formatDateRange, formatMatchDate, intlLocale } from "./dates";

/** 2026-07-28 19:00 local. Every case is measured against this instant. */
const NOW = new Date(2026, 6, 28, 19, 0).getTime();
/** Seconds, the unit the vendor payloads use. */
const at = (date: Date): number => Math.floor(date.getTime() / 1000);

describe("formatMatchDate", () => {
  it("says today for a game played earlier the same day", () => {
    const seconds = at(new Date(2026, 6, 28, 2, 15));
    expect(formatMatchDate(seconds, "uk", NOW)).toBe("сьогодні, 02:15");
    expect(formatMatchDate(seconds, "en", NOW)).toBe("today, 02:15");
  });

  it("counts calendar days, not 24-hour blocks", () => {
    // 23:50 yesterday is 19 hours ago — under a day, but a different day, and
    // a player thinks in days.
    const seconds = at(new Date(2026, 6, 27, 23, 50));
    expect(formatMatchDate(seconds, "uk", NOW)).toBe("вчора, 23:50");
    // And 30 hours ago is still yesterday if it fell on that calendar day.
    expect(formatMatchDate(at(new Date(2026, 6, 27, 13, 0)), "en", NOW)).toBe(
      "yesterday, 13:00",
    );
  });

  it("falls back to a date once the game is older than yesterday", () => {
    const seconds = at(new Date(2026, 6, 20, 21, 40));
    expect(formatMatchDate(seconds, "uk", NOW)).toContain("21:40");
    expect(formatMatchDate(seconds, "uk", NOW)).toContain("20");
    expect(formatMatchDate(seconds, "uk", NOW)).not.toContain("2026");
  });

  it("adds the year only when the game is not from this one", () => {
    const lastYear = at(new Date(2025, 10, 3, 18, 5));
    expect(formatMatchDate(lastYear, "en", NOW)).toContain("2025");
    const thisYear = at(new Date(2026, 1, 3, 18, 5));
    expect(formatMatchDate(thisYear, "en", NOW)).not.toContain("2026");
  });

  it("always carries the time of day", () => {
    // Two games on the same evening must be distinguishable in a list — this
    // is the whole reason the old day-and-month-only format was unreadable.
    const first = at(new Date(2026, 6, 20, 19, 40));
    const second = at(new Date(2026, 6, 20, 21, 10));
    expect(formatMatchDate(first, "uk", NOW)).not.toBe(
      formatMatchDate(second, "uk", NOW),
    );
  });

  it("uses a 24-hour clock in both locales", () => {
    const evening = at(new Date(2026, 6, 20, 21, 10));
    for (const locale of ["uk", "en"] as const) {
      const formatted = formatMatchDate(evening, locale, NOW);
      expect(formatted).toContain("21:10");
      expect(formatted.toLowerCase()).not.toContain("pm");
    }
  });
});

describe("formatDateRange", () => {
  it("joins two days with no time of day", () => {
    const range = formatDateRange(
      at(new Date(2026, 6, 1)),
      at(new Date(2026, 6, 14)),
      "uk",
      NOW,
    );
    expect(range).toContain("–");
    expect(range).not.toMatch(/\d{2}:\d{2}/);
  });

  it("shows the year as soon as either end leaves the current one", () => {
    const crossing = formatDateRange(
      at(new Date(2025, 11, 28)),
      at(new Date(2026, 0, 4)),
      "en",
      NOW,
    );
    expect(crossing).toContain("2025");
    expect(crossing).toContain("2026");
  });
});

describe("intlLocale", () => {
  it("maps the product locales onto day-first BCP-47 tags", () => {
    expect(intlLocale("uk")).toBe("uk-UA");
    // en-GB, not en-US: 05/07 must not mean two different days depending on
    // who is reading.
    expect(intlLocale("en")).toBe("en-GB");
  });
});
