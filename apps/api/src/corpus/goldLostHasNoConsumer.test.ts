import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/**
 * SPEC-0067 acceptance criterion 7: **no production code path reads the
 * gold-lost stream.**
 *
 * The stream is banked so §B can MEASURE it first — «a counter that agrees with
 * its name is not a measurement», which this repo has now paid for by name:
 * `m_iTPScrollsPurchased` reads 0 for all ten players on a match whose combat
 * log records 16 scroll purchases by 8 heroes. Until the alignment is validated
 * and the bracket comparison has a reference, nothing may say a word about what
 * a death cost.
 *
 * The check is on IMPORTS and source substrings rather than on counters — the
 * SPEC-0037 way (`src/routes/replayAcquisitionBoundary.test.ts`), copied from
 * `playerRankHasNoConsumer.test.ts`. A counter would say the stream is unused
 * today; a name nobody can reach says it stays that way, however the call would
 * be spelled. The measurement PROBE is exempt and named below: measuring is the
 * one thing this stream is for.
 */

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "../../../..");

/** The reader, and the payload key it returns rows out of. */
const READER = "readDerivedGoldLostSteps";
const PAYLOAD_KEY = "goldLostSteps";

function sourcesIn(
  dir: string,
  extension = ".ts",
): { file: string; source: string }[] {
  return readdirSync(dir)
    .filter((file) => file.endsWith(extension) && !file.endsWith(".test.ts"))
    .map((file) => ({
      file,
      source: readFileSync(join(dir, file), "utf8"),
    }));
}

describe("the gold-lost stream", () => {
  it("is not read by any HTTP route or service", () => {
    const offenders = [
      join(repoRoot, "apps/api/src/routes"),
      join(repoRoot, "apps/api/src/services"),
    ].flatMap((dir) =>
      sourcesIn(dir)
        .filter(({ source }) => source.includes(READER))
        .map(({ file }) => `${dir}/${file} reads ${READER}`),
    );

    expect(offenders).toEqual([]);
  });

  it("is not read by any analyzer", () => {
    // `packages/core` DECLARES the type and OWNS the alignment join
    // (`domain/replayDerived.ts`, `domain/goldLostAlignment.ts`), neither of
    // which is a consumer — the analysis directory is where a detector would be
    // written, and that is what this scans. The join lives in `core` because
    // SPEC-0067 §A put it there, so the probe and any future consumer read one
    // implementation of a rule with a tolerance in it.
    const offenders = sourcesIn(join(repoRoot, "packages/core/src/analysis"))
      .filter(({ source }) => source.includes(PAYLOAD_KEY))
      .map(({ file }) => `analysis/${file} reads ${PAYLOAD_KEY}`);

    expect(offenders).toEqual([]);
  });

  it("is read by the measurement probe — otherwise this pin proves nothing", () => {
    // The anti-vacuity half, and it is not decoration: both assertions above
    // pass trivially against a misspelled needle or a renamed directory. This
    // is the one place the SAME strings must be found, so a rename that makes
    // the pin vacuous fails here instead of passing everywhere.
    const probe = readFileSync(
      join(repoRoot, "apps/api/src/scripts/goldLostProbe.ts"),
      "utf8",
    );

    expect(probe).toContain(READER);
    expect(probe).toContain(PAYLOAD_KEY);
    expect(
      sourcesIn(join(repoRoot, "apps/api/src/routes")).length,
    ).toBeGreaterThan(5);
    expect(
      sourcesIn(join(repoRoot, "packages/core/src/analysis")).length,
    ).toBeGreaterThan(5);
  });
});
