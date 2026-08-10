import { describe, expect, it } from "vitest";

import type { CoachInsight, Report } from "../domain/report";
import {
  renderStructuredReport,
  structureReport,
} from "./structuredReport";
import {
  classifyStoryClaims,
  renderStoryEngagement,
  selectClaimEvidence,
  type ClaimTag,
} from "./storyClaims";

/**
 * The precision pin (SPEC-0032 AC1). Every story is the VERBATIM
 * `playerStory` of a frozen eval case, and every tag list is the spec's own
 * hand-label from its taxonomy table — founder-reviewed at approval
 * 2026-08-03. This is the one test that must never be "fixed" by editing the
 * expectation: a classifier that needs the labels moved is a classifier that
 * is wrong.
 */
const HAND_LABELLED: readonly {
  matchId: string;
  story: string;
  tags: ClaimTag[];
}[] = [
  {
    matchId: "8215687652",
    story:
      "У моєму плейстайлі таке часто: якщо потрібно — я розмінююсь, особливо на сапорт-позиціях. Можливо, звісно, й помилки в пересуваннях по карті.",
    tags: ["C2"],
  },
  {
    matchId: "8576582862",
    story: "Певно, слабший суперник.",
    tags: ["C7"],
  },
  {
    matchId: "8714787112",
    story:
      "Певно, лінія була неграбельна. Таке буває, коли розумієш: підходиш до кріпів — ти мертвий; лишається фармити досвід і чекати помилки суперника.",
    tags: ["C1"],
  },
  {
    matchId: "8842816425",
    story: "Важко пригадати. Певно, в моменті не знав, що робити.",
    tags: ["C7"],
  },
  {
    matchId: "8865035960",
    story: "Сильні супротивники і слабкий інтернет у момент лайнінгу.",
    tags: ["C7"],
  },
  {
    matchId: "8879735392",
    story:
      "Зрозумів, що герой може фармити і спліт-пушити скелетами, що я й робив, але за домінації противників ми не могли файтитись. Коли вифармив потрібні слоти, зрозумів: тягнути далі не можна — просто програємо, треба нав'язувати свою гру. Як pos3 я завжди намагався бути в центрі бійки, відтягував увагу на себе й використовував перевагу ульти (реінкарнацію).",
    tags: ["C4"],
  },
  {
    matchId: "8890274107",
    story: "Проблема була не в ґанках, а в сильніших противниках і драфті.",
    tags: ["C3", "C7"],
  },
  {
    matchId: "8898385147",
    story:
      "Дуже сильний гравець на Dragon Knight задомінував центральну лінію, взяв рівень і предмети й ходив разом із командою. Не змогли з ним впоратись — це дало його команді розкачатись і виграти.",
    tags: ["C1", "C7"],
  },
  {
    matchId: "8900814909",
    story:
      "Вмирали при заході на хайграунд; в останньому файті лишились без байбека.",
    tags: ["C5"],
  },
  {
    matchId: "8900951296",
    story: "Була близька гра — не змогли дотиснути.",
    tags: ["C6"],
  },
  {
    matchId: "8901170402",
    story: "Вороги відверто слабше стояли лінію — вийшло задомінувати карту.",
    tags: ["C1"],
  },
  {
    matchId: "8901261840",
    story:
      "Jakiro дуже повільний герой — з ним важливіше, ніж із більшістю, наперед думати, куди пересуватись і з якою метою. У мене виходило тільки розмінюватись — так було на лінії, і в мід-грі так само: зловили — вбили.",
    tags: ["C2"],
  },
];

describe("classifyStoryClaims", () => {
  it("reproduces every hand-label exactly (the precision pin)", () => {
    for (const { matchId, story, tags } of HAND_LABELLED) {
      expect(classifyStoryClaims(story), `case ${matchId}`).toEqual(tags);
    }
  });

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

  it("distinguishes a measured zero from an unmeasured match", () => {
    // The distinction the spec calls load-bearing: «0» is an answer and
    // «не виміряно» is not, and a reader cannot tell them apart afterwards.
    expect(
      selectClaimEvidence({
        tags: ["C3"],
        insights: [],
        playbackCovered: true,
      }).claims[0],
    ).toEqual({ tag: "C3", note: "none-found" });
    expect(
      selectClaimEvidence({
        tags: ["C3"],
        insights: [],
        playbackCovered: false,
      }).claims[0],
    ).toEqual({ tag: "C3", note: "not-covered" });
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
    expect(engagement.claims.map((c) => c.tag)).toEqual(["C1", "C3"]);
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
