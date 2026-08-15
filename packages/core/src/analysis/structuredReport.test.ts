import { describe, expect, it } from "vitest";

import { analyzeMessages } from "../i18n/analyze";
import { analyzeMatch } from "./analyze";
import { attachPlayerStory } from "./playerStory";
import { makeBenchmark, makeMatch, TARGET_STEAM_ID } from "./fixtures";
import { stripRenderRefs } from "./render";
import {
  canonicalJson,
  isStructuredReport,
  renderStructuredReport,
  structureReport,
} from "./structuredReport";

const analyzed = (locale: "uk" | "en" = "uk") =>
  analyzeMatch({
    match: makeMatch(),
    steamAccountId: TARGET_STEAM_ID,
    bracket: "legend",
    role: "pos1",
    benchmark: makeBenchmark(),
    locale,
  });

describe("structureReport ↔ renderStructuredReport (SPEC-0031)", () => {
  it("round-trips the generation locale byte-for-byte (canonical JSON)", () => {
    const report = analyzed("uk");
    const rendered = renderStructuredReport(structureReport(report), "uk");
    expect(canonicalJson(rendered)).toBe(
      canonicalJson(stripRenderRefs(report)),
    );
  });

  it("renders the OTHER locale with an identical skeleton and localized strings", () => {
    const report = analyzed("uk");
    const structured = structureReport(report);
    const uk = renderStructuredReport(structured, "uk");
    const en = renderStructuredReport(structured, "en");

    expect(en.insights.map((i) => i.id)).toEqual(uk.insights.map((i) => i.id));
    expect(en.insights.map((i) => i.severity)).toEqual(
      uk.insights.map((i) => i.severity),
    );
    expect(en.focus?.target).toBe(uk.focus?.target);
    expect(en.locale).toBe("en");
    expect(en.narrativeSource).toBe("template");
    // Same facts, different words.
    expect(en.insights[0]!.title).not.toBe(uk.insights[0]!.title);
    expect(canonicalJson(en)).toBe(
      canonicalJson(stripRenderRefs(analyzed("en"))),
    );
  });

  it("freezes LLM prose in its locale and re-renders the story acknowledgment (D2)", () => {
    const story = "Певно, слабший суперник.";
    const base = analyzed("uk");
    const withLlm = attachPlayerStory(
      { ...base, narrative: "Жива проза від моделі.", narrativeSource: "llm" },
      story,
    );
    const structured = structureReport(withLlm);
    // Stored prose carries no acknowledgment — the ack is a template.
    expect(structured.llmNarrative).toBe("Жива проза від моделі.");
    expect(structured.playerStory).toBe(story);

    const sameLocale = renderStructuredReport(structured, "uk");
    expect(sameLocale.narrativeSource).toBe("llm");
    expect(sameLocale.narrative).toBe(
      `${analyzeMessages.uk.storyAcknowledgment(story)} Жива проза від моделі.`,
    );

    const crossLocale = renderStructuredReport(structured, "en");
    expect(crossLocale.narrativeSource).toBe("template");
    expect(crossLocale.narrative.startsWith("Your read on this game:")).toBe(
      true,
    );
    expect(crossLocale.playerStory).toBe(story);
  });

  it("throws on an insight without refs — a half-structured row must not exist", () => {
    const report = analyzed("uk");
    const broken = {
      ...report,
      insights: report.insights.map(({ refs, ...insight }) => {
        void refs;
        return insight;
      }),
    };
    expect(() => structureReport(broken)).toThrow(/no render refs/);
  });

  it("discriminates stored payloads by the version tag", () => {
    const report = analyzed("uk");
    expect(isStructuredReport(report)).toBe(false);
    expect(isStructuredReport(structureReport(report))).toBe(true);
  });
});

describe("structured round trip — episodes (SPEC-0070)", () => {
  it("carries the episodes block through structure → render", async () => {
    const { structureReport, renderStructuredReport } = await import(
      "./structuredReport"
    );
    const { analyzeMatch } = await import("./analyze");
    const { makeMatch, makePlayer, makeBenchmark, TARGET_STEAM_ID } =
      await import("./fixtures");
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
          timeSeconds: 700,
          clockSeconds: 700,
          preHorn: false,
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
    expect(report.episodes).toHaveLength(1);
    const rendered = renderStructuredReport(structureReport(report), "en");
    // The block survives persistence — a re-viewed report keeps its episodes
    // (review finding: it silently vanished before this pin).
    expect(rendered.episodes).toEqual(report.episodes);
  });
});
