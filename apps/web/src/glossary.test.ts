import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * The glossary rule made checkable (SPEC-0075, founder correction
 * 2026-08-18): user-facing text writes «шкода», never «урон». The canonical
 * mockups predate the correction and still carry the word — this test is
 * what stops a port from re-importing it along with a layout.
 *
 * Scanned: the web i18n catalog, every packages/ui source, every core i18n
 * catalog — the three surfaces user-facing strings live in.
 */
const BANNED = /урон/i;

const SURFACES: Array<{ label: string; files: () => string[] }> = [
  {
    label: "apps/web i18n",
    files: () => [resolve(process.cwd(), "src/i18n.tsx")],
  },
  {
    label: "packages/ui src",
    files: () => {
      const dir = resolve(process.cwd(), "../../packages/ui/src");
      return readdirSync(dir)
        .filter((name) => name.endsWith(".ts") || name.endsWith(".tsx"))
        .map((name) => join(dir, name));
    },
  },
  {
    label: "packages/core i18n",
    files: () => {
      const dir = resolve(process.cwd(), "../../packages/core/src/i18n");
      return readdirSync(dir)
        .filter((name) => name.endsWith(".ts"))
        .map((name) => join(dir, name));
    },
  },
];

describe("glossary — «шкода», never «урон» (SPEC-0075)", () => {
  for (const surface of SURFACES) {
    it(`${surface.label} carries no «урон»`, () => {
      const offenders = surface
        .files()
        .filter((file) => BANNED.test(readFileSync(file, "utf8")));
      expect(offenders).toEqual([]);
    });
  }
});
