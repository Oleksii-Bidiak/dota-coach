import { describe, expect, it } from "vitest";

import type { MatchFacts } from "../domain/period";
import type { Role } from "../domain/player";
import type { ChosenFocus, GameFocus, Report } from "../domain/report";
import { FOCUS_HOLD_RATE } from "../domain/progress";
import { computeFocusProgress } from "../analysis/progress";
import {
  chooseGoal,
  focusCatalogFor,
  focusOffersFor,
  FOCUS_TARGET_WINDOW,
  type FocusMetricId,
} from "./catalog";

const facts = (index: number, over: Partial<MatchFacts> = {}): MatchFacts => ({
  matchId: 9_000_000_000 + index,
  heroId: 1,
  won: false,
  startDateTime: 1_751_000_000 + index * 3600,
  durationSeconds: 2400,
  kills: 5,
  deaths: 6,
  assists: 9,
  goldPerMinute: 420,
  lastHitsAtTen: 40,
  killParticipation: 0.5,
  laningDeaths: 1,
  ...over,
});

/** `count` games whose `deaths` come from the given list, newest last. */
const withDeaths = (values: number[]): MatchFacts[] =>
  values.map((deaths, i) => facts(i, { deaths }));

const offer = (offers: ReturnType<typeof focusOffersFor>, id: FocusMetricId) =>
  offers.find((o) => o.metricId === id);

describe("focusCatalogFor", () => {
  it("offers farm goals to cores and never to supports", () => {
    for (const role of ["pos1", "pos2", "pos3"] as Role[]) {
      expect(focusCatalogFor(role)).toContain("csAtTen");
      expect(focusCatalogFor(role)).toContain("gpm");
    }
    for (const role of ["pos4", "pos5"] as Role[]) {
      expect(focusCatalogFor(role)).not.toContain("csAtTen");
      expect(focusCatalogFor(role)).not.toContain("gpm");
      expect(focusCatalogFor(role)).toContain("killParticipation");
    }
  });

  it("offers deaths goals to every role", () => {
    for (const role of ["pos1", "pos2", "pos3", "pos4", "pos5"] as Role[]) {
      expect(focusCatalogFor(role)).toEqual(
        expect.arrayContaining(["deaths", "laningDeaths"]),
      );
    }
  });

  it("never offers a goal progress cannot judge", () => {
    // The catalog and the progress metric table are separate on purpose; this
    // is the assertion that keeps the first from outgrowing the second. A goal
    // we cannot follow through on is exactly the invented target the quality
    // gate exists to prevent (SPEC-0017).
    const everyOffered = new Set(
      (["pos1", "pos2", "pos3", "pos4", "pos5"] as Role[]).flatMap(
        focusCatalogFor,
      ),
    );
    const history = Array.from({ length: FOCUS_TARGET_WINDOW }, (_, i) =>
      facts(i),
    );
    for (const metricId of everyOffered) {
      const goal = offer(focusOffersFor("pos1", history), metricId)?.goal;
      const chosen = chooseGoal(
        goal ?? offer(focusOffersFor("pos5", history), metricId)!.goal!,
        "2026-07-29T00:00:00.000Z",
      );
      const progress = computeFocusProgress(
        chosen,
        { afterStartTime: 0 },
        history,
      );
      expect(progress.verdict).not.toBe("insufficient-data");
    }
  });
});

describe("focusOffersFor — the target", () => {
  it("is a value the player actually recorded", () => {
    const history = withDeaths([
      2, 4, 4, 5, 6, 7, 7, 8, 9, 9, 10, 11, 12, 13, 14,
    ]);
    const goal = offer(focusOffersFor("pos1", history), "deaths")?.goal;
    expect(goal).toBeDefined();
    expect(history.map((f) => f.deaths)).toContain(goal?.target);
  });

  it("is one the player already reaches in ~40% of the window", () => {
    // 15 games; 1 - FOCUS_HOLD_RATE = 0.4 → the 6th best result.
    const history = withDeaths([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15,
    ]);
    const goal = offer(focusOffersFor("pos1", history), "deaths")?.goal;
    expect(goal?.target).toBe(6);
    expect(goal?.comparator).toBe("<=");
    expect(goal?.basis.achievedShare).toBeCloseTo(1 - FOCUS_HOLD_RATE, 2);
  });

  it("flips direction for a higher-is-better metric", () => {
    const history = Array.from({ length: 15 }, (_, i) =>
      facts(i, { lastHitsAtTen: i + 1 }),
    );
    const goal = offer(focusOffersFor("pos1", history), "csAtTen")?.goal;
    // Sorted best-first (15..1), the 6th is 10 — reached in 6 of 15 games.
    expect(goal?.target).toBe(10);
    expect(goal?.comparator).toBe(">=");
  });

  it("counts achievedShare, and does not assume the percentile rank", () => {
    // Seven games at 5 deaths, so a target of 5 is met in 7 of 15 (46.7%) —
    // not the 40% the percentile position suggests. `achievedShare` is
    // persisted, returned by both routes and included in the GDPR export, so
    // a player must be able to reproduce it from their own match list.
    const history = withDeaths([
      5, 5, 5, 5, 5, 5, 5, 6, 7, 8, 9, 10, 11, 12, 13,
    ]);
    const goal = offer(focusOffersFor("pos1", history), "deaths")?.goal;
    expect(goal?.target).toBe(5);
    expect(goal?.basis.achievedShare).toBeCloseTo(7 / 15, 4);
  });

  it("counts achievedShare against the ROUNDED target", () => {
    // Kill participation rounds to two decimals; counting against the raw
    // value would claim a share for a target the player is never shown.
    const shares = [0.312, 0.487, 0.501, 0.523, 0.544];
    const history = Array.from({ length: 15 }, (_, i) =>
      facts(i, { killParticipation: shares[i % shares.length] }),
    );
    const goal = offer(
      focusOffersFor("pos5", history),
      "killParticipation",
    )?.goal;
    const met = history.filter(
      (f) => (f.killParticipation ?? 0) >= (goal?.target ?? 0),
    ).length;
    expect(goal?.basis.achievedShare).toBeCloseTo(met / 15, 4);
  });

  it("carries the sample size inside the sentence, not beside it", () => {
    const history = withDeaths(Array.from({ length: 15 }, () => 5));
    const goal = offer(focusOffersFor("pos1", history, "uk"), "deaths")?.goal;
    // A target whose sample size a caller could drop is a number the player
    // cannot check (SPEC-0017 §B).
    expect(goal?.text).toContain("15");
    expect(goal?.basis.games).toBe(15);
  });

  it("reads only the newest window of games", () => {
    const older = Array.from({ length: 20 }, (_, i) =>
      facts(i, { deaths: 20 }),
    );
    const newer = Array.from({ length: 15 }, (_, i) =>
      facts(100 + i, { deaths: 2 }),
    );
    const goal = offer(
      focusOffersFor("pos1", [...older, ...newer]),
      "deaths",
    )?.goal;
    expect(goal?.target).toBe(2);
    expect(goal?.basis.games).toBe(FOCUS_TARGET_WINDOW);
  });
});

describe("focusOffersFor — a window too thin to read", () => {
  it("returns the goal unavailable with its counts, never a guessed target", () => {
    const history = withDeaths([4, 5, 6]);
    const entry = offer(focusOffersFor("pos1", history), "deaths");
    expect(entry?.goal).toBeUndefined();
    expect(entry?.unavailable).toEqual({
      reason: "not-enough-games",
      games: 3,
      needed: 8,
      // The counts and the sentence around them are one unit — a screen that
      // assembled this itself could print a target's sample size or not.
      text: "deaths: 3 of the 8 games needed carry this data.",
    });
  });

  it("still lists the goal, so the player learns it exists", () => {
    const offers = focusOffersFor("pos1", []);
    expect(offers.map((o) => o.metricId)).toEqual(focusCatalogFor("pos1"));
    expect(offers.every((o) => o.goal === undefined)).toBe(true);
  });

  it("judges each metric's sample separately", () => {
    // Deaths are on every summary row; laning deaths need the deep payload, so
    // a history can easily carry one and not the other.
    const history = Array.from({ length: 15 }, (_, i) =>
      facts(i, { laningDeaths: i < 3 ? 1 : undefined }),
    );
    const offers = focusOffersFor("pos1", history);
    expect(offer(offers, "deaths")?.goal).toBeDefined();
    expect(offer(offers, "laningDeaths")?.unavailable?.games).toBe(3);
  });
});

describe("a chosen goal cannot pose as a finding (SPEC-0017 §C)", () => {
  it("does not typecheck as a GameFocus or as Report.focus", () => {
    const chosen: ChosenFocus = {
      text: "goal",
      metricId: "deaths",
      comparator: "<=",
      target: 6,
      chosenAt: "2026-07-29T10:00:00.000Z",
      basis: { games: 15, achievedShare: 0.4 },
    };

    // The whole point of the type split: a goal the player picked has no
    // insight and never can, so it must not reach anywhere that promises
    // evidence. These lines fail to compile — remove either `@ts-expect-error`
    // and `pnpm typecheck` goes red, which is the assertion.
    // @ts-expect-error a ChosenFocus is missing `insightId`
    const asFocus: GameFocus = chosen;
    // @ts-expect-error and therefore cannot become a report's focus
    const report: Pick<Report, "focus"> = { focus: chosen };

    expect(asFocus.metricId).toBe("deaths");
    expect(report.focus?.target).toBe(6);
  });
});

describe("chooseGoal", () => {
  it("is the only way a chosen focus gets its timestamp", () => {
    const history = withDeaths(Array.from({ length: 15 }, () => 5));
    const goal = offer(focusOffersFor("pos1", history), "deaths")!.goal!;
    expect("chosenAt" in goal).toBe(false);
    expect(chooseGoal(goal, "2026-07-29T10:00:00.000Z").chosenAt).toBe(
      "2026-07-29T10:00:00.000Z",
    );
  });
});
