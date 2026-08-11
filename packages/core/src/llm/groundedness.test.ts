import { describe, expect, it } from "vitest";

import type { CoachInsight } from "../domain/report";
import { analyzeMessages } from "../i18n/analyze";
import type { NarrativeRequest } from "./coach";
import { verifyNarrativeGrounded } from "./groundedness";

const insight = (overrides: Partial<CoachInsight> = {}): CoachInsight => ({
  id: "laning.last-hits",
  phase: "laning",
  severity: "strength",
  kind: "observation",
  title: "Strong lane economy",
  evidence: "58 last hits at 10:00 as pos3.",
  timestamps: [600],
  ...overrides,
});

const request = (
  overrides: Partial<NarrativeRequest> = {},
): NarrativeRequest => ({
  role: "pos3",
  bracket: "crusader",
  insights: [
    insight(),
    insight({
      id: "macro.deaths",
      severity: "major",
      title: "Too many deaths",
      evidence: "9 deaths against a bracket average of 5.2.",
      metric: { value: 9, benchmark: 5.2, unit: "deaths" },
      timestamps: [],
    }),
  ],
  focus: {
    text: "Finish with at most 5 deaths next game.",
    metricId: "deaths",
    comparator: "<=",
    target: 5,
    insightId: "macro.deaths",
  },
  ...overrides,
});

describe("verifyNarrativeGrounded", () => {
  it("passes a narrative whose numbers all trace to findings", () => {
    const result = verifyNarrativeGrounded(
      "Your lane economy was excellent — 58 last hits by 10:00 set the tone. " +
        "The biggest gap is deaths: 9 against a bracket average of 5.2. " +
        "Next game, finish with at most 5 deaths.",
      request(),
    );
    expect(result.violations).toEqual([]);
    expect(result.grounded).toBe(true);
  });

  it("accepts reformatted numbers: minutes from a clock, rounded benchmark", () => {
    const result = verifyNarrativeGrounded(
      "By minute 10 you had 58 last hits, a real strength for this bracket. " +
        "You died 9 times where similar players average about 5 — that is the gap to close. " +
        "The focus is finishing with 5 deaths or fewer.",
      request(),
    );
    expect(result.violations).toEqual([]);
    expect(result.grounded).toBe(true);
  });

  it("does not whitelist digit runs of a decimal (5.2 must not ground a bare 2)", () => {
    const result = verifyNarrativeGrounded(
      "You had 58 last hits at 10:00, but your gold lead at 2 minutes evaporated after 9 deaths versus 5.2.",
      request(),
    );
    expect(result.grounded).toBe(false);
    expect(result.violations).toEqual([
      expect.objectContaining({
        kind: "ungrounded-number",
        detail: expect.stringContaining('"2"'),
      }),
    ]);
  });

  it("rejects a number that appears in no finding", () => {
    const result = verifyNarrativeGrounded(
      "You had 58 last hits at 10:00 and your GPM of 612 was solid, though 9 deaths versus 5.2 hurt.",
      request(),
    );
    expect(result.grounded).toBe(false);
    expect(result.violations).toEqual([
      expect.objectContaining({
        kind: "ungrounded-number",
        detail: expect.stringContaining("612"),
      }),
    ]);
  });

  it("rejects banned filler phrases regardless of numbers", () => {
    const result = verifyNarrativeGrounded(
      "You had 58 last hits at 10:00 and 9 deaths versus 5.2 — you should ward more and stay confident.",
      request(),
    );
    expect(result.grounded).toBe(false);
    expect(result.violations).toContainEqual(
      expect.objectContaining({ kind: "banned-phrase" }),
    );
  });

  it("rejects empty or too-short narratives", () => {
    const result = verifyNarrativeGrounded("   ok.  ", request());
    expect(result.grounded).toBe(false);
    expect(result.violations).toEqual([
      expect.objectContaining({ kind: "empty" }),
    ]);
  });

  it("rejects a narrative above the length cap", () => {
    const narrative = `You had 58 last hits at 10:00. ${"The lane economy kept the tone for the whole game. ".repeat(30)}`;
    const result = verifyNarrativeGrounded(narrative, request());
    expect(result.grounded).toBe(false);
    expect(result.violations).toEqual([
      expect.objectContaining({ kind: "too-long" }),
    ]);
  });

  it("grounds timestamps in both raw seconds and clock form", () => {
    const result = verifyNarrativeGrounded(
      "The pattern shows up around 10:00 — 58 last hits, 9 deaths versus 5.2. Aim for 5 deaths max.",
      request(),
    );
    expect(result.grounded).toBe(true);
  });

  it("grounds numbers echoed from the focus text and target", () => {
    const result = verifyNarrativeGrounded(
      "58 last hits by 10:00 as pos3 set the tone. 9 deaths against a bracket average of 5.2 is the gap. Finish with at most 5 deaths next game.",
      request(),
    );
    expect(result.violations).toEqual([]);
    expect(result.grounded).toBe(true);
  });

  it("tolerates an absent focus (report with no measurable target)", () => {
    const result = verifyNarrativeGrounded(
      "58 last hits by 10:00 as pos3 was the standout. 9 deaths against a bracket average of 5.2 is the number to watch.",
      request({ focus: undefined }),
    );
    expect(result.violations).toEqual([]);
    expect(result.grounded).toBe(true);
  });

  // SPEC-0003 extension: advice semantics must trace to a coaching insight.
  it("rejects an advice sentence when the findings are observation-only", () => {
    const result = verifyNarrativeGrounded(
      "You had 58 last hits at 10:00. With 9 deaths versus 5.2, die less in the laning stage.",
      request(),
    );
    expect(result.grounded).toBe(false);
    expect(result.violations).toContainEqual(
      expect.objectContaining({ kind: "unbacked-advice" }),
    );
  });

  it('rejects English "next time" advice the same as the Ukrainian marker', () => {
    const result = verifyNarrativeGrounded(
      "You had 58 last hits at 10:00 — a real strength. Next time, aim to keep that same pace from the first wave.",
      request(),
    );
    expect(result.grounded).toBe(false);
    expect(result.violations).toContainEqual(
      expect.objectContaining({ kind: "unbacked-advice" }),
    );
  });

  it("allows the same advice sentence when a coaching insight backs it", () => {
    const coached = request();
    coached.insights = [
      coached.insights[0]!,
      insight({
        id: "macro.deaths",
        severity: "major",
        kind: "coaching",
        title: "Too many deaths",
        evidence: "9 deaths against a bracket average of 5.2.",
        lesson: {
          why: "9 deaths against a bracket average of 5.2 fed the enemy tempo.",
          action: "Die less in the laning stage: at most 1 death before 10:00.",
          source: "explicit-rule",
        },
        metric: { value: 9, benchmark: 5.2, unit: "deaths" },
        timestamps: [],
      }),
    ];
    const result = verifyNarrativeGrounded(
      "You had 58 last hits at 10:00. With 9 deaths versus 5.2, die less in the laning stage: at most 1 death before 10:00.",
      coached,
    );
    expect(result.violations).toEqual([]);
    expect(result.grounded).toBe(true);
  });

  it("rejects numberless advice about another topic even when a coaching insight exists (SPEC-0005 scope fix)", () => {
    const coached = request();
    coached.insights = [
      insight({
        id: "macro.deaths",
        severity: "major",
        kind: "coaching",
        title: "Too many deaths",
        evidence: "9 deaths against a bracket average of 5.2.",
        lesson: {
          why: "9 deaths against a bracket average of 5.2 fed the enemy tempo.",
          action: "Die at most 5 times next game.",
          source: "bracket-comparison",
        },
        timestamps: [],
      }),
    ];
    // One coaching insight about deaths must NOT license invented advice
    // about rotations — the sentence carries no number from any lesson.
    const result = verifyNarrativeGrounded(
      "9 deaths against a bracket average of 5.2 fed the enemy tempo. You should also rotate out of lane after pushing the wave.",
      coached,
    );
    expect(result.grounded).toBe(false);
    expect(result.violations).toContainEqual(
      expect.objectContaining({ kind: "unbacked-advice" }),
    );
  });

  it("whitelists numbers from a coaching lesson's why/action", () => {
    const coached = request({
      insights: [
        insight({
          id: "macro.vision",
          severity: "major",
          kind: "coaching",
          title: "The team played blind",
          evidence: "2 observer wards in 45:00.",
          lesson: {
            why: "2 observer wards in 45:00 left every rotation unseen.",
            action:
              "Place a fresh observer before each Roshan window, 4 per game minimum.",
            source: "explicit-rule",
          },
          timestamps: [],
        }),
      ],
      focus: undefined,
    });
    const result = verifyNarrativeGrounded(
      "2 observer wards in 45:00 left rotations unseen — place a fresh observer before each Roshan window, 4 per game minimum.",
      coached,
    );
    expect(result.violations).toEqual([]);
    expect(result.grounded).toBe(true);
  });
});

describe("narrative causality gate — IMP is never evidence", () => {
  /**
   * Adds an IMP observation so "-30" itself is a grounded number.
   *
   * SYNTHETIC since SPEC-0051: no detector emits `macro.imp` any more. The
   * fixture stays because the gate it exercises stays — it now guards against
   * a model that invents an IMP sentence, and grounding the number here is
   * what isolates the CAUSALITY check from the ungrounded-number one.
   */
  const withImp = (overrides: Partial<NarrativeRequest> = {}) => {
    const base = request(overrides);
    base.insights = [
      ...base.insights,
      insight({
        id: "macro.imp",
        severity: "minor",
        title: "Impact landed below expectation",
        evidence:
          "IMP -30 for this match (STRATZ contribution score, −100..100).",
        timestamps: [],
      }),
    ];
    return base;
  };

  it("rejects a causal claim about IMP even when every number is grounded", () => {
    const result = verifyNarrativeGrounded(
      "You had 58 last hits at 10:00. Your 9 deaths versus 5.2 led to IMP -30. Finish with at most 5 deaths next game.",
      withImp(),
    );
    expect(result.grounded).toBe(false);
    expect(result.violations).toContainEqual(
      expect.objectContaining({
        kind: "causal-imp",
        detail: expect.stringContaining('"led to"'),
      }),
    );
  });

  it("rejects the Ukrainian causal framing of IMP", () => {
    const result = verifyNarrativeGrounded(
      "Сильна лінія — 58 ластхітів на 10:00. IMP -30, бо ти забагато вмирав: 9 смертей проти 5.2.",
      withImp(),
    );
    expect(result.grounded).toBe(false);
    expect(result.violations).toContainEqual(
      expect.objectContaining({ kind: "causal-imp" }),
    );
  });

  it("passes IMP stated as a standalone headline fact", () => {
    const result = verifyNarrativeGrounded(
      "You had 58 last hits at 10:00 and finished with IMP -30. The 9 deaths versus 5.2 are the number to watch. Finish with at most 5 deaths next game.",
      withImp(),
    );
    expect(result.violations).toEqual([]);
    expect(result.grounded).toBe(true);
  });

  it("leaves causal connectives in non-IMP sentences to the other checks", () => {
    const result = verifyNarrativeGrounded(
      "You had 58 last hits at 10:00 because your lane discipline held. IMP -30 is the headline. 9 deaths versus 5.2 is the gap.",
      withImp(),
    );
    expect(result.violations).toEqual([]);
    expect(result.grounded).toBe(true);
  });

  it('catches the plural "IMPs" the same as "IMP"', () => {
    const result = verifyNarrativeGrounded(
      "You had 58 last hits at 10:00. Low IMPs like -30 resulted in a harsher read than the game deserved.",
      withImp(),
    );
    expect(result.grounded).toBe(false);
    expect(result.violations).toContainEqual(
      expect.objectContaining({ kind: "causal-imp" }),
    );
  });

  it('never mistakes "important"/"improve" for an IMP mention', () => {
    const result = verifyNarrativeGrounded(
      "Your lane improvement was important because 58 last hits at 10:00 set the tone. 9 deaths versus 5.2 is the gap to close.",
      request(),
    );
    expect(result.violations).toEqual([]);
    expect(result.grounded).toBe(true);
  });
});

describe("SPEC-0007 — the gate is bilingual", () => {
  it("rejects Ukrainian generic filler", () => {
    const result = verifyNarrativeGrounded(
      "58 ластхітів на 10:00 — сильна лінія. Але далі просто фарми краще і буде перемога.",
      request(),
    );
    expect(result.grounded).toBe(false);
    expect(result.violations.some((v) => v.kind === "banned-phrase")).toBe(
      true,
    );
  });

  it("rejects a Ukrainian advice sentence with no coaching number behind it", () => {
    const result = verifyNarrativeGrounded(
      "58 ластхітів на 10:00 — сильна лінія. Тобі потрібно ставити перший вард раніше.",
      request(),
    );
    expect(result.grounded).toBe(false);
    expect(result.violations.some((v) => v.kind === "unbacked-advice")).toBe(
      true,
    );
  });

  it("passes a fully grounded Ukrainian narrative", () => {
    const result = verifyNarrativeGrounded(
      "Сильна лінія — 58 ластхітів на 10:00. Головне спостереження: 9 смертей проти середніх 5.2 у брекеті. Наступна гра: щонайбільше 5 смертей.",
      request(),
    );
    expect(result.violations).toEqual([]);
    expect(result.grounded).toBe(true);
  });

  // SPEC-0009: the farm sentence is the first evidence the narrator sees that
  // carries a DERIVED number (the percentage) and a bare sample size. Both are
  // number tokens the gate traces, so a rephrasing has to survive them.
  const farmRequest = (): NarrativeRequest =>
    request({
      insights: [
        insight({
          id: "mid.farm",
          phase: "mid",
          severity: "major",
          title: "Farm speed behind your bracket",
          evidence:
            "202 last hits at 35:00 vs ~290 for the Legend+Ancient pos1 pool on this hero (n=9280, -30%).",
          metric: { value: 202, benchmark: 290, unit: "cs" },
          timestamps: [],
        }),
      ],
      focus: undefined,
    });

  it("passes an LLM rephrasing of the farm sentence, percentage and all", () => {
    const result = verifyNarrativeGrounded(
      "By 35:00 you had 202 last hits against ~290 for the Legend+Ancient pos1 pool on this hero (n=9280) — 30% behind.",
      farmRequest(),
    );
    expect(result.violations).toEqual([]);
    expect(result.grounded).toBe(true);
  });

  it("rejects a farm narrative that rounds the gap into a number nobody computed", () => {
    const result = verifyNarrativeGrounded(
      "By 35:00 you had 202 last hits — roughly 45% behind the pool.",
      farmRequest(),
    );
    expect(result.grounded).toBe(false);
    expect(result.violations.some((v) => v.kind === "ungrounded-number")).toBe(
      true,
    );
  });
});

describe("player-story acknowledgment strip (SPEC-0018)", () => {
  const STORY = "Мене вбили 8 разів через пінг, грай обережніше не виходило.";
  const withStory = (overrides: Partial<NarrativeRequest> = {}) =>
    request({ locale: "uk", playerStory: STORY, ...overrides });
  const ack = analyzeMessages.uk.storyAcknowledgment(STORY);

  it("passes a narrative whose ONLY story text is the byte-exact acknowledgment", () => {
    // The quoted story carries a foreign number (8) and a banned phrase
    // («грай обережніше») — both are the player's words, not the narrator's.
    const result = verifyNarrativeGrounded(
      `${ack} 58 last hits at 10:00 as pos3 — 9 deaths against 5.2.`,
      withStory(),
    );
    expect(result.violations).toEqual([]);
    expect(result.grounded).toBe(true);
  });

  it("still rejects story numbers echoed OUTSIDE the acknowledgment — the reserved trap", () => {
    const result = verifyNarrativeGrounded(
      `${ack} You died 8 times, the data shows — with 58 last hits at 10:00 as pos3.`,
      withStory(),
    );
    expect(result.grounded).toBe(false);
    expect(
      result.violations.some(
        (v) => v.kind === "ungrounded-number" && v.detail.includes('"8"'),
      ),
    ).toBe(true);
  });

  it("does not strip a paraphrased acknowledgment — only the catalog's byte-exact sentence", () => {
    const result = verifyNarrativeGrounded(
      `Твоя версія: мене вбили 8 разів через пінг. 58 last hits at 10:00.`,
      withStory(),
    );
    expect(result.grounded).toBe(false);
  });

  it("is inert without a story — the request stays byte-identical to today", () => {
    const result = verifyNarrativeGrounded(
      "58 last hits at 10:00 as pos3 — 9 deaths against 5.2.",
      request(),
    );
    expect(result.grounded).toBe(true);
  });
});
