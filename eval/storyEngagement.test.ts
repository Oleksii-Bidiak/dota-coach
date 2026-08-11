/**
 * SPEC-0032 acceptance over the golden set — the criteria that belong to no
 * single wave, closed here by wave E3 because E3 is the last one.
 *
 * The existing `structuredEquality.test.ts` composes every frozen case through
 * the real `composeReport`, and this file borrows that shape with ONE addition
 * that matters: it loads the captured `*.playback.json` fixtures. Without them
 * every tier-3 finder is silent, so the flagship claim of this spec — the WK
 * case, where positional data backs the player's own account of his plan —
 * cannot be asserted at all.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { bracketPairUp } from "@dotacoach/core";
import {
  mapStratzHeroBenchmark,
  mapStratzMatch,
  mapStratzPlayback,
} from "@dotacoach/dota-client";
import { describe, expect, it } from "vitest";

import { composeReport } from "../apps/api/src/services/reportService";

const HERE = dirname(fileURLToPath(import.meta.url));
const CASES_DIR = join(HERE, "cases");
const DATA_DIR = join(CASES_DIR, "data");

interface FrozenCase {
  matchId: number;
  steamAccountId: number;
  playerStory?: string;
  expect?: { claimTags?: string[] };
}

const cases = readdirSync(CASES_DIR)
  .filter((file) => file.endsWith(".case.json"))
  .map(
    (file) =>
      JSON.parse(readFileSync(join(CASES_DIR, file), "utf8")) as FrozenCase,
  );

const caseFor = (matchId: number): FrozenCase => {
  const found = cases.find((c) => c.matchId === matchId);
  if (found === undefined) throw new Error(`no frozen case ${matchId}`);
  return found;
};

async function serve(
  c: FrozenCase,
  overrides: { playerStory?: string } = {},
): Promise<Awaited<ReturnType<typeof composeReport>>> {
  const raw = JSON.parse(
    readFileSync(join(DATA_DIR, `${c.matchId}.json`), "utf8"),
  ) as unknown;
  const match = mapStratzMatch(raw);
  const me = match.players.find((p) => p.steamAccountId === c.steamAccountId);
  const benchmarkFile = join(DATA_DIR, `${c.matchId}.benchmark.json`);
  const benchmark =
    existsSync(benchmarkFile) && me !== undefined && match.bracket !== undefined
      ? mapStratzHeroBenchmark(
          JSON.parse(readFileSync(benchmarkFile, "utf8")),
          me.heroId,
          match.bracket,
          me.role,
        )
      : undefined;
  const higherBracket =
    match.bracket === undefined ? undefined : bracketPairUp(match.bracket);
  const higherFile = join(DATA_DIR, `${c.matchId}.benchmark-higher.json`);
  const higherBenchmark =
    existsSync(higherFile) && me !== undefined && higherBracket !== undefined
      ? mapStratzHeroBenchmark(
          JSON.parse(readFileSync(higherFile, "utf8")),
          me.heroId,
          higherBracket,
          me.role,
        )
      : undefined;
  // The addition. 9 of 13 cases were captured before the vendor window closed
  // (3 are lost forever — ADR-0013), so a case without a fixture composes
  // exactly as the tier-3-blind harness does.
  const playbackFile = join(DATA_DIR, `${c.matchId}.playback.json`);
  const playback = existsSync(playbackFile)
    ? mapStratzPlayback(JSON.parse(readFileSync(playbackFile, "utf8")))
    : undefined;
  return composeReport({
    match,
    steamAccountId: c.steamAccountId,
    benchmark,
    higherBenchmark,
    locale: "uk",
    playerStory:
      "playerStory" in overrides ? overrides.playerStory : c.playerStory,
    playback,
  });
}

/**
 * The spec's own banned list plus the obvious synonyms. `storyClaims.test.ts`
 * sweeps the TEMPLATES; this sweeps the sentences a real report actually
 * produced, which is the thing the acceptance criterion is about.
 */
const VERDICT_WORDS = [
  "підтверджує",
  "спростов",
  "насправді",
  "помиляєш",
  "неправ",
];

describe("AC3 — the WK case backs the player's own account of his plan", () => {
  it("carries C4 with the space-creation numbers, and no verdict word", async () => {
    const c = caseFor(8879735392);
    expect(c.expect?.claimTags).toEqual(["C4"]);
    const report = await serve(c);
    const claims = report.storyEngagement?.claims ?? [];
    const c4 = claims.find((claim) => claim.tag === "C4");
    expect(c4, "the flagship claim must be engaged").toBeDefined();
    expect(c4?.fact?.kind).toBe("space-pressure");
    // The numbers are the report's own, not this test's: assert they are real
    // rather than pinning values a re-capture would legitimately change.
    const fact = c4!.fact as { runCount: number; enemySeconds: number };
    expect(fact.runCount).toBeGreaterThan(0);
    expect(fact.enemySeconds).toBeGreaterThan(0);

    for (const claim of claims) {
      for (const banned of VERDICT_WORDS) {
        expect(
          (claim.text ?? "").toLowerCase(),
          `C${claim.tag}: "${claim.text}"`,
        ).not.toContain(banned);
      }
    }
  });
});

describe("AC5 — the buyback claim, which is the V1 failure this spec exists against", () => {
  it("says «we do not measure that» and judges the buyback in no way at all", async () => {
    // The measured V1 failure, verbatim: handed this story a narrator wrote
    // «не підтверджується даними» about a claim no detector measures
    // (SPEC-0018 probe, 2026-08-01). Nothing had pinned it until now.
    const c = caseFor(8900814909);
    expect(c.expect?.claimTags).toContain("C5");
    const report = await serve(c);
    const c5 = report.storyEngagement?.claims.find(
      (claim) => claim.tag === "C5",
    );
    expect(c5).toBeDefined();
    expect(c5?.note).toBe("not-measured");
    expect(c5?.fact).toBeUndefined();
    expect(c5?.text).toContain("не міряє");

    // Neither the block nor the narrative may contain a verdict about it.
    const surfaces = [
      ...(report.storyEngagement?.claims.map((claim) => claim.text ?? "") ??
        []),
      report.narrative,
    ];
    for (const text of surfaces) {
      for (const banned of VERDICT_WORDS) {
        expect(text.toLowerCase(), `"${text}"`).not.toContain(banned);
      }
    }
  });
});

describe("AC4 — «не в ґанках» gets the count from THIS match, and C7 an honest no", () => {
  it("states the rotation-death number and says C7 is not measurable", async () => {
    const c = caseFor(8890274107);
    expect(c.expect?.claimTags).toEqual(["C3", "C7"]);
    const report = await serve(c);
    const claims = report.storyEngagement?.claims ?? [];

    const c3 = claims.find((claim) => claim.tag === "C3");
    expect(c3, "the rotation claim must be engaged").toBeDefined();
    // The number, not the note: this case HAS captured playback, so a
    // `not-covered` here would mean the harness went past the fixture — which
    // is exactly the failure that hid this criterion for ten days.
    expect(c3?.note).toBeUndefined();
    expect(c3?.fact?.kind).toBe("rotation-deaths");
    const fact = c3!.fact as { count: number };
    expect(Number.isInteger(fact.count)).toBe(true);
    // It restates the count from THIS match — the same number the analyzer
    // measured, never one the block recomputed.
    expect(report.measuredFacts?.rotationDeaths).toBe(fact.count);
    expect(c3?.text).toContain(String(fact.count));

    const c7 = claims.find((claim) => claim.tag === "C7");
    expect(
      c7,
      "the draft half of the story must be answered too",
    ).toBeDefined();
    expect(c7?.note).toBe("not-measured");
    expect(c7?.fact).toBeUndefined();
    expect(c7?.text).toContain("не міряє");

    for (const claim of claims) {
      for (const banned of VERDICT_WORDS) {
        expect(
          (claim.text ?? "").toLowerCase(),
          `${claim.tag}: "${claim.text}"`,
        ).not.toContain(banned);
      }
    }
  });
});

describe("AC2 — an unmarked story costs the report nothing", () => {
  it("adds no block, and leaves the rest of the report identical", async () => {
    const c = caseFor(8879735392);
    const unmarked = await serve(c, {
      playerStory: "Просто невдала гра, буває.",
    });
    expect(unmarked.storyEngagement).toBeUndefined();

    // Byte-identical to the same report with no story at all, once SPEC-0018's
    // acknowledgment (which is a different feature) is set aside.
    const storyless = await serve(c, { playerStory: undefined });
    expect({ ...unmarked, narrative: "", playerStory: "" }).toEqual({
      ...storyless,
      narrative: "",
      playerStory: "",
    });
  });
});
