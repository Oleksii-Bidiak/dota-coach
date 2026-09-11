import { describe, expect, it } from "vitest";

// Same mechanism as `unverifiedFence.test.ts`: Vite/Vitest's `?raw` asset
// import (ambient-declared in `rawSource.d.ts`) reads a file's text as a
// plain string at build time — no `node:fs`, so this stays inside
// `packages/core`'s portability rule even though the third import below
// reaches OUTSIDE this package, into `apps/web`.
import effectMatrixSource from "./effectMatrix.ts?raw";
import abilityMatrixSource from "./abilityMatrix.ts?raw";
// 07.1-06.1 Task 4 — the fence GAINS a third core module in the same plan
// that loosens its renderer half, the shape a deliberate weakening should
// have (see this file's own 2026-09-05 doc comment above). The per-target
// breakdown reads `AbilityMatrixRow`, never a polarity field, and declares
// nothing about which entries helped or hurt.
import abilityRowBreakdownSource from "./abilityRowBreakdown.ts?raw";
// 07.1-06.2 Task 2 — the fence GAINS a fourth core module: the lens reads
// `AbilityMatrixRow` and its own `sourceHeroId`/relation blocks, never a
// polarity field, and decides only which rows to render, never a direction
// verdict.
import abilityMatrixLensSource from "./abilityMatrixLens.ts?raw";
// 07.1-07 Task 2 — the fence GAINS a fifth core module, and this one is not
// an extension of the fence so much as a REPAIR of it: `CasterRelation` and
// the cell type MOVED out of the fenced `abilityMatrix.ts` into this new
// shared module, so a polarity field added to the cell both streams read
// would have slipped past a fence that never opened the file it now lives
// in. That is `unverifiedFence.test.ts`'s own lesson arriving a second
// time, which is why it is repaired in the commit that caused it.
import matrixRowSource from "./matrixRow.ts?raw";
// The renderer's own text — `unverifiedFence.test.ts` taught this repo that
// a fence scoped to ONE file's text does not protect a second file
// (07.1-RESEARCH.md § Traps, item 2): a polarity field or a valenced tone
// added only to the component would slip past a fence that only ever read
// the two `packages/core` modules. The relative path below is resolved from
// THIS file's own directory (`packages/core/src/analysis/`), four levels up
// to the repo root, then into the component — verified by this test
// actually passing, not by inspection.
import abilityMatrixTableSource from "../../../../apps/web/src/components/AbilityMatrixTable.tsx?raw";
// 07.1-07 Task 5 — the renderer half gains the two surfaces «Шкода» put in
// front of a reader. `AbilityMatrixCards` is the PHONE shape of the same
// matrix and has been unfenced since it was written; `DamageMatrixSection`
// is a second production surface reading the same relation colours. Both are
// clean today, which is exactly when a fence is worth extending — this file's
// own lesson is that a refusal scoped to one file's text does not protect a
// second file.
import abilityMatrixCardsSource from "../../../../apps/web/src/components/AbilityMatrixCards.tsx?raw";
import damageMatrixSectionSource from "../../../../apps/web/src/components/DamageMatrixSection.tsx?raw";
// 07.1-08 — the third section, and the extraction all three now render
// through. `MatrixPanels` is where the relation reaches `packages/ui`, so it
// is the one file whose regression would show on every screen at once.
import healingMatrixSectionSource from "../../../../apps/web/src/components/HealingMatrixSection.tsx?raw";
import matrixPanelsSource from "../../../../apps/web/src/components/MatrixPanels.tsx?raw";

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
 *
 * **2026-09-05 — this fence was DELIBERATELY LOOSENED, and this paragraph
 * records that as what it is (07.1-06.1 Task 3).** The founder ruled on the
 * «Ефекти» exemplar: «червони(негативні/ворожі) ефекти і зелений(свої
 * союзні)» — colour on the STRUCTURAL axis, read enemy-cast = red,
 * self-/ally-cast = green. Red and green are a valenced tone, and the
 * renderer half above used to forbid ANY colour reaching `AbilityMatrixTable`
 * at all. This is a deliberate weakening of a guarantee shipped three waves
 * earlier, in `07.1-03`.
 *
 * **Still guaranteed, unchanged:**
 * - Neither `effectMatrix.ts` nor `abilityMatrix.ts` declares a field naming
 *   a direction verdict, and neither imports anything from the tone layer.
 * - `AbilityMatrixTable.tsx` itself declares no direction-verdict field and
 *   imports nothing from the tone layer OR from the new relation-colour
 *   layer — it makes no colour decision of its own.
 * - Colour is a TOTAL FUNCTION of the caster relation and of nothing else:
 *   `AbilityMatrixTable.tsx` hands the relation to `RelationPanel` and the
 *   panel alone decides the class, checked by the renderer describe block
 *   below and by the third describe block over the colour modules
 *   themselves.
 * - D-05's measurement is UNCHANGED (still 865/5,463 direction-pure) and its
 *   on-screen refusal line (`abilityMatrixPolarityRefusal`) still ships.
 *
 * **No longer guaranteed:** the renderer is no longer colour-free. Before
 * this date, `AbilityMatrixTable.tsx` rendered no colour at all beyond the
 * neutral tone; now it renders red or green depending on who cast an effect.
 * That is NOT polarity — nothing here claims an effect helped or hurt, only
 * who applied it — but it is a colour, and the old "no colour reaches this
 * screen" guarantee is the one item this loosening trades away.
 *
 * **A third describe block, added in the SAME commit that loosens the
 * renderer half, is what keeps this a fence rather than a relocation.** It
 * covers every `packages/ui` module that reads the relation map — DISCOVERED
 * (a Vite `import.meta.glob`, never a hand-maintained list of imports), so a
 * colour module added later joins it with no test edit. This is the trap
 * `unverifiedFence.test.ts`'s own doc comment already names: a refusal
 * scoped to one file's text does not protect a second file, and a refusal
 * that merely relocates into an unchecked file has not survived — it has
 * been withdrawn quietly.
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

/**
 * Strips the identifiers that NAME the refusal itself — `abilityMatrixPolarityRefusal`,
 * `damageMatrixPolarityRefusal`. A screen that prints «не стверджується, чи
 * ефект допоміг» has to reach for a label, and that label has the word
 * `Polarity` in it; failing a renderer for saying out loud what it refuses to
 * claim is the same mistake `stripComments` above already exists to avoid,
 * one layer down. What stays checked is every OTHER use of the six
 * spellings — a field, a variable, a tone.
 */
function stripRefusalLabels(source: string): string {
  return source.replace(/[A-Za-z]{0,40}PolarityRefusal/g, "");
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
    "abilityRowBreakdown.ts": stripComments(abilityRowBreakdownSource),
    "abilityMatrixLens.ts": stripComments(abilityMatrixLensSource),
    "matrixRow.ts": stripComments(matrixRowSource),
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

describe("the polarity fence — the renderers", () => {
  const renderers: Record<string, string> = {
    "AbilityMatrixCards.tsx": stripRefusalLabels(
      stripComments(abilityMatrixCardsSource),
    ),
    "DamageMatrixSection.tsx": stripRefusalLabels(
      stripComments(damageMatrixSectionSource),
    ),
    "HealingMatrixSection.tsx": stripRefusalLabels(
      stripComments(healingMatrixSectionSource),
    ),
    "MatrixPanels.tsx": stripRefusalLabels(stripComments(matrixPanelsSource)),
  };
  for (const [name, source] of Object.entries(renderers)) {
    it.each(DIRECTION_VERDICT_SPELLINGS)(
      `${name} declares no field naming a direction verdict (rejects "%s")`,
      (spelling) => {
        expect(source).not.toContain(spelling);
      },
    );
    it.each(TONE_LAYER_IMPORTS)(
      `${name} imports nothing from the tone layer (rejects "%s")`,
      (spelling) => {
        expect(source).not.toContain(spelling);
      },
    );
  }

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

  // 07.1-06.5 Task 2 REPLACES the previous assertion here, which named
  // `RelationPanel` — deleted in this same wave once the three relation
  // panels merged into one table. The new one states what IS true and is
  // stronger for being a SHAPE rather than a literal: the renderer hands a
  // relation to a `packages/ui` component (per cell, via `RelationValue`;
  // per breakdown row, via `RelationBreakdown`) rather than choosing a
  // colour itself. This is not an assertion about which colours exist —
  // that is the THIRD describe block below, over the colour modules
  // themselves.
  it("hands the relation to RelationValue/RelationBreakdown rather than choosing a colour itself", () => {
    expect(code).toContain("RelationValue");
    expect(code).toContain("relation={relation}");
    expect(code).toContain("RelationBreakdown");
    expect(code).not.toContain("RelationPanel");
    // Never a colour class or a colour-map import IN THIS FILE — the whole
    // point of the move.
    expect(code).not.toContain("casterRelationPalette");
    expect(code).not.toContain("RELATION_TEXT");
    expect(code).not.toContain("RELATION_LINE");
    expect(code).not.toContain("RELATION_FILL");
    expect(code).not.toContain("RELATION_BAR_BG");
  });
});

/**
 * Every `packages/ui` source file's raw text, read EAGERLY at collection
 * time — proven to resolve across the package boundary (07.1-06.1 Task 3):
 * this glob is rooted at THIS file's own directory
 * (`packages/core/src/analysis/`), three levels up to `packages/`, then into
 * `ui/src`, the same relative-path discipline the `AbilityMatrixTable.tsx`
 * import above already uses one level further out.
 */
const uiSourceModules = import.meta.glob("../../../ui/src/**/*.{ts,tsx}", {
  eager: true,
  query: "?raw",
  import: "default",
}) as Record<string, string>;

/** A module IMPORTS the relation map — never a bare substring match, which would also catch `index.ts`'s own comment explaining why the map is withheld. */
const IMPORTS_COLOUR_PALETTE = /from\s+["'][^"']*casterRelationPalette["']/;

/** Test files are never colour modules themselves — they check one, they do not become one by mentioning its name. */
function isTestFile(path: string): boolean {
  return path.endsWith(".test.ts") || path.endsWith(".test.tsx");
}

/**
 * The discovery rule (07.1-06.1 Task 3): a module either IS the palette
 * (`casterRelationPalette.ts` defines the map; it cannot "import" itself)
 * or IMPORTS it — either way, it is a module that renders a colour keyed on
 * the caster relation, exactly the population this half exists to fence.
 *
 * **Corrected 07.1-06.5 Task 2 — this comment was stale.** It named only
 * `casterRelationPalette.ts` and `RelationPanel.tsx`, but `RelationBreakdown.tsx`
 * has ALSO been in the discovered set since 07.1-06.1 (it imports the
 * palette's bar entry) — the comment simply never said so. Today, after
 * `RelationPanel.tsx` is deleted and `RelationValue.tsx` takes its place as
 * the per-cell consumer, this finds `casterRelationPalette.ts`,
 * `RelationBreakdown.tsx` and `RelationValue.tsx` — three modules. A module
 * added later joins automatically, with no edit to this file.
 */
function isColourModule(path: string, rawSource: string): boolean {
  if (isTestFile(path)) return false;
  if (path.endsWith("/casterRelationPalette.ts")) return true;
  return IMPORTS_COLOUR_PALETTE.test(rawSource);
}

const discoveredColourModules: Record<string, string> = {};
for (const [path, raw] of Object.entries(uiSourceModules)) {
  if (isColourModule(path, raw)) {
    discoveredColourModules[path.split("/").pop()!] = stripComments(raw);
  }
}

describe("the polarity fence — the shared-package colour modules (packages/ui/src, discovered)", () => {
  it("discovers a non-empty set of colour modules", () => {
    // A glob that silently resolved to nothing would pass every rejection
    // below by finding zero modules to check — themeParity.test.ts's own
    // null-check trap (a renamed selector must fail loudly), restated here
    // for a glob instead of a regex match.
    expect(Object.keys(discoveredColourModules).length).toBeGreaterThan(0);
  });

  for (const [name, code] of Object.entries(discoveredColourModules)) {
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

  it("the palette's exported maps key exactly the three relation members — a fourth key meaning a verdict cannot be added without failing", () => {
    const entry = Object.entries(uiSourceModules).find(([path]) =>
      path.endsWith("/casterRelationPalette.ts"),
    );
    expect(entry, "casterRelationPalette.ts was not discovered").toBeDefined();
    const raw = entry![1];
    const match =
      /RELATION_TEXT:\s*Record<CasterRelation,\s*string>\s*=\s*\{([^}]*)\}/.exec(
        raw,
      );
    expect(
      match,
      "RELATION_TEXT map not found in casterRelationPalette.ts",
    ).not.toBeNull();
    const keys = [...match![1]!.matchAll(/(\w+)\s*:/g)].map((m) => m[1]);
    expect(new Set(keys)).toEqual(new Set(["self", "ally", "enemy"]));
  });
});
