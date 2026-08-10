import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { classifyStoryClaims, type ClaimTag } from "@dotacoach/core";
import { describe, expect, it } from "vitest";

/**
 * SPEC-0032 AC1, read literally: «given the 12 frozen stories, when the
 * classifier runs, then the tags equal each case's hand-labeled
 * `expect.claimTags` exactly».
 *
 * It lives here rather than in `packages/core` because the criterion names the
 * CASE FILES, and core may not touch `node:fs` (core-portability). The core
 * test keeps the behavioural traps; this one owns the labels, so the two
 * cannot drift into two different tables of truth.
 *
 * The labels come from the spec's taxonomy table, founder-reviewed at approval
 * 2026-08-03. If this test fails, the classifier is wrong — moving a label to
 * make it pass is the one repair that is never allowed here.
 */

const CASES_DIR = join(import.meta.dirname, "cases");

interface CaseFile {
  matchId: number;
  playerStory?: string;
  expect?: { claimTags?: ClaimTag[] };
}

const cases = readdirSync(CASES_DIR)
  .filter((name) => name.endsWith(".case.json"))
  .map(
    (name) =>
      JSON.parse(readFileSync(join(CASES_DIR, name), "utf8")) as CaseFile,
  );

describe("claim classification over the frozen stories", () => {
  it("has a case set to check at all", () => {
    // A silent zero here would make every assertion below vacuous.
    expect(cases.length).toBeGreaterThanOrEqual(13);
    expect(cases.filter((c) => c.playerStory !== undefined)).toHaveLength(12);
  });

  it("reproduces every hand-label exactly", () => {
    for (const testCase of cases) {
      if (testCase.playerStory === undefined) continue;
      expect(
        classifyStoryClaims(testCase.playerStory),
        `case ${testCase.matchId}`,
      ).toEqual(testCase.expect?.claimTags ?? []);
    }
  });

  it("leaves the story-less case unlabelled and untagged", () => {
    // 8678912769 is the free regression case: no story ⇒ no block, and it
    // must not acquire a label by copy-paste either.
    const bare = cases.find((c) => c.playerStory === undefined);
    expect(bare?.expect?.claimTags).toBeUndefined();
    expect(classifyStoryClaims(bare?.playerStory)).toEqual([]);
  });
});
