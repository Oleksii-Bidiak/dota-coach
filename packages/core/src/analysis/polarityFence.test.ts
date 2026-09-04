import { describe, expect, it } from "vitest";

// Same mechanism as `unverifiedFence.test.ts`: Vite/Vitest's `?raw` asset
// import (ambient-declared in `rawSource.d.ts`) reads a file's text as a
// plain string at build time — no `node:fs`, so this stays inside
// `packages/core`'s portability rule even though the third import below
// reaches OUTSIDE this package, into `apps/web`.
import effectMatrixSource from "./effectMatrix.ts?raw";
import abilityMatrixSource from "./abilityMatrix.ts?raw";
// The renderer's own text — `unverifiedFence.test.ts` taught this repo that
// a fence scoped to ONE file's text does not protect a second file
// (07.1-RESEARCH.md § Traps, item 2): a polarity field or a valenced tone
// added only to the component would slip past a fence that only ever read
// the two `packages/core` modules. The relative path below is resolved from
// THIS file's own directory (`packages/core/src/analysis/`), four levels up
// to the repo root, then into the component — verified by this test
// actually passing, not by inspection.
import abilityMatrixTableSource from "../../../../apps/web/src/components/AbilityMatrixTable.tsx?raw";

/**
 * D-05's structural fence (07.1-03, ROADMAP criterion 3): polarity
 * (negative/positive) is refused, and this test is what keeps that refusal
 * true after an author who never read the decision reaches for a colour.
 *
 * **This is measured, not stylistic.** Only 865 of 5,463 (15.8%) hero-bearer
 * `add` events on match `8978267656` carry a direction-pure typed flag
 * (`packages/core/src/analysis/effectMatrix.ts`'s own `carriesTypedFlag`).
 * `auraModifier` splits self:188/ally:851/enemy:338 and says nothing about
 * direction on its own. `motionControllerModifier` is self-applied in 80 of
 * 173 cases (Eul's, Force Staff on oneself) — assuming it hostile would be
 * wrong roughly half the time. And team relation, the strongest available
 * heuristic, is demonstrably not a referee: `item_assault` and
 * `lich_frost_shield` are the SAME modifier name serving a defensive role on
 * an ally and a hostile one on an enemy inside a single match
 * (`07.1-CONTEXT.md` D-05). A colour asserting a verdict here would be a
 * claim the data refuses to support.
 *
 * Two trees are checked because a false refusal has two independent ways to
 * become false: a field could reappear in the DATA (`effectMatrix.ts` /
 * `abilityMatrix.ts`), or a valenced TONE could reappear in the RENDERER
 * (`AbilityMatrixTable.tsx`) even if the data stays clean. Both halves must
 * hold for the refusal to be true on screen.
 */

/**
 * Strips `/* … *\/` block comments (including JSDoc) and full-line `//`
 * comments before a check reads a file's own text. D-05 is DISCUSSED in
 * prose throughout these files' own doc comments — the words "positive"/
 * "negative"/"polarity" name the thing being refused (see the module
 * comments in `abilityMatrix.ts` and `effectMatrix.ts` themselves) — so a
 * check that read raw, unstripped text would fail on the very files it
 * protects. `unverifiedFence.test.ts`'s line-only `//` strip does not reach
 * a `/** … *\/` block comment; this one does, deliberately, because both
 * files under test carry exactly that kind of comment.
 */
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((line) => !/^\s*\/\//.test(line))
    .join("\n");
}

/** Every spelling a future author would reach for to name a direction verdict. */
const DIRECTION_VERDICT_SPELLINGS = [
  "polarity",
  "Polarity",
  "positive",
  "Positive",
  "negative",
  "Negative",
] as const;

/** `packages/ui/src/tones.ts`'s own exports — deliberately not re-exported from `index.ts`, so importing any of these is itself the violation. */
const TONE_LAYER_IMPORTS = [
  "tones",
  "TONE_TEXT",
  "TONE_BORDER",
  "TONE_FILL",
  "TONE_MARK_BG",
  "TONE_LINE_BG",
] as const;

describe("the polarity fence — packages/core (D-05, ROADMAP criterion 3)", () => {
  const modules: Record<string, string> = {
    "effectMatrix.ts": stripComments(effectMatrixSource),
    "abilityMatrix.ts": stripComments(abilityMatrixSource),
  };

  for (const [name, code] of Object.entries(modules)) {
    it.each(DIRECTION_VERDICT_SPELLINGS)(
      `${name} declares no field naming a direction verdict (rejects "%s")`,
      (spelling) => {
        expect(code).not.toContain(spelling);
      },
    );

    it.each(TONE_LAYER_IMPORTS)(
      `${name} imports nothing from the tone layer (rejects "%s")`,
      (spelling) => {
        expect(code).not.toContain(spelling);
      },
    );
  }
});

describe("the polarity fence — the renderer (AbilityMatrixTable.tsx)", () => {
  const code = stripComments(abilityMatrixTableSource);

  it.each(DIRECTION_VERDICT_SPELLINGS)(
    'declares no field naming a direction verdict (rejects "%s")',
    (spelling) => {
      expect(code).not.toContain(spelling);
    },
  );

  it.each(TONE_LAYER_IMPORTS)(
    'imports nothing from the tone layer (rejects "%s")',
    (spelling) => {
      expect(code).not.toContain(spelling);
    },
  );

  it("uses only the neutral tone for its caster-relation mark, on Chip's own tone prop", () => {
    // A positive assertion alongside the negative ones above: the ONE tone
    // this component is allowed to reach for is spelled out, so a future
    // reader sees what IS true, not only what is forbidden.
    expect(code).toContain('tone="neutral"');
  });
});
