import { describe, expect, it } from "vitest";

import { heroName } from "../domain/heroNames";
import type { CoachInsight, Report } from "../domain/report";
import { storyMessages } from "../i18n/story";
import { renderStructuredReport, structureReport } from "./structuredReport";
import {
  classifyStoryClaims,
  renderStoryEngagement,
  selectClaimEvidence,
} from "./storyClaims";

/**
 * The behavioural traps only. The 12 hand-labels are pinned in
 * `eval/claimTags.test.ts`, which reads the case FILES the acceptance
 * criterion names — core may not touch `node:fs`. Two copies of the same
 * table would be two places to "fix" a failing classifier.
 */

describe("classifyStoryClaims", () => {
  it("tags nothing when there is no story", () => {
    // The free regression case: 8678912769 carries no `playerStory`, so «no
    // story ⇒ no block» costs nothing to pin.
    expect(classifyStoryClaims(undefined)).toEqual([]);
  });

  it("tags nothing on a story with no marker", () => {
    expect(classifyStoryClaims("Просто невдала гра, буває.")).toEqual([]);
  });

  it("does not read the player's own movement as a rotation claim", () => {
    // The trap two frozen stories set: «помилки в пересуваннях по карті» and
    // «куди пересуватись» are about the player walking, not about enemy
    // ganks. Tagging them C3 would put enemy rotation deaths next to a
    // sentence that never mentioned them.
    expect(classifyStoryClaims("помилки в пересуваннях по карті")).toEqual([]);
    expect(classifyStoryClaims("наперед думати, куди пересуватись")).toEqual(
      [],
    );
  });

  it("does not read a lane verdict about weak enemies as unmeasurable", () => {
    // «вороги слабше стояли лінію» is C1. A bare «слабш» marker on C7 would
    // steal it, which is why C7's markers are noun phrases.
    expect(classifyStoryClaims("вороги слабше стояли лінію")).toEqual(["C1"]);
  });
});

const insight = (id: string): CoachInsight =>
  ({ id, kind: "observation", severity: "minor" }) as CoachInsight;

describe("selectClaimEvidence — C3 rotation deaths", () => {
  it("states the measured count, and links the insight when it survived", () => {
    expect(
      selectClaimEvidence({
        tags: ["C3"],
        role: "pos3",
        insights: [insight("macro.rotation-death")],
        measuredFacts: { rotationDeaths: 3 },
      }).claims,
    ).toEqual([
      {
        tag: "C3",
        fact: { kind: "rotation-deaths", count: 3 },
        insightId: "macro.rotation-death",
      },
    ]);
  });

  it("states a measured ZERO, because the count does not come from the cap", () => {
    // This is the case that was wrong before: the count is read from
    // `measuredFacts`, not from the display-capped insight list, so «0» here
    // means the detector ran and found none — never «it fired and was
    // trimmed».
    expect(
      selectClaimEvidence({
        tags: ["C3"],
        role: "pos3",
        insights: [],
        measuredFacts: { rotationDeaths: 0 },
      }).claims,
    ).toEqual([{ tag: "C3", fact: { kind: "rotation-deaths", count: 0 } }]);
  });

  it("states the count even when the insight lost its slot to the cap", () => {
    // The regression the review caught: three rotation deaths measured, the
    // insight trimmed away, and the block must still say three.
    expect(
      selectClaimEvidence({
        tags: ["C3"],
        role: "pos3",
        insights: [],
        measuredFacts: { rotationDeaths: 3 },
      }).claims,
    ).toEqual([{ tag: "C3", fact: { kind: "rotation-deaths", count: 3 } }]);
  });

  it("says «not covered» when the mechanism never ran", () => {
    expect(
      selectClaimEvidence({
        tags: ["C3"],
        role: "pos3",
        insights: [],
        measuredFacts: {},
      }).claims[0],
    ).toEqual({ tag: "C3", note: "not-covered" });
  });
});

describe("selectClaimEvidence — C1 lane verdict (wave E2)", () => {
  const laneCs = {
    mine: 32,
    opponent: { lastHits: 61, heroId: 14 },
    bracket: 62.86,
  };

  it("prefers the lane opponent — the same game and the same patch", () => {
    expect(
      selectClaimEvidence({
        tags: ["C1"],
        role: "pos1",
        insights: [insight("laning.lane-cs-diff")],
        measuredFacts: { laneCs, laningDeaths: 3 },
      }).claims,
    ).toEqual([
      {
        tag: "C1",
        fact: {
          kind: "lane-cs-vs-opponent",
          mine: 32,
          opponent: 61,
          opponentHeroId: 14,
        },
        insightId: "laning.lane-cs-diff",
      },
    ]);
  });

  it("falls to the bracket average when the pairing was ambiguous", () => {
    expect(
      selectClaimEvidence({
        tags: ["C1"],
        role: "pos1",
        insights: [],
        measuredFacts: {
          laneCs: { mine: 32, bracket: 62.86 },
          laningDeaths: 3,
        },
      }).claims[0],
    ).toEqual({
      tag: "C1",
      fact: { kind: "lane-cs-vs-bracket", mine: 32, bracket: 62.86 },
    });
  });

  it("falls to the laning deaths when no creep score exists", () => {
    expect(
      selectClaimEvidence({
        tags: ["C1"],
        role: "pos1",
        insights: [],
        measuredFacts: { laningDeaths: 3 },
      }).claims[0],
    ).toEqual({
      tag: "C1",
      fact: { kind: "laning-deaths", count: 3 },
    });
  });

  it("states a laning-death count the DETECTOR is silent about", () => {
    // `laning.deaths` returns undefined at exactly one death. That silence is
    // a display threshold; the lane still had one death and the block says so.
    expect(
      selectClaimEvidence({
        tags: ["C1"],
        role: "pos2",
        insights: [],
        measuredFacts: { laningDeaths: 1 },
      }).claims[0],
    ).toEqual({ tag: "C1", fact: { kind: "laning-deaths", count: 1 } });
  });

  it("says «not applicable» on a support, WITH the numbers in hand", () => {
    // The founder decision this wave turns on: the role gate stops the whole
    // class, not just the two creep-score rungs. The facts below are all
    // present and the answer is still a sentence about the role — a death
    // count answers «did you die», not «who won the lane».
    for (const role of ["pos4", "pos5"] as const) {
      expect(
        selectClaimEvidence({
          tags: ["C1"],
          role,
          insights: [],
          measuredFacts: { laneCs, laningDeaths: 1 },
        }).claims[0],
      ).toEqual({ tag: "C1", note: "not-applicable" });
    }
  });

  it("says «not covered» for a core whose match carries no lane numbers", () => {
    // A different fact from the support case, and it gets a different
    // sentence: here the mechanism applies and the data is missing.
    expect(
      selectClaimEvidence({
        tags: ["C1"],
        role: "pos1",
        insights: [],
        measuredFacts: { rotationDeaths: 2 },
      }).claims[0],
    ).toEqual({ tag: "C1", note: "not-covered" });
  });
});

describe("selectClaimEvidence — C4 space and C6 closeness (wave E3)", () => {
  it("states the runs and the enemy attention they drew", () => {
    expect(
      selectClaimEvidence({
        tags: ["C4"],
        role: "pos3",
        insights: [insight("macro.space-creation")],
        measuredFacts: { spacePressure: { runCount: 2, enemySeconds: 153 } },
      }).claims,
    ).toEqual([
      {
        tag: "C4",
        fact: { kind: "space-pressure", runCount: 2, enemySeconds: 153 },
        insightId: "macro.space-creation",
      },
    ]);
  });

  it("states a measured ZERO for a match the finder judged and rejected", () => {
    // `[]` from the finder means «judged, none qualified» and reaches here as
    // runCount 0. Saying nothing would lose the only honest answer available.
    expect(
      selectClaimEvidence({
        tags: ["C4"],
        role: "pos3",
        insights: [],
        measuredFacts: { spacePressure: { runCount: 0, enemySeconds: 0 } },
      }).claims[0],
    ).toEqual({
      tag: "C4",
      fact: { kind: "space-pressure", runCount: 0, enemySeconds: 0 },
    });
  });

  it("says «not covered» for C4 when there was no playback to judge", () => {
    expect(
      selectClaimEvidence({
        tags: ["C4"],
        role: "pos3",
        insights: [],
        measuredFacts: {},
      }).claims[0],
    ).toEqual({ tag: "C4", note: "not-covered" });
  });

  it("states the peak lead, its minute, and the finish", () => {
    // No `insightId`: no detector reads the net-worth curve, so this block is
    // the only place the number is said. That is the honest state, not a gap.
    expect(
      selectClaimEvidence({
        tags: ["C6"],
        role: "pos5",
        insights: [],
        measuredFacts: {
          networthSwing: {
            peakLead: 11241,
            peakLeadMinute: 43,
            finalLead: -14521,
          },
        },
      }).claims[0],
    ).toEqual({
      tag: "C6",
      fact: {
        kind: "networth-swing",
        peakLead: 11241,
        peakLeadMinute: 43,
        finalLead: -14521,
      },
    });
  });

  it("says «not covered» for C6 when the vendor served no curve", () => {
    expect(
      selectClaimEvidence({
        tags: ["C6"],
        role: "pos5",
        insights: [],
        measuredFacts: {},
      }).claims[0],
    ).toEqual({ tag: "C6", note: "not-covered" });
  });
});

describe("selectClaimEvidence — the classes no wave serves yet", () => {
  it("says «not measured» for every unserved class", () => {
    for (const tag of ["C2", "C5", "C7"] as const) {
      expect(
        selectClaimEvidence({
          tags: [tag],
          role: "pos1",
          insights: [],
          measuredFacts: { rotationDeaths: 0 },
        }).claims[0],
      ).toEqual({ tag, note: "not-measured" });
    }
  });

  it("caps the block at two claims — the story is 500 chars, not a lecture", () => {
    const engagement = selectClaimEvidence({
      tags: ["C1", "C3", "C7"],
      role: "pos1",
      insights: [],
      measuredFacts: { rotationDeaths: 0 },
    });
    expect(engagement.claims.map((c) => c.tag)).toEqual(["C1", "C3"]);
  });
});

describe("the stored round-trip", () => {
  const report = (): Report => ({
    matchId: 1,
    role: "pos1",
    bracket: "legend",
    locale: "uk",
    narrative: "n",
    narrativeSource: "template",
    insights: [],
    playerStory: "Лінія була неграбельна.",
    storyEngagement: renderStoryEngagement(
      selectClaimEvidence({
        tags: ["C1"],
        role: "pos1",
        insights: [],
        measuredFacts: {
          laneCs: { mine: 32, opponent: { lastHits: 61, heroId: 14 } },
        },
      }),
      "uk",
    )!,
  });

  it("stores structure without prose, and re-renders it per locale", () => {
    const stored = structureReport(report());
    // The row keeps the FACT and drops the sentence — otherwise a language
    // switch would replay Ukrainian text to an English reader, which is the
    // wrong-language edge SPEC-0031 exists to remove. The opponent is stored
    // as a hero ID for the same reason: a name is already a rendering.
    expect(stored.storyEngagement).toEqual({
      claims: [
        {
          tag: "C1",
          fact: {
            kind: "lane-cs-vs-opponent",
            mine: 32,
            opponent: 61,
            opponentHeroId: 14,
          },
        },
      ],
    });

    const uk = renderStructuredReport(stored, "uk");
    const en = renderStructuredReport(stored, "en");
    expect(uk.storyEngagement?.heading).toBe("Що про це кажуть числа");
    expect(en.storyEngagement?.heading).toBe("What the numbers say about that");
    for (const text of [
      uk.storyEngagement?.claims[0]?.text,
      en.storyEngagement?.claims[0]?.text,
    ]) {
      expect(text).toContain("32");
      expect(text).toContain("61");
      expect(text).toContain(heroName(14));
    }
  });

  it("carries no block when the report has none", () => {
    const bare = { ...report() };
    delete bare.storyEngagement;
    expect(structureReport(bare).storyEngagement).toBeUndefined();
    expect(
      renderStructuredReport(structureReport(bare), "uk").storyEngagement,
    ).toBeUndefined();
  });

  it("drops a claim it cannot phrase instead of defaulting it", () => {
    // A stored row is a shape from whenever it was written. Rendering one this
    // version cannot read as «this report does not measure that» would be a lie
    // about a match we did measure, so the claim is dropped — and when nothing
    // is left, so is the block.
    expect(
      renderStoryEngagement({ claims: [{ tag: "C1" }] }, "uk"),
    ).toBeUndefined();
    const partial = renderStoryEngagement(
      {
        claims: [
          { tag: "C1" },
          { tag: "C3", fact: { kind: "rotation-deaths", count: 2 } },
        ],
      },
      "uk",
    );
    expect(partial?.claims.map((c) => c.tag)).toEqual(["C3"]);
  });

  it("names WHAT is missing, per class", () => {
    // One «no data» sentence for every class would be wrong about most of
    // them: C3 and C4 lack positional data, C1 lacks the match's own lane
    // numbers, C6 lacks the vendor's net-worth curve.
    const rendered = (tag: "C1" | "C3" | "C4" | "C6") =>
      renderStoryEngagement({ claims: [{ tag, note: "not-covered" }] }, "uk")
        ?.claims[0]?.text;
    expect(rendered("C3")).toContain("Позиційних даних");
    expect(rendered("C4")).toContain("Позиційних даних");
    expect(rendered("C1")).toContain("лінії");
    expect(rendered("C1")).not.toContain("Позиційних");
    expect(rendered("C6")).toContain("нетворту");
    expect(rendered("C6")).not.toContain("Позиційних");
    // And it does NOT name the capture: the finder also answers `undefined` on
    // a captured match whose player stream the vendor nulled (4 of 160), and
    // that reader's match WAS captured.
    expect(rendered("C4")).not.toContain("playback");
  });

  it("drops a note this version has no sentence for", () => {
    // The table's own guarantee: `not-applicable` belongs to C1 alone, so the
    // same note on another class is an unmapped pair and the claim is dropped
    // rather than given a sentence about the wrong thing.
    expect(
      renderStoryEngagement(
        { claims: [{ tag: "C6", note: "not-applicable" }] },
        "uk",
      ),
    ).toBeUndefined();
  });

  it("phrases both sides of the swing, and never invents a lead", () => {
    const text = (
      peakLead: number,
      peakLeadMinute: number,
      finalLead: number,
    ) =>
      renderStoryEngagement(
        {
          claims: [
            {
              tag: "C6",
              fact: {
                kind: "networth-swing",
                peakLead,
                peakLeadMinute,
                finalLead,
              },
            },
          ],
        },
        "uk",
      )?.claims[0]?.text;

    // The frozen case: ahead, then lost — gold rounded to the hundred, because
    // a minute-resolution series does not justify the last two digits.
    expect(text(11241, 43, -14521)).toBe(
      "Найбільша перевага твоєї команди — 11200 голди на 43:00, а гра завершилась із 14500 на користь суперника.",
    );
    // Never led: the sentence says so rather than reporting a lead of 0.
    expect(text(-200, 0, -9000)).toContain("не вела жодного разу");
    expect(text(-200, 0, -9000)).not.toContain("Найбільша перевага");
  });
});

describe("the verdict-vocabulary gate", () => {
  /**
   * SPEC-0032 design invariant 2 calls this "machine-enforced" and the AC
   * demands that a mutation adding a verdict word fails a test. It did not
   * exist until `code-reviewer` pointed out that the promise was prose.
   *
   * The sweep is EXHAUSTIVE over the message interface rather than a hand-list
   * of keys: wave E2 added four templates, and a hand-list is a promise that
   * silently stops covering the thing it names the moment someone adds a fifth.
   *
   * The banned words are the spec's own list plus the obvious synonyms: the
   * block places numbers next to the claim and stops, because a prose verdict
   * is the measured V1 failure (6 of 12 narratives).
   */
  const BANNED = [
    "підтверджує",
    "спростов",
    "насправді",
    "помиляєш",
    "неправ",
    "confirm",
    "refut",
    "disprov",
    "actually",
    "you are wrong",
    "wrong about",
  ];

  it("carries no verdict word in either locale", () => {
    for (const locale of ["en", "uk"] as const) {
      const copy = storyMessages[locale];
      for (const [key, template] of Object.entries(copy)) {
        // Every template takes numbers and at most one already-rendered name;
        // extra arguments are ignored, which is what makes the sweep total.
        const text = (template as (...args: unknown[]) => string)(
          3,
          7,
          "Pudge",
        );
        for (const banned of BANNED) {
          expect(
            text.toLowerCase(),
            `${locale}.${key}: "${text}"`,
          ).not.toContain(banned);
        }
      }
    }
  });
});
