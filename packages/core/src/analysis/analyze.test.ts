import { describe, expect, it } from "vitest";

import type { DeathEvent, Match } from "../domain/match";
import { BRACKETS, type Role } from "../domain/player";
import { AnalysisError, analyzeMatch } from "./analyze";
import { validateReportLessonGate } from "./lessonGate";
import {
  makeBenchmark,
  makeBenchmarkMinutes,
  makeMatch,
  makePlayer,
  TARGET_STEAM_ID,
} from "./fixtures";

function analyzeFixture() {
  return analyzeMatch({
    match: makeMatch(),
    steamAccountId: TARGET_STEAM_ID,
    bracket: "legend",
    role: "pos1",
    benchmark: makeBenchmark(),
  });
}

describe("analyzeMatch — report invariants (spec 0001)", () => {
  it("produces 4–7 insights, strengths only when earned (SPEC-0070)", () => {
    const report = analyzeFixture();
    expect(report.insights.length).toBeGreaterThanOrEqual(4);
    expect(report.insights.length).toBeLessThanOrEqual(7);
    // The fallback strength died with SPEC-0070 («похвала має заробити
    // місце»): this fixture earns none, and none is fabricated.
    expect(report.insights.filter((i) => i.severity === "strength")).toEqual(
      [],
    );
    expect(report.insights.map((i) => i.id)).not.toContain("macro.victory");
    expect(report.insights.map((i) => i.id)).not.toContain("macro.persistence");
  });

  it("orders insights strengths → major → minor", () => {
    const order = { strength: 0, major: 1, minor: 2 } as const;
    const ranks = analyzeFixture().insights.map((i) => order[i.severity]);
    expect([...ranks].sort((a, b) => a - b)).toEqual(ranks);
  });

  it("has one machine-checkable focus, taken from the worst gap (SPEC-0003 rule 6)", () => {
    const report = analyzeFixture();
    // The focus comes from the highest-ranked insight that OFFERS one, not
    // from detector declaration order. mid.farm outranks the rest on gap
    // size but deliberately carries no focus (SPEC-0009 §C: a last-hit
    // target depends on how long the game runs). laning.deaths carries no
    // focus as of 01-06 (D-03/D-08): the trade-outcome route that would have
    // separated a deliberate trade from a mistake died on its own
    // pre-registered bar (docs/DATA-VERDICTS.md, kill rule (v)). laning.last-hits
    // ALSO carries no focus as of 01.2-03 (REPORT-01, the class's third hit):
    // the laningKills trade-context predicate that would have told a
    // deliberate trade apart from a mistake failed its own pre-registered
    // bar on two of four clauses (docs/specs/0082-laning-trade-context.md,
    // docs/DATA-VERDICTS.md) — a bracket-average target could not separate
    // the two, and the player's own history already offers this exact goal,
    // calibrated, via the focus catalog (SPEC-0017). No MAJOR insight in this
    // fixture offers a focus, so `pickFocus` falls through to MINOR severity
    // — macro.deaths DOES offer one there (a bracket-average deaths cap), so
    // it is the honest choice.
    expect(report.focus).toEqual({
      text: "Keep it to at most 7 deaths by 35:00 next game.",
      // SPEC-0031: the focus text also carries the ref it renders from.
      textRef: { msg: "detector", key: "deathsFocus", args: [7, "35:00"] },
      metricId: "deaths",
      comparator: "<=",
      target: 7,
      insightId: "macro.deaths",
    });
    expect(
      report.insights.find((i) => i.id === report.focus?.insightId)?.severity,
    ).toBe("minor");
    // rule 6: the focus source insight is IN the report
    expect(report.insights.map((i) => i.id)).toContain(report.focus?.insightId);
  });

  it("emits only observations when the payload has no teaching-source data", () => {
    const report = analyzeFixture();
    expect(report.insights.every((i) => i.kind === "observation")).toBe(true);
    expect(report.insights.every((i) => i.lesson === undefined)).toBe(true);
    expect(validateReportLessonGate(report).passed).toBe(true);
  });

  it("grounds every insight in non-empty match evidence", () => {
    for (const insight of analyzeFixture().insights) {
      expect(insight.evidence.length).toBeGreaterThan(0);
      // evidence carries a real number from the match (digit or clock stamp)
      expect(insight.evidence).toMatch(/\d/);
    }
  });

  it("carries the bracket and role the benchmarks were computed for", () => {
    const report = analyzeFixture();
    expect(report.bracket).toBe("legend");
    expect(report.role).toBe("pos1");
  });

  it("builds a narrative that leads with the biggest observation when nothing earned praise (SPEC-0070)", () => {
    const report = analyzeFixture();
    // No earned strength and no episode verdict on this fixture, so the
    // narrative opens with the biggest observation instead of praise.
    expect(report.narrative.startsWith("The biggest observation:")).toBe(true);
    expect(report.focus).toBeDefined();
    expect(report.narrative).toContain(report.focus!.text);
  });

  it("never frames advice as live, in-match guidance (fair play)", () => {
    const report = analyzeFixture();
    const allText = [
      report.narrative,
      report.focus?.text ?? "",
      ...report.insights.flatMap((i) => [
        i.title,
        i.evidence,
        i.lesson?.why ?? "",
        i.lesson?.action ?? "",
      ]),
    ].join(" ");
    expect(allText).not.toMatch(/\blive\b|overlay|during (this|the) match/i);
  });
});

describe("analyzeMatch — teaching sources (SPEC-0005 §1 + §3)", () => {
  /**
   * The fixture player (Radiant pos1, bottom lane) with killer data: two
   * laning deaths to the enemy mid (Storm Spirit, hero 17 → rotation
   * pattern) — plus a higher-pair benchmark for the deaths comparison.
   */
  function analyzeWithSources() {
    const target = makePlayer({
      deathEvents: [
        { timeSeconds: 250, killerHeroId: 17 },
        { timeSeconds: 380, killerHeroId: 17 },
        { timeSeconds: 545 },
      ],
    });
    const match = makeMatch(target);
    for (const p of match.players) {
      // The enemy Storm Spirit (heroId 17) is their mid; roles elsewhere in
      // the fixture stay unresolved — attribution must not need them.
      if (p.heroId === 17) p.role = "pos2";
    }
    return analyzeMatch({
      match,
      steamAccountId: TARGET_STEAM_ID,
      bracket: "legend",
      role: "pos1",
      benchmark: makeBenchmark(),
      higherBenchmark: makeBenchmark({
        bracket: "divine",
        minutes: makeBenchmarkMinutes({ deathsAt35: 5.1, matchCount: 12340 }),
      }),
    });
  }

  it("turns the rotation pattern into a coaching insight that passes the gate", () => {
    const report = analyzeWithSources();
    const laning = report.insights.find((i) => i.id === "laning.deaths");
    expect(laning?.kind).toBe("coaching");
    expect(laning?.lesson?.source).toBe("death-attribution");
    expect(laning?.lesson?.why).toContain("Storm Spirit");
    expect(validateReportLessonGate(report).passed).toBe(true);
  });

  it("attaches the higher-pair comparison lesson to the deaths deficit", () => {
    const report = analyzeWithSources();
    const deaths = report.insights.find((i) => i.id === "macro.deaths");
    expect(deaths?.kind).toBe("coaching");
    expect(deaths?.lesson?.source).toBe("bracket-comparison");
    expect(deaths?.lesson?.why).toMatch(/n=12340/);
  });

  it("rejects a higher benchmark that is not one pair up", () => {
    expect(() =>
      analyzeMatch({
        match: makeMatch(),
        steamAccountId: TARGET_STEAM_ID,
        bracket: "legend",
        role: "pos1",
        benchmark: makeBenchmark(),
        // Legend's pair-up is divine — an archon benchmark is a caller bug.
        higherBenchmark: makeBenchmark({ bracket: "archon" }),
      }),
    ).toThrowError(AnalysisError);
  });
});

/**
 * The clean-game player: zero problems, and exactly THREE strengths of its own
 * — `laning.deaths`, `mid.farm`, `macro.kill-participation`.
 *
 * The count is stated because the rotation-context test below depends on it
 * staying stable, and because the comment here has been wrong twice: it said
 * "six" while the real number was four (these three plus the IMP headline),
 * and SPEC-0051's removal was first written up as "five" by decrementing the
 * wrong number rather than counting. Verified by running the fixture.
 */
function makeCleanPlayer() {
  return makePlayer({
    kills: 14,
    deaths: 4,
    goldPerMinute: 600,
    experiencePerMinute: 600,
    lastHitsAtTen: 60,
    lastHitsByMinute: Array.from({ length: 46 }, (_, minute) =>
      minute <= 10
        ? minute * 6
        : Math.round(60 + Math.min(minute, 35) * 8.4 - 84),
    ),
    deathTimes: [1200, 1800],
  });
}

const ROLE_ORDER: Role[] = ["pos1", "pos2", "pos3", "pos4", "pos5"];

/**
 * The fixture match upgraded until SPEC-0019's kill log can exist: every one of
 * the ten carries death events (its all-or-nothing gate) and has a resolved
 * role. The enemy midlaner then kills the player's pos5 — who shares the
 * player's bottom lane — twice, which is the trigger.
 *
 * The victim is a TEAMMATE on purpose. Killing the report player instead would
 * mean death events that contradict their own `deathTimes`, i.e. a player who
 * cannot exist, and the test would be measuring the fixture rather than the code.
 */
function withRotationsIntoPlayerLane(match: Match): Match {
  const roled = match.players.map((player, index) => ({
    ...player,
    role: player.role ?? ROLE_ORDER[index % 5],
    deathEvents: (player.deathTimes ?? []).map((timeSeconds): DeathEvent => ({
      timeSeconds,
    })),
  }));
  const enemyMid = roled.find((p) => !p.isRadiant && p.role === "pos2");
  const allyBottom = roled.find((p) => p.isRadiant && p.role === "pos5");
  if (enemyMid === undefined || allyBottom === undefined) {
    throw new Error("fixture: expected an enemy pos2 and an allied pos5");
  }
  allyBottom.deathEvents = [
    { timeSeconds: 250, killerHeroId: enemyMid.heroId },
    { timeSeconds: 560, killerHeroId: enemyMid.heroId },
  ];
  return { ...match, players: roled };
}

describe("analyzeMatch — match context never costs the player a slot (SPEC-0019)", () => {
  const analyze = (match: Match) =>
    analyzeMatch({
      match,
      steamAccountId: TARGET_STEAM_ID,
      bracket: "legend",
      role: "pos1",
      benchmark: makeBenchmark(),
    });

  it("adds the rotation context without dropping a single real insight", () => {
    const player = makeCleanPlayer();
    const before = analyze(makeMatch(player));
    const after = analyze(withRotationsIntoPlayerLane(makeMatch(player)));

    // The regression this pins: as an ordinary minor, the context finding
    // shrank the strength budget (`MIN_INSIGHTS - majors - minors`) and a clean
    // game silently lost a strength to it. Caught by the golden set, not by the
    // corpus fire-rate counters.
    expect(after.insights.map((i) => i.id)).toEqual(
      expect.arrayContaining(before.insights.map((i) => i.id)),
    );
    expect(after.insights.map((i) => i.id)).toContain("macro.rotations");
    expect(after.insights.filter((i) => i.severity === "strength").length).toBe(
      before.insights.filter((i) => i.severity === "strength").length,
    );
  });

  it("never lets context stand in for substance at the 4-insight floor", () => {
    // A thin game with EXACTLY three real findings (deathless laning, cs@10,
    // kill participation) and no benchmark. Three is the number that
    // discriminates: counting the context finding as a fourth would satisfy
    // the floor and silence the coverage note, which is the whole defect.
    const thin = makePlayer({
      deathTimes: [1200, 1800],
      deaths: 2,
      kills: 2,
      assists: 3,
      lastHitsAtTen: 32,
      lastHitsByMinute: undefined,
    });
    const report = analyzeMatch({
      match: withRotationsIntoPlayerLane(makeMatch(thin)),
      steamAccountId: TARGET_STEAM_ID,
      bracket: "legend",
      role: "pos1",
    });

    const ids = report.insights.map((i) => i.id);
    expect(ids).toContain("macro.rotations");
    expect(ids.filter((id) => id !== "macro.rotations")).toHaveLength(4);
    // The report is short on substance and says so, instead of letting the
    // enemy's rotations pass for a fourth finding of the player's own.
    expect(ids).toContain("macro.data-coverage");
  });
});

describe("analyzeMatch — insight floor (review regression)", () => {
  it("relaxes the strength cap so a clean game still gets 4+ real insights", () => {
    // Everything went well: deathless laning, high cs@10, farm/deaths/KP
    // all on the strong side — five strength findings, zero problems.
    const cleanPlayer = makePlayer({
      kills: 14,
      deaths: 4,
      goldPerMinute: 600,
      experiencePerMinute: 600,
      lastHitsAtTen: 60,
      // 270 last hits by 35:00 against the fixture benchmark's 220 (+23%).
      lastHitsByMinute: Array.from({ length: 46 }, (_, minute) =>
        minute <= 10
          ? minute * 6
          : Math.round(60 + Math.min(minute, 35) * 8.4 - 84),
      ),
      deathTimes: [1200, 1800],
    });
    const report = analyzeMatch({
      match: makeMatch(cleanPlayer),
      steamAccountId: TARGET_STEAM_ID,
      bracket: "legend",
      role: "pos1",
      benchmark: makeBenchmark(),
    });
    expect(report.insights.length).toBeGreaterThanOrEqual(4);
    expect(report.insights.length).toBeLessThanOrEqual(7);
    // SPEC-0051 changed what this report looks like, and the change is worth
    // stating rather than hiding behind a loosened assertion: the clean game
    // has THREE strengths of its own, and the IMP headline used to be the
    // fourth. Without it the report falls under the 4-insight floor, so
    // `coverageNote` takes the slot — in its no-gaps form, because every
    // tracked metric here IS available. Nothing was added in the headline's
    // place; the floor rule that was always there simply became visible.
    expect(report.insights.map((i) => i.id)).toEqual([
      "laning.deaths",
      "mid.farm",
      "macro.kill-participation",
      "macro.data-coverage",
    ]);
    expect(
      report.insights
        .filter((i) => i.id !== "macro.data-coverage")
        .every((i) => i.severity === "strength"),
    ).toBe(true);
    // Honest-focus ladder step 2: hold-the-standard goal from a strength's
    // real numbers — and it must reference a SURVIVING insight (rule 6).
    expect(report.focus).toBeDefined();
    expect(report.focus?.comparator).toBe("<=");
    expect(report.focus?.target).toBe(0);
    expect(report.insights.map((i) => i.id)).toContain(report.focus?.insightId);
  });
});

describe("analyzeMatch — the IMP headline is gone (SPEC-0051)", () => {
  it("produces no macro.imp insight, and no fabricated strength replaces it (SPEC-0070)", () => {
    // The rough-game fixture: before SPEC-0051 a contribution score of +24
    // would have opened this report with a headline, and the fallback existed
    // precisely because that headline could not be the one thing that went
    // well. The fallback survives its carve-out — nothing replaced the
    // headline, which is the decision («краще за число, яким заборонено
    // користуватись»).
    const report = analyzeMatch({
      match: makeMatch(makePlayer()),
      steamAccountId: TARGET_STEAM_ID,
      bracket: "legend",
      role: "pos1",
      benchmark: makeBenchmark(),
    });
    expect(report.insights.map((i) => i.id)).not.toContain("macro.imp");
    // SPEC-0070 killed the fallback: the rough-game fixture now carries no
    // strength at all, and that is the honest report.
    expect(report.insights.filter((i) => i.severity === "strength")).toEqual(
      [],
    );
  });
});

describe("analyzeMatch — space creation is a real strength (SPEC-0030)", () => {
  it("satisfies the strength requirement, suppressing the fallback", () => {
    // The rough-game fixture has no strengths of its own; a captured hold
    // (viewer alone on bottom 650–900 s, one enemy in the lane throughout,
    // allies parked in mid) must take the strength slot the fallback would
    // otherwise fill.
    const match = makeMatch();
    for (const p of match.players) {
      if (p.steamAccountId !== TARGET_STEAM_ID) p.deathTimes = [];
    }
    const at = (
      heroId: number,
      isRadiant: boolean,
      samples: [number, number, number][],
      steamAccountId: number,
    ) => ({
      steamAccountId,
      heroId,
      isRadiant,
      positions: samples.map(([timeSeconds, x, y]) => ({ timeSeconds, x, y })),
      // Present and empty, because this fixture stands for a VENDOR playback
      // and `mapStratzPlayback` always sets the array — `[]` at worst. It was
      // absent until 2026-08-08, and that made this test assert a strength
      // whose three farm numbers (selfCsCount, alliedCsCount, alliedCsGold)
      // were all fabricated zeros produced by a `?? []` in the detector. The
      // detector now stays silent on a source with no CS stream, so a fixture
      // that omits the field is claiming to be our parser's output rather than
      // the vendor's.
      csEvents: [],
    });
    const hold: [number, number, number][] = Array.from(
      { length: 26 },
      (_, i) => [650 + i * 10, 165, 85],
    );
    const playback = {
      matchId: match.matchId,
      durationSeconds: match.durationSeconds,
      players: [
        at(1, true, hold, TARGET_STEAM_ID),
        ...[11, 12, 13, 14].map((heroId, i) =>
          at(heroId, true, [[0, 128, 128]], 1001 + i),
        ),
        at(
          15,
          false,
          Array.from({ length: 20 }, (_, i): [number, number, number] => [
            660 + i * 10,
            168,
            88,
          ]),
          1005,
        ),
        ...[16, 17, 18, 19].map((heroId, i) =>
          at(heroId, false, [[0, 190, 190]], 1006 + i),
        ),
      ],
    };
    const report = analyzeMatch({
      match,
      steamAccountId: TARGET_STEAM_ID,
      bracket: "legend",
      role: "pos1",
      playback,
    });
    const ids = report.insights.map((i) => i.id);
    expect(
      report.insights.find((i) => i.id === "macro.space-creation")?.severity,
    ).toBe("strength");
    expect(ids).not.toContain("macro.persistence");
  });
});

describe("analyzeMatch — degraded data (spec 0001 edge cases)", () => {
  const strippedPlayer = makePlayer({
    deathTimes: undefined,
    lastHitsAtTen: undefined,
  });

  it("omits benchmark comparisons instead of fabricating them", () => {
    const report = analyzeMatch({
      match: makeMatch(strippedPlayer),
      steamAccountId: TARGET_STEAM_ID,
      bracket: "legend",
      role: "pos1",
    });
    for (const insight of report.insights) {
      expect(insight.metric).toBeUndefined();
    }
  });

  it("says which signals were unavailable rather than faking insights", () => {
    const report = analyzeMatch({
      match: makeMatch(strippedPlayer),
      steamAccountId: TARGET_STEAM_ID,
      bracket: "legend",
      role: "pos1",
    });
    const note = report.insights.find((i) => i.id === "macro.data-coverage");
    expect(note?.evidence).toContain("death timings");
    expect(note?.evidence).toContain("bracket benchmarks");
    // Honest-focus ladder step 3: no measurable target anywhere ⇒ NO focus.
    // Silence beats a fake goal (SPEC-0003, founder decision 2026-07-12).
    expect(report.focus).toBeUndefined();
    // A thin-data match stays honestly short (just the note since SPEC-0070
    // killed the fallback strength): the 4–7 floor is never met by padding.
    expect(report.insights.map((i) => i.id)).toEqual(["macro.data-coverage"]);
  });

  it("names missing ward data for a support and stays quiet about it for a core", () => {
    const noteFor = (role: "pos1" | "pos5"): string | undefined =>
      analyzeMatch({
        match: makeMatch(strippedPlayer),
        steamAccountId: TARGET_STEAM_ID,
        bracket: "legend",
        role,
      }).insights.find((i) => i.id === "macro.data-coverage")?.evidence;
    // SPEC-0025: absent wards silence both vision detectors for a support, so
    // the gap is real for them — and costs a core's report nothing, so listing
    // it there would be noise wearing honesty's clothes.
    expect(noteFor("pos5")).toContain("ward placements");
    expect(noteFor("pos1")).not.toContain("ward placements");
  });
});

describe("analyzeMatch — no rank on record (SPEC-0054)", () => {
  // Stripped so the report stays under the 4-insight floor and therefore
  // REACHES the coverage note — its emission rule is unchanged by this spec
  // (founder decision 2026-08-12), so the note is tested where it fires.
  const strippedPlayer = makePlayer({
    deathTimes: undefined,
    lastHitsAtTen: undefined,
  });

  const uncalibrated = (locale?: "en" | "uk") =>
    analyzeMatch({
      match: makeMatch(strippedPlayer),
      steamAccountId: TARGET_STEAM_ID,
      role: "pos1",
      ...(locale === undefined ? {} : { locale }),
    });

  const coverageOf = (locale?: "en" | "uk") =>
    uncalibrated(locale).insights.find((i) => i.id === "macro.data-coverage")
      ?.evidence;

  it("composes a report at all, carrying no bracket", () => {
    const report = uncalibrated();
    expect(report.insights.length).toBeGreaterThan(0);
    expect(report.bracket).toBeUndefined();
  });

  it("names the rank state and NOT the benchmarks — one truth, one line", () => {
    // «benchmarks missing» and «player unranked» are different truths, and for
    // an uncalibrated player the first is merely a consequence of the second —
    // printing both is noise dressed as honesty (founder decision 2026-08-12).
    expect(coverageOf()).toContain("no rank on record");
    expect(coverageOf()).not.toContain("bracket benchmarks");
  });

  it("says it in Ukrainian too (SPEC-0007)", () => {
    expect(coverageOf("uk")).toContain("немає рангу в записі");
    expect(coverageOf("uk")).not.toContain("бенчмарки брекету");
  });

  it("still names the OTHER gaps it always named", () => {
    expect(coverageOf()).toContain("death timings");
  });

  it("still judges a CORE's lane on the fallback ladder, naming no bracket", () => {
    // The spec's own deviation note: `laningLastHits` does NOT go silent
    // without a benchmark — it falls to the role-aware CS_AT_TEN constants.
    // That is a SURVIVING non-comparison finding, which is what «everything
    // that is not a bracket comparison survives» means in practice. Tested
    // with a core role and a real `lastHitsAtTen`, because the stripped
    // fixture above silences this detector before it reaches the fallback.
    const report = analyzeMatch({
      match: makeMatch(makePlayer({ lastHitsAtTen: 32 })),
      steamAccountId: TARGET_STEAM_ID,
      role: "pos1",
    });
    const insight = report.insights.find((i) => i.id === "laning.last-hits");
    expect(insight).toBeDefined();
    expect(insight!.severity).toBe("major");
    // It judged, but it compared to nobody: no bracket is named and no metric
    // is attached, so nothing here can read as a bracket comparison.
    expect(insight!.metric).toBeUndefined();
    for (const bracket of BRACKETS) {
      expect(`${insight!.title} ${insight!.evidence}`).not.toContain(bracket);
    }
  });

  it("refuses any benchmark handed in without a rank — the proxy prohibition", () => {
    // The structural half of the ban: there is no bracket for a benchmark to
    // match, so EVERY bracket's table is rejected here, not just the wrong
    // one. A neighbouring bracket cannot be substituted even by a caller bug.
    for (const bracket of ["archon", "legend", "divine"] as const) {
      expect(() =>
        analyzeMatch({
          match: makeMatch(),
          steamAccountId: TARGET_STEAM_ID,
          role: "pos1",
          benchmark: makeBenchmark({ bracket }),
        }),
      ).toThrowError(/compare like with like/);
    }
  });

  it("refuses a pair-up benchmark without a rank as well", () => {
    expect(() =>
      analyzeMatch({
        match: makeMatch(),
        steamAccountId: TARGET_STEAM_ID,
        role: "pos1",
        higherBenchmark: makeBenchmark({ bracket: "divine" }),
      }),
    ).toThrowError(/one pair up/);
  });
});

describe("analyzeMatch — typed failures", () => {
  it("rejects a player who is not in the match", () => {
    expect(() =>
      analyzeMatch({
        match: makeMatch(),
        steamAccountId: 999999,
        bracket: "legend",
        role: "pos1",
      }),
    ).toThrowError(AnalysisError);
  });

  it("rejects a benchmark from another bracket — compare like with like (ADR-0005)", () => {
    expect(() =>
      analyzeMatch({
        match: makeMatch(),
        steamAccountId: TARGET_STEAM_ID,
        bracket: "legend",
        role: "pos1",
        benchmark: makeBenchmark({ bracket: "archon" }),
      }),
    ).toThrowError(/compare like with like/);
  });

  it("rejects a benchmark for a different hero", () => {
    expect(() =>
      analyzeMatch({
        match: makeMatch(),
        steamAccountId: TARGET_STEAM_ID,
        bracket: "legend",
        role: "pos1",
        benchmark: makeBenchmark({ heroId: 42 }),
      }),
    ).toThrowError(AnalysisError);
  });
});

describe("analyzeMatch — Ukrainian locale (SPEC-0007)", () => {
  function analyzeUk() {
    return analyzeMatch({
      match: makeMatch(),
      steamAccountId: TARGET_STEAM_ID,
      bracket: "legend",
      role: "pos1",
      benchmark: makeBenchmark(),
      locale: "uk",
    });
  }

  it("stamps the report locale and renders the narrative in Ukrainian", () => {
    const report = analyzeUk();
    expect(report.locale).toBe("uk");
    expect(report.narrative).toContain("Головне спостереження:");
    expect(report.narrative).toContain("Наступна гра:");
    // Cyrillic prose, but bracket names and metric shorthands stay English.
    expect(report.narrative).toMatch(/[а-яіїєґ]/i);
  });

  it("defaults to English with the locale stamped, when no locale is given", () => {
    const report = analyzeMatch({
      match: makeMatch(),
      steamAccountId: TARGET_STEAM_ID,
      bracket: "legend",
      role: "pos1",
      benchmark: makeBenchmark(),
    });
    expect(report.locale).toBe("en");
    expect(report.narrative).toContain("The biggest observation:");
  });

  it("renders the coverage-note gaps in Ukrainian on a thin payload", () => {
    const target = makePlayer({
      deathTimes: undefined,
      lastHitsAtTen: undefined,
      kills: 2,
      assists: 3,
    });
    const report = analyzeMatch({
      match: makeMatch(target),
      steamAccountId: TARGET_STEAM_ID,
      bracket: "legend",
      role: "pos1",
      locale: "uk",
    });
    const note = report.insights.find((i) => i.id === "macro.data-coverage");
    expect(note?.evidence).toContain("таймінги смертей");
    expect(note?.evidence).toContain("бенчмарки брекету");
  });
});

describe("analyzeMatch — SPEC-0024 CS-series detectors", () => {
  /** A target whose farm flatlines 12:00–16:00, with a lane opponent to compare. */
  function matchWithStall(enemyRoles: (string | undefined)[]) {
    const target = makePlayer({
      lastHitsAtTen: 30,
      lastHitsByMinute: Array.from({ length: 46 }, (_, minute) =>
        minute <= 12 ? minute * 6 : minute <= 16 ? 72 : 72 + (minute - 16) * 6,
      ),
    });
    const match = makeMatch(target);
    // makeMatch's enemies carry no role, so the pairing is opt-in per test.
    const enemies = match.players.filter(
      (p) => p.isRadiant !== target.isRadiant,
    );
    enemies.forEach((enemy, index) => {
      const role = enemyRoles[index];
      if (role !== undefined) {
        Object.assign(enemy, { role, lastHitsAtTen: 55 });
      }
    });
    return match;
  }

  function analyze(match: ReturnType<typeof makeMatch>) {
    return analyzeMatch({
      match,
      steamAccountId: TARGET_STEAM_ID,
      bracket: "legend",
      role: "pos1",
      benchmark: makeBenchmark(),
    });
  }

  it("keeps only the flatline when the generic farm finding says the same thing", () => {
    const report = analyze(matchWithStall([]));
    const ids = report.insights.map((i) => i.id);
    expect(ids).toContain("mid.farm-flatline");
    expect(ids).not.toContain("mid.farm");
  });

  it("keeps a genuine farm STRENGTH even when the flatline supersedes the deficit", () => {
    // Stalls 12:00–16:00, then farms hard enough to finish above the bracket.
    // The two detectors measure different things — a window vs a snapshot at
    // 35:00 — so both are true here. Dropping the strength would leave the
    // report with none, and fallbackStrength would swap a verifiable number for
    // generic filler, which is the defect this guard exists to prevent.
    const target = makePlayer({
      lastHitsByMinute: Array.from({ length: 46 }, (_, minute) =>
        minute <= 12 ? minute * 6 : minute <= 16 ? 72 : 72 + (minute - 16) * 12,
      ),
    });
    const report = analyze(makeMatch(target));
    const ids = report.insights.map((i) => i.id);
    expect(ids).toContain("mid.farm-flatline");
    const farm = report.insights.find((i) => i.id === "mid.farm");
    expect(farm?.severity).toBe("strength");
  });

  it("pairs a pos1 with the enemy offlaner and reports the cs gap", () => {
    // Target is radiant pos1 → bottom lane; the enemy pos3 is bottom for dire.
    const report = analyze(matchWithStall(["pos3"]));
    const laneDiff = report.insights.find(
      (i) => i.id === "laning.lane-cs-diff",
    );
    expect(laneDiff?.evidence).toContain("30");
    expect(laneDiff?.evidence).toContain("55");
  });

  it("stays silent when two enemy cores share the lane after a swap", () => {
    // pos1 and pos3 for dire both sit in the radiant-pos1 lane assignment only
    // if they share it; here pos3 and a second pos3-equivalent do.
    const match = matchWithStall([
      "pos3",
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
    const enemies = match.players.filter((p) => !p.isRadiant);
    Object.assign(enemies[1]!, { role: "pos3", lastHitsAtTen: 60 });
    const report = analyze(match);
    expect(report.insights.map((i) => i.id)).not.toContain(
      "laning.lane-cs-diff",
    );
  });

  it("passes the lesson gate in both locales with the new insights present", () => {
    for (const locale of ["en", "uk"] as const) {
      const report = analyzeMatch({
        match: matchWithStall(["pos3"]),
        steamAccountId: TARGET_STEAM_ID,
        bracket: "legend",
        role: "pos1",
        benchmark: makeBenchmark(),
        locale,
      });
      expect(report.insights.map((i) => i.id)).toContain("mid.farm-flatline");
      expect(validateReportLessonGate(report).violations).toEqual([]);
    }
  });
});

describe("measuredFacts — what was measured, not what survived the cut", () => {
  /**
   * The half of SPEC-0032 that makes the story block's numbers true. The
   * selector's side is pinned in `storyClaims.test.ts`; this pins the
   * publisher, because a fact that is never published cannot be read
   * cap-independently no matter how careful the reader is.
   */

  it("publishes the laning-death count and the lane creep score", () => {
    // The fixture is pos1 with three laning deaths (250, 380, 545 — all under
    // LANING_END_SECONDS) and 32 last hits at 10:00 against a benchmark of
    // 220 * 10/35.
    expect(analyzeFixture().measuredFacts).toEqual({
      laningDeaths: 3,
      laneCs: { mine: 32, bracket: 62.86 },
    });
  });

  it("counts a laning death the DETECTOR is silent about", () => {
    // `laning.deaths` returns undefined at exactly one death («one early death
    // is unremarkable»). That is a display threshold, not a fact about the
    // match, so the count is published anyway — and this is precisely the case
    // the C1 ladder needs to tell from «we never measured it».
    const player = makePlayer({ deaths: 1, deathTimes: [250] });
    const report = analyzeMatch({
      match: makeMatch(player),
      steamAccountId: TARGET_STEAM_ID,
      bracket: "legend",
      role: "pos1",
      benchmark: makeBenchmark(),
    });
    expect(report.insights.map((i) => i.id)).not.toContain("laning.deaths");
    expect(report.measuredFacts?.laningDeaths).toBe(1);
  });

  it("publishes a measured ZERO for a deathless lane", () => {
    const player = makePlayer({ deaths: 2, deathTimes: [1200, 1500] });
    const report = analyzeMatch({
      match: makeMatch(player),
      steamAccountId: TARGET_STEAM_ID,
      bracket: "legend",
      role: "pos1",
      benchmark: makeBenchmark(),
    });
    expect(report.measuredFacts?.laningDeaths).toBe(0);
  });

  it("omits what it cannot know rather than defaulting it", () => {
    // No deathTimes and no cs@10: absent fields, not zeros. A zero here would
    // be the fabricated number this whole seam exists against.
    const player = makePlayer({});
    delete player.deathTimes;
    delete player.lastHitsAtTen;
    const report = analyzeMatch({
      match: makeMatch(player),
      steamAccountId: TARGET_STEAM_ID,
      bracket: "legend",
      role: "pos1",
      benchmark: makeBenchmark(),
    });
    expect(report.measuredFacts).toBeUndefined();
  });

  it("carries the lane opponent when the analyzer resolved the pairing", () => {
    const match = makeMatch();
    // pos3 on the dire side stands in the radiant safe lane, which is where
    // the fixture's pos1 is — `laneOpponentOf` pairs by lane, never by role.
    const enemy = match.players.find((p) => !p.isRadiant);
    Object.assign(enemy!, { role: "pos3", lastHitsAtTen: 61 });
    const report = analyzeMatch({
      match,
      steamAccountId: TARGET_STEAM_ID,
      bracket: "legend",
      role: "pos1",
      benchmark: makeBenchmark(),
    });
    expect(report.measuredFacts?.laneCs?.opponent).toEqual({
      lastHits: 61,
      heroId: enemy!.heroId,
    });
  });

  it("omits a degenerate benchmark instead of stating a zero", () => {
    const report = analyzeMatch({
      match: makeMatch(),
      steamAccountId: TARGET_STEAM_ID,
      bracket: "legend",
      role: "pos1",
      benchmark: makeBenchmark({
        minutes: makeBenchmarkMinutes({ lastHitsAt35: 0 }),
      }),
    });
    expect(report.measuredFacts?.laneCs).toEqual({ mine: 32 });
  });
});

describe("analyzeMatch — episodes and verdicts (SPEC-0070)", () => {
  const episode = (
    timeSeconds: number,
    over: Partial<import("../domain/episodeFacts").EpisodeFacts> = {},
  ): import("../domain/episodeFacts").EpisodeFacts => ({
    deathIndex: 0,
    victimHeroId: 1, // the fixture player is Anti-Mage
    slot: 0,
    timeSeconds,
    clockSeconds: timeSeconds,
    preHorn: false,
    partial: false,
    presence: {
      enemiesSameRegion: 3,
      alliesSameRegion: 1,
      enemyCorpsesRejected: 0,
      enemiesSampled: 5,
    },
    control: { unionDisabledSeconds: 3, disableCount: 1, kinds: ["stun"] },
    ...over,
  });

  const analyzeWithEpisodes = (
    episodes: import("../domain/episodeFacts").EpisodeFacts[],
    locale: "en" | "uk" = "en",
  ) =>
    analyzeMatch({
      match: makeMatch(makePlayer()),
      steamAccountId: TARGET_STEAM_ID,
      bracket: "legend",
      role: "pos1",
      benchmark: makeBenchmark(),
      locale,
      episodes,
    });

  it("aggregates matching episodes into ONE major verdict insight per rule", () => {
    const report = analyzeWithEpisodes([episode(700), episode(900)]);
    const verdict = report.insights.find(
      (i) => i.id === "episode:antimage:chain-controlled-fight",
    );
    expect(verdict).toBeDefined();
    expect(verdict?.severity).toBe("major");
    expect(verdict?.kind).toBe("coaching");
    expect(verdict?.lesson?.source).toBe("episode-rule");
    expect(verdict?.timestamps).toEqual([700, 900]);
    expect(verdict?.refs?.lessonWhy).toEqual({
      rule: "episode:antimage:chain-controlled-fight",
      field: "why",
    });
    // The verdict LEADS its severity group and the narrative.
    const firstMajor = report.insights.find((i) => i.severity === "major");
    expect(firstMajor?.id).toBe("episode:antimage:chain-controlled-fight");
    expect(report.narrative.startsWith(verdict!.title)).toBe(true);
    expect(validateReportLessonGate(report).passed).toBe(true);
  });

  it("one matching episode makes a minor verdict, and the locale re-renders rule text", () => {
    const report = analyzeWithEpisodes([episode(700)], "uk");
    const verdict = report.insights.find(
      (i) => i.id === "episode:antimage:chain-controlled-fight",
    );
    expect(verdict?.severity).toBe("minor");
    expect(verdict?.lesson?.why).toContain("Виживання Анті-мейджа");
    expect(validateReportLessonGate(report).passed).toBe(true);
  });

  it("coherence rule #1: a verdict drops the kill-participation strength", () => {
    // Rebuild the AM contradiction: high kill participation (strength) next
    // to a death-pattern verdict. Team kills 10, the player in 8 of them.
    const withParticipation = (
      episodes: import("../domain/episodeFacts").EpisodeFacts[],
    ) => {
      const player = makePlayer();
      player.kills = 7;
      player.assists = 2;
      const match = makeMatch(player);
      for (const p of match.players) {
        if (
          p.isRadiant === player.isRadiant &&
          p.steamAccountId !== TARGET_STEAM_ID
        ) {
          p.kills = 1;
        }
      }
      // team kills 7 + 4×1 = 11 ≥ 10; share (7+2)/11 ≈ 0.82 ≥ 0.7 → strength.
      return analyzeMatch({
        match,
        steamAccountId: TARGET_STEAM_ID,
        bracket: "legend",
        role: "pos1",
        benchmark: makeBenchmark(),
        episodes,
      });
    };
    const without = withParticipation([]);
    expect(
      without.insights.find((i) => i.id === "macro.kill-participation")
        ?.severity,
    ).toBe("strength");
    const withVerdict = withParticipation([episode(700), episode(900)]);
    expect(
      withVerdict.insights.find(
        (i) => i.id === "macro.kill-participation" && i.severity === "strength",
      ),
    ).toBeUndefined();
  });

  it("selects up to 4 episodes: rule-fired first, then by price, digest honest", () => {
    const quiet = (t: number, gold: number) =>
      episode(t, {
        presence: {
          enemiesSameRegion: 1,
          alliesSameRegion: 0,
          enemyCorpsesRejected: 0,
          enemiesSampled: 5,
        },
        control: { unionDisabledSeconds: 0, disableCount: 0, kinds: [] },
        price: { goldLost: gold },
      });
    const report = analyzeWithEpisodes([
      quiet(100, 50),
      quiet(200, 400),
      quiet(300, 10),
      quiet(400, 90),
      episode(900, { price: { goldLost: 5 } }), // fired, cheapest — still first
    ]);
    expect(report.episodes).toHaveLength(4);
    expect(report.episodes?.[0]?.firedRuleIds).toEqual([
      "episode:antimage:chain-controlled-fight",
    ]);
    expect(report.episodes?.map((e) => e.clockSeconds)).toEqual([
      900, 200, 400, 100,
    ]);
    // Digest mirrors factors; absence survives (quiet episodes carry no
    // surprise factor, so no visibleToEnemy key).
    expect(report.episodes?.[1]?.goldLost).toBe(400);
    expect(report.episodes?.[1]?.visibleToEnemy).toBeUndefined();
  });

  it("no episodes input ⇒ no block, no verdicts — the pre-episode pipeline byte for byte", () => {
    const report = analyzeFixture();
    expect(report.episodes).toBeUndefined();
    expect(report.insights.some((i) => i.id.startsWith("episode:"))).toBe(
      false,
    );
  });
});

describe("verdict evidence — the pre-horn sign survives (SPEC-0070 review)", () => {
  it("renders a pre-horn death's clock with its minus", () => {
    const report = analyzeMatch({
      match: makeMatch(makePlayer()),
      steamAccountId: TARGET_STEAM_ID,
      bracket: "legend",
      role: "pos1",
      benchmark: makeBenchmark(),
      episodes: [
        {
          deathIndex: 0,
          victimHeroId: 1,
          slot: 0,
          timeSeconds: 30,
          clockSeconds: -20,
          preHorn: true,
          partial: true,
          presence: {
            enemiesSameRegion: 3,
            alliesSameRegion: 0,
            enemyCorpsesRejected: 0,
            enemiesSampled: 5,
          },
          control: {
            unionDisabledSeconds: 3,
            disableCount: 1,
            kinds: ["stun"],
          },
        },
      ],
    });
    const verdict = report.insights.find(
      (i) => i.lesson?.source === "episode-rule",
    );
    expect(verdict?.evidence).toContain("-0:20");
  });
});
