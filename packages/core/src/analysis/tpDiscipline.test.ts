import { describe, expect, it } from "vitest";

import type { TpZeroCell } from "../domain/itemBenchmark";
import type { PlayerPerformance } from "../domain/match";
import type { DerivedItemPurchase } from "../domain/replayDerived";
import { tpDiscipline, type DetectorContext } from "./detectors";
import { OBSERVATION_ADVICE_BLACKLIST } from "./lessonGate";
import {
  TP_MIN_GAME_SECONDS,
  TP_SCROLL_KEY,
  coarseRoleOf,
  dedupedTpCount,
  findTpZero,
} from "./tpDiscipline";

const VIEWER = 14;
const CELL: TpZeroCell = {
  sampleSize: 462,
  zeroShare: 0.167,
  ratePer30P50: 1.66,
};

function purchase(over: Partial<DerivedItemPurchase>): DerivedItemPurchase {
  return {
    timeSeconds: 500,
    clockSeconds: 400,
    item: TP_SCROLL_KEY,
    buyerHeroId: VIEWER,
    ...over,
  };
}

const baseInput = {
  viewerHeroId: VIEWER,
  durationSeconds: 2100,
  role: "core" as const,
  bracketPair: "legend" as const,
  cell: CELL,
};

describe("findTpZero (SPEC-0043)", () => {
  it("fires on a long game with no TP purchase at all, carrying the cell", () => {
    const finding = findTpZero({
      ...baseInput,
      // A non-TP purchase proves the stream is present and the player shopped.
      itemPurchases: [purchase({ item: "item_tango" })],
    });
    expect(finding).toEqual({
      durationSeconds: 2100,
      role: "core",
      bracketPair: "legend",
      cell: CELL,
    });
  });

  it("stays silent when any TP was bought in the window", () => {
    const finding = findTpZero({
      ...baseInput,
      itemPurchases: [purchase({})],
    });
    expect(finding).toBeUndefined();
  });

  it("stays silent on a PRE-HORN-only TP buy — «жодного» would be false", () => {
    // The window count is 0 (clock < 0 is outside the completeness window),
    // but the log still shows a TP purchase, so the claim may not ship. This
    // is the one-sided guard: the table's zero share never sees pre-horn
    // events either, so silence here only makes the finder quieter.
    const finding = findTpZero({
      ...baseInput,
      itemPurchases: [purchase({ clockSeconds: -60 })],
    });
    expect(finding).toBeUndefined();
  });

  it(`stays silent under ${TP_MIN_GAME_SECONDS} s — a stomp is not a habit`, () => {
    const finding = findTpZero({
      ...baseInput,
      durationSeconds: TP_MIN_GAME_SECONDS - 1,
      itemPurchases: [],
    });
    expect(finding).toBeUndefined();
  });

  it("stays silent with no admitted cell — no fallback constant exists", () => {
    const finding = findTpZero({
      ...baseInput,
      cell: undefined,
      itemPurchases: [],
    });
    expect(finding).toBeUndefined();
  });

  it("fires on an empty stream: the parser looked, nobody bought", () => {
    // [] is a real answer, distinct from `undefined` (which never reaches the
    // finder — the analyzer stays silent without the stream).
    const finding = findTpZero({ ...baseInput, itemPurchases: [] });
    expect(finding).toBeDefined();
  });
});

describe("dedupedTpCount — the one counting rule", () => {
  it("drops what cannot be two clicks: identical exact timeSeconds", () => {
    const count = dedupedTpCount(
      [purchase({ timeSeconds: 500.25 }), purchase({ timeSeconds: 500.25 })],
      VIEWER,
      2100,
    );
    expect(count).toBe(1);
  });

  it("keeps an honest same-second double-buy (same clock, two instants)", () => {
    // The probe measured 9.80% of TP events as same-second pairs and only
    // 0.04% as same-instant — a clock-key dedup would delete real purchases.
    const count = dedupedTpCount(
      [
        purchase({ timeSeconds: 500.25, clockSeconds: 400 }),
        purchase({ timeSeconds: 500.71, clockSeconds: 400 }),
      ],
      VIEWER,
      2100,
    );
    expect(count).toBe(2);
  });

  it("clamps the window to [0, durationSeconds] and to the buyer and item", () => {
    const count = dedupedTpCount(
      [
        purchase({ clockSeconds: 0, timeSeconds: 90 }), // in — the edge
        purchase({ clockSeconds: -5, timeSeconds: 85 }), // out — pre-horn
        purchase({ clockSeconds: 2200, timeSeconds: 2345 }), // out — past end
        purchase({ buyerHeroId: 99, timeSeconds: 700 }), // out — not the buyer
        purchase({ item: "item_tango", timeSeconds: 800 }), // out — not a TP
      ],
      VIEWER,
      2100,
    );
    expect(count).toBe(1);
  });
});

describe("coarseRoleOf — resolved through the one seam, or excluded", () => {
  it("is core for a vendor-lane core and for pos1-3", () => {
    expect(coarseRoleOf({ laneRole: "core" })).toBe("core");
    expect(coarseRoleOf({ role: "pos2" })).toBe("core");
  });

  it("is support for the support laneRoles and pos4/5", () => {
    expect(coarseRoleOf({ laneRole: "hard-support" })).toBe("support");
    expect(coarseRoleOf({ role: "pos4" })).toBe("support");
  });

  it("is undefined — EXCLUDED, never defaulted — when neither field exists", () => {
    expect(coarseRoleOf({})).toBeUndefined();
  });
});

describe("tpDiscipline detector — the observation and its copy", () => {
  const player: PlayerPerformance = {
    steamAccountId: 1,
    heroId: VIEWER,
    isRadiant: true,
    won: false,
    kills: 2,
    deaths: 5,
    assists: 7,
    goldPerMinute: 380,
    experiencePerMinute: 420,
    lastHits: 140,
    denies: 3,
  };
  const ctx = (locale?: "en" | "uk"): DetectorContext => ({
    durationSeconds: 2262,
    bracket: "ancient",
    role: "pos1",
    teamKills: 20,
    ...(locale === undefined ? {} : { locale }),
    tpDiscipline: {
      durationSeconds: 2262,
      role: "core",
      bracketPair: "legend",
      cell: { sampleSize: 606, zeroShare: 0.1964, ratePer30P50: 1.64 },
    },
  });

  it("emits a minor observation with the standing's numbers, no lesson", () => {
    const finding = tpDiscipline(player, ctx());
    expect(finding?.insight.id).toBe("items.tp-discipline");
    expect(finding?.insight.kind).toBe("observation");
    expect(finding?.insight.severity).toBe("minor");
    expect(finding?.insight.phase).toBe("macro");
    expect(finding?.insight.lesson).toBeUndefined();
    expect(finding?.focus).toBeUndefined();
    // The evidence must let the player verify every clause: the game length,
    // the one-in-N standing, the share, the sample, the pool median.
    expect(finding?.insight.evidence).toContain("38");
    expect(finding?.insight.evidence).toContain("606");
    expect(finding?.insight.evidence).toContain("19.6");
    expect(finding?.insight.evidence).toContain("1.6");
    expect(finding?.insight.evidence).toContain("one game in 5");
  });

  it("stays silent when the analyzer resolved nothing", () => {
    const silentCtx = { ...ctx() };
    delete silentCtx.tpDiscipline;
    expect(tpDiscipline(player, silentCtx)).toBeUndefined();
  });

  it("keeps the copy clean in BOTH locales — blacklist, and the two banned framings", () => {
    for (const locale of ["en", "uk"] as const) {
      const finding = tpDiscipline(player, ctx(locale));
      const text =
        `${finding?.insight.title} ${finding?.insight.evidence}`.toLowerCase();
      for (const phrase of OBSERVATION_ADVICE_BLACKLIST) {
        expect(text).not.toContain(phrase);
      }
      // SPEC-0040's copy rules, restated by SPEC-0043 §B.
      expect(text).not.toContain("percentile");
      expect(text).not.toContain("at your rank");
      // «купив», ніколи «використав»: the stream knows purchases only.
      expect(text).not.toContain("використ");
      expect(text).not.toContain(" used ");
    }
  });

  it("says it in Ukrainian with the same numbers", () => {
    const finding = tpDiscipline(player, ctx("uk"));
    expect(finding?.insight.title).toBe(
      "Ціла гра без жодного купленого телепорту",
    );
    expect(finding?.insight.evidence).toContain("одна така гра з 5");
    expect(finding?.insight.evidence).toContain("606");
  });
});
