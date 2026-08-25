import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * SPEC-0037 §A and §Fair-play: **no HTTP route may trigger replay
 * acquisition.** This is the closest the project has come to the fair-play
 * line, and the boundary is a grep pin for the same reason
 * `packages/dota-client` is pinned out of `apps/web` — a rule that lives only
 * in a document is a rule that gets refactored away by someone who never read
 * it.
 *
 * Two independent reasons, so removing either one does not make this optional:
 *
 * 1. **Cost.** One acquisition is a ~56 MB download plus a third-party queue
 *    wait. On a request path that is a denial-of-wallet vector against a free
 *    service we do not own.
 * 2. **Fair play.** A user-triggered download would still be post-match and
 *    still legal, but it is the seam through which a future «parse my live
 *    game» feature would arrive. The operator CLI has no such seam: there is
 *    nobody to serve in real time.
 *
 * The check is on IMPORTS rather than on calls, deliberately. A route that
 * cannot name the module cannot reach it, however the call is spelled.
 */
const FORBIDDEN_IN_ROUTES = [
  "corpus/replayAcquire",
  "corpus/replayPlan",
  "corpus/replaySample",
  "corpus/replayStore",
  "corpus/replayDownload",
  "corpus/replayParse",
  "corpus/replayReach",
  "corpus/postgresReplayStore",
  "scripts/replayAcquire",
  "scripts/replayReach",
];

/**
 * The list above is hand-maintained and the match is on a SUBSTRING, so a new
 * `corpus/replayFoo.ts` is not covered by `corpus/replayAcquire` and nothing
 * fails if somebody forgets to add it — the pin would simply stop pinning, in
 * silence. This is the guard against that: the expectation is derived from the
 * directory, so a new module is a RED test rather than a quiet gap.
 *
 * Deliberately not auto-generating `FORBIDDEN_IN_ROUTES` from the directory
 * instead: adding a module to a boundary list should be a decision somebody
 * writes down, and `derivedReplayReader.ts` is the standing proof that not
 * every replay module belongs behind the same wall — it is the read-only
 * SELECT the report path is allowed to use, and it stays outside this scan
 * because its name does not begin with `replay`. A future read-only sibling
 * that DOES will turn this test red, which is the point: it should be a
 * decision, not a default.
 */

const routeDir = resolve(process.cwd(), "src/routes");

function routeSources(): { file: string; source: string }[] {
  return readdirSync(routeDir)
    .filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts"))
    .map((file) => ({
      file,
      source: readFileSync(resolve(routeDir, file), "utf8"),
    }));
}

describe("the replay-acquisition boundary", () => {
  it("names every replay module in corpus/, so the list cannot silently rot", () => {
    const missing = readdirSync(resolve(process.cwd(), "src/corpus"))
      .filter(
        (file) =>
          file.startsWith("replay") &&
          file.endsWith(".ts") &&
          !file.endsWith(".test.ts"),
      )
      .map((file) => `corpus/${file.replace(/\.ts$/, "")}`)
      .filter((module) => !FORBIDDEN_IN_ROUTES.includes(module));
    expect(missing).toEqual([]);
  });

  it("is not importable from any HTTP route", () => {
    const offenders = routeSources().flatMap(({ file, source }) =>
      FORBIDDEN_IN_ROUTES.filter((module) => source.includes(module)).map(
        (module) => `${file} imports ${module}`,
      ),
    );
    expect(offenders).toEqual([]);
  });

  it("is not reachable through the app or server entry points either", () => {
    // Routes are where a handler would be written, but the wiring files are
    // where a background task would be started — SPEC-0036's drain is
    // triggered from exactly there, so this is not a hypothetical shape.
    for (const entry of ["src/app.ts", "src/server.ts"]) {
      const source = readFileSync(resolve(process.cwd(), entry), "utf8");
      for (const module of FORBIDDEN_IN_ROUTES) {
        expect(`${entry}: ${source.includes(module)}`).toBe(`${entry}: false`);
      }
    }
  });

  it("is not re-opened by the read-only reader the report path uses", () => {
    // SPEC-0039 needed a banked parse on a request path and the first attempt
    // wired `ReplayStore` straight into `server.ts` — the types were happy and
    // this pin is what caught it. The reader exists so the boundary did not
    // have to move: it must stay a SELECT and nothing else, or the exemption
    // it enjoys above becomes the hole.
    const source = readFileSync(
      resolve(process.cwd(), "src/corpus/derivedReplayReader.ts"),
      "utf8",
    );
    for (const module of FORBIDDEN_IN_ROUTES) {
      expect(`reader imports ${module}: ${source.includes(module)}`).toBe(
        `reader imports ${module}: false`,
      );
    }
    for (const writer of [
      "putDerived",
      "markAttempt",
      "clearAttempt",
      "insert",
      "delete",
    ]) {
      expect(`reader can ${writer}: ${source.includes(writer)}`).toBe(
        `reader can ${writer}: false`,
      );
    }
  });

  it("reads route files at all — a pin over an empty list proves nothing", () => {
    // Without this, renaming the directory would turn both assertions above
    // into vacuous truths and the boundary would be unguarded and green.
    expect(routeSources().length).toBeGreaterThan(5);
  });
});
