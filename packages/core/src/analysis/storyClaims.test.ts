import { describe, expect, it } from "vitest";

import type { CoachInsight, Report } from "../domain/report";
import { storyMessages } from "../i18n/story";
import {
  renderStructuredReport,
  structureReport,
} from "./structuredReport";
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

describe("selectClaimEvidence", () => {
  const insight = (id: string): CoachInsight =>
    ({ id, kind: "observation", severity: "minor" }) as CoachInsight;

  it("points C3 at the rotation-death insight when it fired", () => {
    expect(
      selectClaimEvidence({
        tags: ["C3"],
        insights: [insight("macro.rotation-death")],
        playbackCovered: true,
      }),
    ).toEqual({
      claims: [{ tag: "C3", insightId: "macro.rotation-death" }],
    });
  });

  it("never claims a zero it cannot tell from a trimmed insight", () => {
    // The bug code-reviewer caught: `report.insights` is ALREADY capped at 7,
    // and a single rotation death is a `minor` — the first thing trimmed. So
    // «playback covered, no insight» is two worlds (found nothing / found
    // something that did not fit) and saying «таких не було» would be a false,
    // specific zero. The claim is dropped instead: silence beats guessing.
    expect(
      selectClaimEvidence({
        tags: ["C3"],
        insights: [],
        playbackCovered: true,
      }).claims,
    ).toEqual([]);
    // No playback IS knowable, and still said.
    expect(
      selectClaimEvidence({
        tags: ["C3"],
        insights: [],
        playbackCovered: false,
      }).claims[0],
    ).toEqual({ tag: "C3", note: "not-covered" });
  });

  it("lets a dropped claim leave room for the next one under the cap", () => {
    // The cap counts what is SAID. A C3 that cannot be spoken to must not
    // silently consume one of the two slots.
    const engagement = selectClaimEvidence({
      tags: ["C3", "C7"],
      insights: [],
      playbackCovered: true,
    });
    expect(engagement.claims.map((c) => c.tag)).toEqual(["C7"]);
  });

  it("says «not measured» for every class this wave does not serve", () => {
    for (const tag of ["C1", "C2", "C4", "C5", "C6", "C7"] as const) {
      expect(
        selectClaimEvidence({
          tags: [tag],
          insights: [],
          playbackCovered: true,
        }).claims[0],
      ).toEqual({ tag, note: "not-measured" });
    }
  });

  it("caps the block at two claims — the story is 500 chars, not a lecture", () => {
    const engagement = selectClaimEvidence({
      tags: ["C1", "C3", "C7"],
      insights: [],
      playbackCovered: true,
    });
    // C3 is DROPPED here (playback covered, no insight — unknowable), so the
    // second slot goes to C7. The cap counts what is said, not what was tagged.
    expect(engagement.claims.map((c) => c.tag)).toEqual(["C1", "C7"]);
  });
});

describe("the stored round-trip", () => {
  const report = (): Report => ({
    matchId: 1,
    role: "pos3",
    bracket: "legend",
    locale: "uk",
    narrative: "n",
    narrativeSource: "template",
    insights: [],
    playerStory: "Певно, слабший суперник.",
    storyEngagement: renderStoryEngagement(
      selectClaimEvidence({
        tags: ["C7"],
        insights: [],
        playbackCovered: true,
      }),
      "uk",
    ),
  });

  it("stores structure without prose, and re-renders it per locale", () => {
    const stored = structureReport(report());
    // The row keeps the FACT and drops the sentence — otherwise a language
    // switch would replay Ukrainian text to an English reader, which is the
    // wrong-language edge SPEC-0031 exists to remove.
    expect(stored.storyEngagement).toEqual({
      claims: [{ tag: "C7", note: "not-measured" }],
    });

    const uk = renderStructuredReport(stored, "uk");
    const en = renderStructuredReport(stored, "en");
    expect(uk.storyEngagement?.heading).toBe("Що про це кажуть числа");
    expect(en.storyEngagement?.heading).toBe("What the numbers say about that");
    expect(uk.storyEngagement?.claims[0]?.text).toContain("не міряє");
    expect(en.storyEngagement?.claims[0]?.text).toContain("does not measure");
  });

  it("carries no block when the report has none", () => {
    const bare = { ...report() };
    delete bare.storyEngagement;
    expect(structureReport(bare).storyEngagement).toBeUndefined();
    expect(
      renderStructuredReport(structureReport(bare), "uk").storyEngagement,
    ).toBeUndefined();
  });
});

describe("the verdict-vocabulary gate", () => {
  /**
   * SPEC-0032 design invariant 2 calls this "machine-enforced" and the AC
   * demands that a mutation adding a verdict word fails a test. It did not
   * exist until `code-reviewer` pointed out that the promise was prose.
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
      const strings = [
        copy.engagementHeading(),
        copy.notMeasured(),
        copy.notCovered(),
      ];
      for (const text of strings) {
        for (const banned of BANNED) {
          expect(text.toLowerCase(), `${locale}: "${text}"`).not.toContain(
            banned,
          );
        }
      }
    }
  });
});
