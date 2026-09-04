import { describe, expect, it } from "vitest";

// Vite/Vitest's own `?raw` asset-import feature (ambient-declared in
// `rawSource.d.ts`) returns a file's text as a plain string — no `node:fs`,
// no `node:*` at all, which is what keeps this STILL inside `packages/core`'s
// portability rule (`.claude/rules/core-portability.md`): the source-read
// below is a build-time asset import, resolved by the same bundler machinery
// every consuming app already uses, not a Node API this package depends on
// at runtime.
import controlDurationsSource from "./controlDurations.ts?raw";

import type { CoachInsight } from "../domain/report";
import type { ControlDurationEntry } from "./controlDurations";

/**
 * ROADMAP criterion 5's structural fence: an unverified control duration may
 * not reach a `CoachInsight` or a Phase 1.6 answer payload. Three checks,
 * each independently falsifiable, and each was run BEFORE
 * `controlDurations.ts` existed and observed failing (there was nothing to
 * import) — see 07-04-SUMMARY.md.
 */

describe("the type-level barrier — ControlDurationEntry cannot become a CoachInsight", () => {
  it("fails to compile without the fence — delete the @ts-expect-error line and pnpm typecheck goes red", () => {
    const entry: ControlDurationEntry = {
      sourceHeroId: 2,
      bearerHeroId: 1,
      kind: "stun",
      declaredSeconds: 2,
      actualSeconds: 2,
      purgedSeconds: undefined,
      unverified: true,
    };

    // `ControlDurationEntry` carries none of `CoachInsight`'s required fields
    // (id/phase/severity/kind's own enum/title/evidence/timestamps), so this
    // assignment is a genuine type error. `@ts-expect-error` suppresses it —
    // remove ONLY the suppression comment (not the assignment) and
    // `pnpm typecheck` reports the underlying error again, which IS the
    // assertion this test exists to make checkable.
    // @ts-expect-error — a ControlDurationEntry is not a CoachInsight
    const asInsight: CoachInsight = entry;

    expect(asInsight).toBe(entry);
  });
});

describe("the runtime half — withheld until 07-08 wires a converter", () => {
  it("controlDurations.ts exports no function that returns a CoachInsight", () => {
    // No converter from a control-duration entry into a CoachInsight exists
    // yet — that wiring belongs to 07-08. Until it exists, the runtime half
    // of the fence is this: the module's own source never mentions the type
    // it would need to construct one. The day 07-08 adds that converter,
    // THIS assertion is the one that goes red, and it should be replaced with
    // a real "unverified entries never survive the conversion" check at that
    // point — see the SUMMARY.
    expect(controlDurationsSource).not.toContain("CoachInsight");
  });
});

describe("the flag has ONE home", () => {
  it("CONTROL_DURATION_UNVERIFIED is assigned to `unverified` at exactly one place", () => {
    const codeLines = controlDurationsSource
      .split("\n")
      // Strip `//` line comments only — matches the acceptance criterion's
      // own grep (`grep -v '^\s{0,20}//'`) so a comment quoting the line
      // cannot inflate the count.
      .filter((line) => !/^\s{0,20}\/\//.test(line));

    const assignments = codeLines.filter((line) =>
      line.includes("unverified: CONTROL_DURATION_UNVERIFIED"),
    );

    expect(assignments).toHaveLength(1);
  });

  it("CONTROL_DURATION_UNVERIFIED itself is exported exactly once", () => {
    const declarations = controlDurationsSource
      .split("\n")
      .filter((line) =>
        line.includes("export const CONTROL_DURATION_UNVERIFIED"),
      );

    expect(declarations).toHaveLength(1);
  });
});
