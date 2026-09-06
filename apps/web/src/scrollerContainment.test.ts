import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * A horizontal scroller must also be a CONTAINING BLOCK, or the
 * visually-hidden text inside it escapes and drags the whole page sideways.
 *
 * **Measured 2026-09-06, headless Chrome over CDP against the real
 * `#/match/8978267656/effects` route.** `document.documentElement.scrollWidth`
 * exceeded `clientWidth` at 1280 (1347 against 1265) and at 390 (942 against
 * 375), and the document's right edge matched, to the pixel, the right edge of
 * a `span.sr-only` reading «На ворогів» — `RelationValue`'s relation label,
 * sitting deep inside a 1015px table. Adding `position: relative` to the
 * scrollers in the live page took the document to 1265 and 375; removing it
 * again restored 1347 and 942, in the same run.
 *
 * The mechanism, which is why three attempts at "add a width class" all
 * failed: Tailwind's `sr-only` is `position: absolute`, and an absolutely
 * positioned box is clipped by an `overflow` ancestor ONLY when that ancestor
 * is its containing block — that is, only when the ancestor is itself
 * positioned. An `overflow-x-auto` div with no `relative` clips the table it
 * wraps and lets every hidden label inside that table through, into the ROOT
 * scroller. The escaping boxes are 1px wide and invisible, so nothing on
 * screen looks wrong except that the page scrolls.
 *
 * 1600 read clean before the fix and that was luck, not health: the same
 * labels landed at 1507 inside a 1585 viewport. The defect was there the whole
 * time; only the window was wider than it.
 *
 * Every `DataTable` in this app is wrapped in this pair, so this was never one
 * table's bug — it was the same construction in ten places.
 */
const SCROLLER = /\boverflow-(?:x-)?(?:auto|scroll)\b/;

/** `relative` (or another positioning class) on the SAME element's class list. */
const POSITIONED = /\b(?:relative|absolute|fixed|sticky)\b/;

const TREES = [
  resolve(process.cwd(), "src"),
  resolve(process.cwd(), "../../packages/ui/src"),
];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.tsx$/.test(entry.name) ? [path] : [];
  });
}

/**
 * Reads the class list out of a `className="..."` attribute on the line, so a
 * prose mention of `overflow-x-auto` in a doc comment is not a finding — the
 * comments explaining this rule would otherwise fail it.
 */
function classListsOn(line: string): string[] {
  return [...line.matchAll(/className="([^"]*)"/g)].flatMap((match) =>
    match[1] === undefined ? [] : [match[1]],
  );
}

function unpositionedScrollers(): string[] {
  return TREES.flatMap(sourceFiles)
    .filter((path) => !path.endsWith("scrollerContainment.test.ts"))
    .flatMap((path) =>
      readFileSync(path, "utf8")
        .split("\n")
        .flatMap((line, index) =>
          classListsOn(line)
            .filter((classes) => SCROLLER.test(classes))
            .filter((classes) => !POSITIONED.test(classes))
            .map(() => `${path}:${index + 1} ${line.trim()}`),
        ),
    );
}

describe("every horizontal scroller", () => {
  it("is also a containing block, so hidden labels cannot escape it", () => {
    expect(unpositionedScrollers()).toEqual([]);
  });

  it("is actually being checked — the fence sees the scrollers that exist", () => {
    // A fence whose pattern silently stops matching passes forever. This
    // counts what it found rather than trusting that it found anything.
    const scrollers = TREES.flatMap(sourceFiles).flatMap((path) =>
      readFileSync(path, "utf8")
        .split("\n")
        .flatMap((line) => classListsOn(line).filter((c) => SCROLLER.test(c))),
    );
    expect(scrollers.length).toBeGreaterThanOrEqual(9);
  });
});
