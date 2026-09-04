import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/**
 * D-17's fence (Phase 7, 07-03 Task 3). `matchMetadataPlayers` banks the
 * player's own historical averages — `avgGpmX16`, `avgXpmX16`,
 * `avgKillsX16`, `avgAssistsX16`, `avgDeathsX16`, `bestGpmX16`,
 * `bestXpmX16`, `bestKillsX16`, `bestAssistsX16`, `avgStatsCalibrated` —
 * which Dota Plus DOES show, so D-05's parity floor would appear to pull
 * them in. They are **NOT shown**: the founder's own 2026-09-03 ruling
 * (`.claude/rules/analysis-quality.md` § "Cross-match / period analysis")
 * is that the background for a lesson is the same hero in the same
 * bracket, not his own game history. His rule wins over parity here.
 *
 * On `resourceSampleHasNoConsumer.test.ts`'s own shape: the check is on
 * SOURCE SUBSTRINGS, not on a counter. A counter would say the field is
 * unused TODAY; a name nobody can reach says it stays that way however the
 * read would be spelled.
 *
 * **Anti-vacuity, recorded rather than merely claimed (07-03 SUMMARY):**
 * both this file's assertions and `matchRecordRoutes.test.ts`'s response-
 * level assertion were run against a deliberately-spreading implementation
 * (a temporary `avgGpmX16: meta?.avgGpmX16` added to `composeMatchRecord`,
 * plus a literal `avgGpmX16` reference added to `matchRecordService.ts`) and
 * observed RED before being restored GREEN — neither check is vacuous.
 */

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "../../../..");

/** The ten background fields D-17 fences. A `const` array so an eleventh
 * banked average later is a one-line change with an obvious home. */
const BACKGROUND_FIELDS = [
  "avgGpmX16",
  "avgXpmX16",
  "avgKillsX16",
  "avgAssistsX16",
  "avgDeathsX16",
  "bestGpmX16",
  "bestXpmX16",
  "bestKillsX16",
  "bestAssistsX16",
  "avgStatsCalibrated",
] as const;

const SERVICE_PATH = join(
  repoRoot,
  "apps/api/src/services/matchRecordService.ts",
);
const CORE_PATH = join(repoRoot, "packages/core/src/analysis/matchRecord.ts");

describe("D-17's fence — the founder's own history never leaves the API", () => {
  const serviceSource = readFileSync(SERVICE_PATH, "utf8");
  const coreSource = readFileSync(CORE_PATH, "utf8");

  it.each(BACKGROUND_FIELDS)(
    "%s does not appear as a substring in matchRecordService.ts",
    (field) => {
      expect(serviceSource).not.toContain(field);
    },
  );

  it.each(BACKGROUND_FIELDS)(
    "%s does not appear as a substring in matchRecord.ts (core)",
    (field) => {
      expect(coreSource).not.toContain(field);
    },
  );

  it("is read by its own read edge — otherwise this fence proves nothing", () => {
    // Anti-vacuity half: both source files above must exist and be
    // non-trivial, so a renamed/emptied file does not make every assertion
    // above pass by finding nothing to search.
    expect(serviceSource.length).toBeGreaterThan(200);
    expect(coreSource.length).toBeGreaterThan(200);
  });
});
