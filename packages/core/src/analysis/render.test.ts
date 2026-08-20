import { describe, expect, it } from "vitest";

import type { Report } from "../domain/report";
import { analyzeMessages } from "../i18n/analyze";
import { detectorMessages } from "../i18n/detectors";
import { MATCHUP_CARDS, matchupCardId } from "./lessons/matchupCards";
import {
  cardRendered,
  concatRendered,
  litRendered,
  refRenderer,
  renderRef,
  stripRenderRefs,
} from "./render";

describe("refRenderer ↔ renderRef (SPEC-0031)", () => {
  it("renders a string property and re-renders its ref in both locales", () => {
    const r = refRenderer("detector", "uk");
    const rendered = r("deathlessLaningTitle");
    expect(rendered.text).toBe(detectorMessages.uk.deathlessLaningTitle);
    expect(renderRef("uk", rendered.ref)).toBe(rendered.text);
    expect(renderRef("en", rendered.ref)).toBe(
      detectorMessages.en.deathlessLaningTitle,
    );
  });

  it("renders a function entry and the stored ref reproduces it byte-for-byte", () => {
    const r = refRenderer("detector", "uk");
    const rendered = r("laningDeathsEvidence", 3, "3:10, 5:20, 8:44");
    expect(rendered.text).toBe(
      detectorMessages.uk.laningDeathsEvidence(3, "3:10, 5:20, 8:44"),
    );
    expect(renderRef("uk", rendered.ref)).toBe(rendered.text);
    expect(renderRef("en", rendered.ref)).toBe(
      detectorMessages.en.laningDeathsEvidence(3, "3:10, 5:20, 8:44"),
    );
  });

  it("accepts Rendered args: text feeds the call, the ref is stored wrapped", () => {
    const a = refRenderer("analyze", "uk");
    const gaps = concatRendered(", ", [
      a("gapDeathTimings"),
      a("gapLastHitsAtTen"),
    ]);
    const rendered = a("limitedDataEvidence", gaps);
    expect(rendered.text).toBe(
      analyzeMessages.uk.limitedDataEvidence(
        "таймінги смертей, ластхіти на 10:00",
      ),
    );
    // Cross-locale render localizes the INNER gap names too — the reason
    // the joined string is a ref, not a literal.
    expect(renderRef("en", rendered.ref)).toBe(
      analyzeMessages.en.limitedDataEvidence(
        "death timings, last hits at 10:00",
      ),
    );
  });

  it("renders a jsonb-round-tripped ref: a stored null arg IS a serialized undefined", () => {
    const r = refRenderer("detector", "uk");
    const rendered = r(
      "rotationDeathLine",
      "10:12",
      "Lycan",
      "mid",
      "9:00",
      17,
      "dire_jungle",
      true,
      undefined, // ally distance not measured — the guarded optional arg
    );
    // Persistence path: JSON has no undefined, so jsonb hands null back.
    const stored = JSON.parse(JSON.stringify(rendered.ref));
    const reRendered = renderRef("uk", stored);
    // The founder's own saved report printed «~null% мапи» through this
    // crack (2026-08-20): the guard checks `=== undefined`, the store says
    // null. Normalized at the render edge, the absent-branch must win.
    expect(reRendered).toBe(rendered.text);
    expect(reRendered).not.toContain("null");
  });

  it("round-trips literals and bilingual card content", () => {
    const lit = litRendered("Pudge ×2, Mirana");
    expect(renderRef("en", lit.ref)).toBe("Pudge ×2, Mirana");

    const card = MATCHUP_CARDS[0]!;
    const why = cardRendered(card, "why", "uk");
    expect(why.text).toBe(card.why.uk);
    expect(why.ref).toEqual({ card: matchupCardId(card), field: "why" });
    expect(renderRef("en", why.ref)).toBe(card.why.en);
  });

  it("throws on unknown keys and unknown cards — a deploy bug, not a blank", () => {
    expect(() =>
      renderRef("uk", { msg: "detector", key: "noSuchKey" }),
    ).toThrow(/unknown detector catalog key/);
    // Prototype-inherited keys must not resolve: a stored ref outlives
    // deploys, and "toString" would otherwise render "[object Undefined]".
    expect(() => renderRef("uk", { msg: "detector", key: "toString" })).toThrow(
      /unknown detector catalog key/,
    );
    expect(() =>
      renderRef("uk", { card: "matchup:0:no-such", field: "why" }),
    ).toThrow(/unknown matchup card/);
    expect(() => refRenderer("analyze", "uk")("noSuchKey" as never)).toThrow(
      /unknown analyze key/,
    );
  });
});

describe("stripRenderRefs", () => {
  it("removes refs and textRef without touching anything else", () => {
    const report: Report = {
      matchId: 1,
      role: "pos1",
      bracket: "legend",
      locale: "uk",
      narrative: "n",
      narrativeSource: "template",
      insights: [
        {
          id: "laning.deaths",
          phase: "laning",
          severity: "minor",
          kind: "observation",
          title: "t",
          evidence: "e",
          timestamps: [1],
          refs: {
            title: { lit: "t" },
            evidence: { lit: "e" },
          },
        },
      ],
      focus: {
        text: "f",
        metricId: "deaths",
        comparator: "<=",
        target: 5,
        insightId: "laning.deaths",
        textRef: { lit: "f" },
      },
    };
    const stripped = stripRenderRefs(report);
    expect(stripped.insights[0]).not.toHaveProperty("refs");
    expect(stripped.focus).not.toHaveProperty("textRef");
    expect(stripped.insights[0]!.title).toBe("t");
    expect(stripped.focus!.target).toBe(5);
  });
});

describe("renderRef — the {rule} variant (SPEC-0070)", () => {
  it("resolves a shipped rule's bilingual content by id", () => {
    const ref = {
      rule: "episode:slark:outnumbered-brawl",
      field: "why",
    } as const;
    expect(renderRef("uk", ref)).toContain("Slark створений ловити");
    expect(renderRef("en", ref)).toContain("Slark is built to catch");
    expect(
      renderRef("uk", {
        rule: "episode:slark:outnumbered-brawl",
        field: "action",
      }),
    ).toMatch(/\d/);
  });

  it("throws on an unknown rule id — the append-only guarantee's teeth", () => {
    expect(() =>
      renderRef("uk", { rule: "episode:deleted:rule", field: "why" }),
    ).toThrow(/unknown episode rule/);
  });
});
