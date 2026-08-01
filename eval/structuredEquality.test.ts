/**
 * SPEC-0031 acceptance — the byte-equality gate over the golden set: for
 * every frozen case, the structured round-trip in the generation locale is
 * canonical-JSON identical to the served report, in BOTH locales. This is
 * the invariant that makes render-at-display honest (ADR-0011 §4).
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  canonicalJson,
  renderStructuredReport,
  stripRenderRefs,
  structureReport,
  bracketPairUp,
} from "@dotacoach/core";
import { mapStratzHeroBenchmark, mapStratzMatch } from "@dotacoach/dota-client";
import { describe, expect, it } from "vitest";

import { composeReport } from "../apps/api/src/services/reportService";

const HERE = dirname(fileURLToPath(import.meta.url));
const CASES_DIR = join(HERE, "cases");
const DATA_DIR = join(CASES_DIR, "data");

interface FrozenCase {
  matchId: number;
  steamAccountId: number;
  playerStory?: string;
}

const cases = readdirSync(CASES_DIR)
  .filter((file) => file.endsWith(".case.json"))
  .map(
    (file) =>
      JSON.parse(readFileSync(join(CASES_DIR, file), "utf8")) as FrozenCase,
  );

async function composeFor(
  c: FrozenCase,
  locale: "uk" | "en",
): Promise<ReturnType<typeof composeReport>> {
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
  return composeReport({
    match,
    steamAccountId: c.steamAccountId,
    benchmark,
    higherBenchmark,
    locale,
    playerStory: c.playerStory,
  });
}

describe("structured round-trip equals the served report on every golden case", () => {
  it("covers the whole frozen set", () => {
    expect(cases.length).toBeGreaterThanOrEqual(12);
  });

  for (const c of cases) {
    it(`match ${c.matchId}: uk and en round-trips are canonical-identical`, async () => {
      for (const locale of ["uk", "en"] as const) {
        const report = await composeFor(c, locale);
        const rendered = renderStructuredReport(
          structureReport(report),
          locale,
        );
        expect(canonicalJson(rendered)).toBe(
          canonicalJson(stripRenderRefs(report)),
        );
      }
    });
  }
});
