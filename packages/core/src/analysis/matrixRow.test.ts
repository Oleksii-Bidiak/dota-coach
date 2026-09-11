import { describe, expect, it } from "vitest";

// Same `?raw` mechanism `polarityFence.test.ts` and `unverifiedFence.test.ts`
// use — Vite reads the file's text at build time, so no `node:fs` and the
// portability rule holds.
import matrixRowSource from "./matrixRow.ts?raw";
import { matrixCellValue, type MatrixCell } from "./matrixRow";

/**
 * 07.1-07 Task 2's own fence, and the reason it is a test rather than a
 * sentence.
 *
 * The shared cell was `{count, totalSeconds?}` for the whole of 07.1-01…06.7,
 * which was honest while one stream read it. «Шкода» is the second stream and
 * `totalSeconds` became a lie the moment it rendered damage; «Лікування» is
 * the third. The rename is only worth doing once, so what has to be stopped
 * is not the old name — it is the NEXT author who adds `totalHeal` or
 * `damageValue` to the shared cell because their stream is the one in front
 * of them.
 *
 * `packages/ui/CLAUDE.md`'s own history is the precedent: a rule that lived
 * as prose for a month was broken in a dozen places, and the fix was
 * `designTokens.test.ts`, not a firmer sentence.
 *
 * **The check reads DECLARED FIELD NAMES, never prose.** The doc comments in
 * `matrixRow.ts` say «seconds» and «damage» constantly, and they must — the
 * whole point of the module comment is to explain what the magnitude means
 * on each stream. Comments are stripped before anything is read.
 */
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((line) => !/^\s*\/\//.test(line))
    .join("\n");
}

/** Every field declared on an interface in this module, in declaration order. */
function declaredFieldNames(source: string): string[] {
  const names: string[] = [];
  for (const line of stripComments(source).split("\n")) {
    const match = /^\s{2}([A-Za-z][A-Za-z0-9]{0,60})\??:/.exec(line);
    if (match?.[1] !== undefined) names.push(match[1]);
  }
  return names;
}

/** `totalSeconds` → `["total", "seconds"]`, so a unit is caught wherever in the name it sits. */
function camelWords(name: string): string[] {
  return name
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .split(" ");
}

/**
 * Units a stream could measure its magnitude in. A field on the SHARED type
 * may not name one of these: the moment it does, the type describes one
 * stream and the other two are carrying a field whose name is false about
 * them.
 *
 * `count` is deliberately absent — a tally is a tally on every stream, which
 * is why that half of the cell never had to be renamed.
 */
const UNIT_WORDS = [
  "seconds",
  "second",
  "secs",
  "ms",
  "millis",
  "minutes",
  "duration",
  "damage",
  "heal",
  "healing",
  "hp",
  "mana",
  "gold",
  "xp",
  "hits",
  "casts",
  "stacks",
] as const;

describe("the shared matrix row (07.1-07 Task 2)", () => {
  describe("no declared field names a unit", () => {
    const fields = declaredFieldNames(matrixRowSource);

    it("finds the fields it means to check, so a silent zero cannot pass", () => {
      // A regex that matched nothing would make every assertion below
      // vacuously true — the self-invalidating gate this repo has paid for
      // (`.claude/rules/documentation.md`). Naming the expected members
      // makes the check fail loudly if the module is restructured.
      expect(fields).toEqual(
        expect.arrayContaining([
          "count",
          "magnitude",
          "abilityKey",
          "sourceHeroId",
          "cells",
          "totals",
        ]),
      );
    });

    it.each(UNIT_WORDS)('no field is named after "%s"', (unit) => {
      const offenders = fields.filter((field) =>
        camelWords(field).includes(unit),
      );
      expect(offenders).toEqual([]);
    });
  });

  describe("matrixCellValue — absence is never a zero", () => {
    const closed: MatrixCell = { count: 3, magnitude: 12.5 };
    const neverClosed: MatrixCell = { count: 3 };
    const genuineZero: MatrixCell = { count: 2, magnitude: 0 };

    it("reads the magnitude in magnitude mode and the tally in count mode", () => {
      expect(matrixCellValue(closed, "magnitude")).toBe(12.5);
      expect(matrixCellValue(closed, "count")).toBe(3);
    });

    it("reports an absent magnitude as absent, not as zero", () => {
      // The whole reason `magnitude` is optional: a modifier span that never
      // closed has a count and no duration, and the screen must print `—`
      // rather than `0.0 с`. A `?? 0` anywhere on this path is the defect.
      expect(matrixCellValue(neverClosed, "magnitude")).toBeUndefined();
      expect(matrixCellValue(neverClosed, "count")).toBe(3);
    });

    it("keeps a genuine zero magnitude distinct from an absent one", () => {
      // Damage can legitimately land a 0-value entry (fully mitigated), and a
      // truthiness test would turn it into «no cell». `=== undefined` is the
      // only correct test and this pins it.
      expect(matrixCellValue(genuineZero, "magnitude")).toBe(0);
    });

    it("reports an absent cell as absent in either mode", () => {
      expect(matrixCellValue(undefined, "magnitude")).toBeUndefined();
      expect(matrixCellValue(undefined, "count")).toBeUndefined();
    });
  });
});
