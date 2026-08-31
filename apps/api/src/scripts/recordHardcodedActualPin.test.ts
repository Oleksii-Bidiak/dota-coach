import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/**
 * CR-01's pin (01.7 gap closure, 2026-09-01 —
 * `.planning/phases/01.7-replay-field-audit/01.7-REVIEW.md` CR-01).
 *
 * `damageBooleanProbe.ts`'s `attacker_team`/`target_team` call sites passed
 * a HARDCODED LITERAL `true` as the shared `record()` helper's `actual`
 * parameter, with the agreement test itself supplied as `witness`. The
 * helper is built for "does independent witness W predict boolean field B",
 * and forcing an identity-join comparison through it this way made the
 * printed "agreement rate" mathematically GUARANTEED to read ~100%
 * regardless of the real data: whenever `witness` is true, `if (actual)`
 * always fires (since `actual` is a compile-time constant), so
 * `witnessTrueActualTrue` increments in lock-step with `witnessTrueRows` on
 * every row.
 *
 * This exact defect CLASS had already escaped once in this same file
 * (`01.7-06-SUMMARY.md`: a first-draft gating bug produced a
 * mathematically-impossible 100%-everywhere signature, caught before
 * landing). This pin exists so a THIRD instance — in either probe that
 * shares this `record()`/`recordTS()` shape — cannot land unnoticed the way
 * the second one did.
 *
 * Scans the raw TypeScript source rather than importing the probes as
 * modules: both files are top-level-EXECUTING CLIs (open a DB connection,
 * may `process.exit()` on import) — importing them would run that as an
 * import side effect. `rawStreamKeyPin.test.ts` and
 * `weakClassPartition.test.ts` already establish `readFileSync` plus
 * static-pattern scanning as this repo's way to pin invariants inside files
 * that cannot be safely imported.
 */

const here = dirname(fileURLToPath(import.meta.url));

const PROBES: { file: string; fnName: string }[] = [
  { file: join(here, "damageBooleanProbe.ts"), fnName: "record" },
  { file: join(here, "deathHealAbilityProbe.ts"), fnName: "recordTS" },
];

/**
 * Strips `/* ... *\/` block comments and `// ...` line comments before
 * scanning. Both probe files' own doc comments now discuss `record()`/
 * `recordTS()` IN PROSE (e.g. "never routed through record()/TwoSidedTally")
 * — without this, `findCallArgs` below would treat that empty-parens prose
 * mention as a zero-argument "call" and the length-3 assertion would fail
 * on a false positive rather than a real defect. Safe here: neither probe
 * file contains a `://` inside a string literal (verified directly) that a
 * naive `//` strip could otherwise mistake for a comment.
 */
function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
}

/**
 * Finds every CALL (never the `function fnName(...)` declaration) of
 * `fnName(...)` in `source`, returning each call's raw, unsplit argument
 * text via balanced-paren scanning. A plain non-greedy regex
 * (`fnName\([\s\S]*?\)`) would stop at the FIRST `)`, which is wrong the
 * moment an argument itself contains a call, e.g.
 * `isHeroUnitName(event.attackerUnit)` — truncating the argument list
 * before the real close paren.
 */
function findCallArgs(source: string, fnName: string): string[] {
  const needle = `${fnName}(`;
  const calls: string[] = [];
  let searchFrom = 0;
  for (;;) {
    const idx = source.indexOf(needle, searchFrom);
    if (idx === -1) break;
    const before = source[idx - 1];
    const isPartOfLongerIdentifier =
      before !== undefined && /[A-Za-z0-9_$]/.test(before);
    const precedingText = source.slice(Math.max(0, idx - 30), idx);
    const isDeclaration = /\bfunction\s+$/.test(precedingText);
    if (isPartOfLongerIdentifier || isDeclaration) {
      searchFrom = idx + needle.length;
      continue;
    }
    let depth = 1;
    let i = idx + needle.length;
    while (i < source.length && depth > 0) {
      if (source[i] === "(") depth += 1;
      else if (source[i] === ")") depth -= 1;
      i += 1;
    }
    calls.push(source.slice(idx + needle.length, i - 1));
    searchFrom = i;
  }
  return calls;
}

/**
 * Splits one call's argument text on top-level commas only — depth-aware,
 * so a nested call's own comma-separated arguments (or an object/array
 * literal) are never split here.
 */
function splitTopLevelArgs(argText: string): string[] {
  const args: string[] = [];
  let depth = 0;
  let current = "";
  for (const ch of argText) {
    if (ch === "(" || ch === "[" || ch === "{") depth += 1;
    if (ch === ")" || ch === "]" || ch === "}") depth -= 1;
    if (ch === "," && depth === 0) {
      args.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  if (current.trim().length > 0) args.push(current);
  return args.map((a) => a.trim());
}

describe("record()/recordTS() actual argument — CR-01 pin", () => {
  for (const { file, fnName } of PROBES) {
    const label = file.split(/[/\\]/).pop();

    it(`${fnName}() calls in ${label} exist and are found by this pin's own scanner`, () => {
      const source = stripComments(readFileSync(file, "utf8"));
      const calls = findCallArgs(source, fnName);
      // A sanity floor, not a magic number: if this ever reads 0, the
      // scanner itself broke (e.g. the function was renamed) — silently
      // passing on zero calls is exactly the self-invalidating-gate shape
      // this repo has already been burned by (the check must fail LOUD
      // when it can no longer see what it is supposed to be checking).
      expect(calls.length).toBeGreaterThan(0);
    });

    it(`${fnName}() in ${label} never receives a hardcoded literal 'actual', and 'witness' is never textually identical to 'actual'`, () => {
      const source = stripComments(readFileSync(file, "utf8"));
      const calls = findCallArgs(source, fnName);
      for (const rawArgs of calls) {
        const args = splitTopLevelArgs(rawArgs);
        expect(args).toHaveLength(3);
        const [, witness, actual] = args as [string, string, string];

        // CR-01's exact shape: `actual` fixed to a compile-time boolean
        // constant makes the reported rate mathematically guaranteed,
        // independent of any real data — `witnessTrueActualTrue` increments
        // in lock-step with `witnessTrueRows` (or the FALSE-side symmetric
        // equivalent) no matter what the corpus actually contains.
        expect(actual).not.toMatch(/^(true|false)$/);

        // A second degenerate shape this helper is equally vulnerable to:
        // `witness` and `actual` textually identical (the SAME expression
        // fed to both sides) makes both rates trivially 100% by tautology
        // rather than by measurement of two independent facts.
        expect(witness.replace(/\s+/g, "")).not.toBe(
          actual.replace(/\s+/g, ""),
        );
      }
    });
  }
});
