import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/**
 * **Nothing reads the hero-resource stream** (Phase 1.1 Tier A).
 *
 * The four keys — `m_iHealth`, `m_iMaxHealth`, `m_flMana`, `m_flMaxMana` — are
 * READ by the parser and NOT YET MEASURED. No row in `docs/DATA-VERDICTS.md`
 * says what they are worth, and until one does, nothing may rest a claim on
 * them. That ordering is Criterion 3 of this phase, and it exists because this
 * repo has twice read a field as the thing its name suggested and been wrong:
 * `value` on a death entry is not gold (1.1% agreement), and `is_target_hero`
 * reads false on a purchase whose target IS the buying hero.
 *
 * **What this pin forbids:** an HTTP ROUTE, a SERVICE, or an ANALYZER reading
 * the banked stream.
 *
 * **What it does NOT forbid, and this half matters as much:** the episode-fact
 * extraction in `apps/api/src/corpus/` reading it. That is Plan 05's job and it
 * is inside the measurement boundary, not past it. Nor does this pin expire on
 * a date — it is retired by a verdict landing in `docs/DATA-VERDICTS.md` and
 * this file being deleted in the same commit, deliberately, by someone who has
 * read the number.
 *
 * The check is on IMPORTS and source substrings rather than on counters — the
 * SPEC-0037 way, copied from `goldLostHasNoConsumer.test.ts` and
 * `playerRankHasNoConsumer.test.ts`. A counter would say the stream is unused
 * today; a name nobody can reach says it stays that way, however the call would
 * be spelled.
 */

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "../../../..");

/** The reader, and the payload key it returns rows out of. */
const READER = "readDerivedResourceSamples";
const PAYLOAD_KEY = "resourceSamples";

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

describe("the hero-resource stream", () => {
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
    // is the one place the SAME two strings must be FOUND, so a rename that
    // makes the pin vacuous fails here instead of passing everywhere.
    //
    // It points at the read edge rather than at a probe, which is where its
    // siblings point: this stream has no probe yet, because it has not been
    // measured yet. That is the whole reason the pin exists. When Plan 03's
    // probe lands, this assertion is the right place to add it.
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
