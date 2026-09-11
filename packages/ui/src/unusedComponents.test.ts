import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * The rule of three was amended for this package (SPEC-0062 §d): components
 * TRANSCRIBED from the approved design system are exempt, and are marked
 * unused until a screen uses them. The mark is not decoration — it is what
 * tells the next reader that a component's API is a proposal no usage has ever
 * pushed back on.
 *
 * The spec's own acceptance criterion asked the implementation to say whether
 * that mark is guarded by a test or by a review promise. **A test**, and this
 * is it: a review promise is a thing that holds until the first busy week.
 *
 * Removing a name from this list is the deliberate act of saying «a screen uses
 * it now», and the test then requires the line to be GONE — so the mark cannot
 * quietly outlive its truth either.
 */
const MARK = "no screen uses this yet";

/** Case-insensitive: the mark is written bold mid-sentence in some files. */
function carriesMark(source: string): boolean {
  return source.toLowerCase().includes(MARK);
}

const UNUSED = [
  "Avatar",
  "Badge",
  "Breadcrumbs",
  "Callout",
  "Checkbox",
  "Dialog",
  "IconButton",
  "Input",
  "Link",
  "NavItem",
  "Pagination",
  "ProgressBar",
  "Quote",
  "Select",
  "Switch",
  "Tag",
  "Textarea",
  "Toast",
  "Tooltip",
];

/** In use by a real screen — the mark would be a lie on these. */
const IN_USE = [
  "AppShell",
  // 07.1-06.7 (Wave 6.11) — the pinned lens+window band. Born USED:
  // `EffectMatrixSection` wraps the match controls in it in the landing
  // commit, so the transcribed component's «no screen uses this yet» mark
  // never applies. (The view TABS are not in it — they live in `AppShell`,
  // and two sticky rows at one offset overlap.)
  "StickyBand",
  "Button",
  "Card",
  // The chronology axis (SPEC-0075) — born used: the match «Хронологія» and
  // the room chronology adopted it in its landing commit.
  "ChronologyAxis",
  "Chip",
  // 01.5-06 (D-25) — the «Шкода» match view adopted this, inside an
  // overflow-x-auto wrapper, for the per-hero damage figures.
  "DataTable",
  // Phase 1.2 Plan 07 — the report's findings band, MIGRATED (not
  // transcribed) from `apps/web/src/components/ReportView.tsx`, so the
  // rule-of-three exemption's "no screen uses this yet" mark never applied
  // (`packages/ui/CLAUDE.md` § Rules): it arrived with a call site.
  "FindingsBand",
  // Same migration, same reasoning — the report's finding row.
  "InsightCard",
  // 07.1-06.2 Task 3 (founder ruling 2026-09-05) — the ability × hero
  // matrix's left-side hero selector, the first screen to use this component.
  "HeroSelectRail",
  "QuizQuestionCard",
  // Phase 7.1, 07.1-02 (D-02) — the ability × hero matrix's duration/count
  // toggle, the first screen to use this component.
  "Radio",
  "ReconstructionMap",
  // 07.1-06.1 Task 4 — an expanded ability row's per-target breakdown, the
  // first screen to use this component.
  "RelationBreakdown",
  // 07.1-06.5 Task 2 — the merged ability × hero matrix's per-cell caster-
  // relation colour, replacing RelationPanel (deleted — no consumer left
  // once the three relation panels became one table).
  "RelationValue",
  "SectionHeading",
  // «Вхід і матчі»'s canonical header strip (SPEC-0075 Phase 1b).
  "StatCell",
  // Phase 1.2 Plan 07 — the stat-strip container, migrated alongside
  // `VerdictBand` below.
  "StatStrip",
  // The room's attached-report tabs (SPEC-0073) — the first switch with no
  // address of its own.
  "Tabs",
  "ThemeToggle",
  // Phase 1.2 Plan 07 — the report's verdict band, migrated (not
  // transcribed) with a call site from its first commit.
  "VerdictBand",
];

const SRC = resolve(process.cwd(), "src");

function read(component: string): string {
  return readFileSync(join(SRC, `${component}.tsx`), "utf8");
}

describe("the transcribed components", () => {
  it("say so, every one of them", () => {
    const missing = UNUSED.filter((component) => !carriesMark(read(component)));
    expect(missing).toEqual([]);
  });

  it("drop the mark once a screen takes them", () => {
    const stale = IN_USE.filter((component) => carriesMark(read(component)));
    expect(stale).toEqual([]);
  });

  it("covers every component in the package", () => {
    // A component that is in neither list is a component nobody decided about.
    // A story is not a component and never earns a mark: `*.stories.tsx` is
    // excluded for the same reason `*.test.tsx` always was — it renders the
    // component, it is not one. (Added with the Storybook the design-system
    // sync renders from, 2026-09-10.)
    const shipped = readdirSync(SRC)
      .filter(
        (name) =>
          name.endsWith(".tsx") &&
          !name.endsWith(".test.tsx") &&
          !name.endsWith(".stories.tsx"),
      )
      .map((name) => name.replace(/\.tsx$/, ""));
    expect([...shipped].sort()).toEqual([...UNUSED, ...IN_USE].sort());
  });
});
