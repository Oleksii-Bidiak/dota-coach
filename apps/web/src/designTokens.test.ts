import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * Colour names a MEANING, and since SPEC-0059 the meaning IS the class name.
 * A literal Tailwind palette class re-entering either tree is the language
 * leaking back out — and it leaks quietly, because `bg-emerald-950` renders
 * perfectly well next to `bg-positive-fill` while saying something the tone
 * table never agreed to.
 *
 * This is the automated half of `.claude/rules/frontend.md`; the rule already
 * said colour lives in packages/ui, and the app broke it in a dozen places
 * before there was anything to fail.
 */
const PALETTE =
  /\b(?:bg|text|border|fill|stroke|ring|accent|decoration|divide|outline|shadow|from|via|to)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/;

/**
 * Depth is `glow-*`, never `shadow-*` (SPEC-0063). Measured during SPEC-0059
 * rather than assumed: Tailwind INLINES a `--shadow-*` value into the utility
 * it generates, so a themed override of one is dead code and the light theme
 * would silently keep the dark shadow. A light theme is exactly the change that
 * tempts someone to "just use `shadow-`", and it fails in a way that looks like
 * a CSS specificity puzzle rather than a build-time one.
 *
 * The lookbehind is load-bearing: `theme.css` names `--shadow-*` in the comment
 * that explains all of this, and a gate that fails on its own explanation would
 * be deleted within a day.
 */
const SHADOW_UTILITY = /(?<![\w-])shadow-[a-z0-9[(]/;

const TREES = [
  resolve(process.cwd(), "src"),
  resolve(process.cwd(), "../../packages/ui/src"),
];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(tsx?|css|html)$/.test(entry.name) ? [path] : [];
  });
}

/** Every line in either tree that matches, named by file and number. */
function offendingLines(pattern: RegExp): string[] {
  return (
    TREES.flatMap(sourceFiles)
      // This file names both banned things on purpose — it is the thing doing
      // the checking, not a place colour or depth is decided.
      .filter((path) => !path.endsWith("designTokens.test.ts"))
      .flatMap((path) =>
        readFileSync(path, "utf8")
          .split("\n")
          .map((line, index) => ({ path, line, number: index + 1 }))
          .filter(({ line }) => pattern.test(line))
          .map(({ path: p, number, line }) => `${p}:${number} ${line.trim()}`),
      )
  );
}

describe("the design tokens", () => {
  it("have replaced every literal palette class", () => {
    expect(offendingLines(PALETTE)).toEqual([]);
  });

  it("carry depth as a glow, never as a shadow utility", () => {
    expect(offendingLines(SHADOW_UTILITY)).toEqual([]);
  });
});
