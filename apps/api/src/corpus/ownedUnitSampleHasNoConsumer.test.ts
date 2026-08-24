import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/**
 * SPEC-0086 Task 3 (01.3-09): **no production code path reads the time-aware
 * ownership stream yet.**
 *
 * On `playerRankHasNoConsumer.test.ts`'s own pattern. `Visible: NO` is
 * declared in advance for this whole phase (ROADMAP), and the named
 * consumers — dominated-creep impact, the damage/mitigation matrix — are
 * deferred by `01.3-CONTEXT.md`'s own instruction: «і тільки після цього
 * планувати наступний крок» is the reason this stream is banked and not
 * built on. Nor does this pin expire on a date — it is retired by a
 * consumer landing deliberately, in the same commit that adds it, by
 * someone who chose to build on this data.
 *
 * The check is on IMPORTS and source substrings rather than on counters — the
 * SPEC-0037 way. A counter would say the stream is unused today; a name
 * nobody can reach says it stays that way, however the call would be
 * spelled.
 */

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "../../../..");

/** The reader, and the payload key it returns rows out of. */
const READER = "readDerivedOwnedUnitSamples";
const PAYLOAD_KEY = "ownedUnitSamples";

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

describe("the time-aware ownership stream", () => {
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
    // `packages/core` DECLARES the type (`domain/replayDerived.ts`), which is
    // not a consumer — the analysis directory is where a detector would be
    // written, and that is what this scans.
    const offenders = sourcesIn(join(repoRoot, "packages/core/src/analysis"))
      .filter(({ source }) => source.includes(PAYLOAD_KEY))
      .map(({ file }) => `analysis/${file} reads ${PAYLOAD_KEY}`);

    expect(offenders).toEqual([]);
  });

  it("is read by its own read edge — otherwise this pin proves nothing", () => {
    // The anti-vacuity half, and it is not decoration: both assertions above
    // pass trivially against a misspelled needle or a renamed directory. This
    // stream has no measurement probe yet — unlike the rank stream's
    // `rankAgreementProbe.ts` — because it has not been measured yet, which
    // is the whole reason this pin exists. So the anti-vacuity check points
    // at the read edge itself: deleting `readDerivedOwnedUnitSamples` would
    // make the two assertions above pass VACUOUSLY (nothing to find because
    // nothing exists), and this is the one place that failure surfaces
    // instead.
    const readEdge = readFileSync(
      join(repoRoot, "apps/api/src/corpus/readDerivedPlayback.ts"),
      "utf8",
    );

    expect(readEdge).toContain(READER);
    expect(readEdge).toContain(PAYLOAD_KEY);
    expect(
      sourcesIn(join(repoRoot, "apps/api/src/routes")).length,
    ).toBeGreaterThan(5);
    expect(
      sourcesIn(join(repoRoot, "apps/api/src/services")).length,
    ).toBeGreaterThan(5);
    expect(
      sourcesIn(join(repoRoot, "packages/core/src/analysis")).length,
    ).toBeGreaterThan(5);
  });
});
