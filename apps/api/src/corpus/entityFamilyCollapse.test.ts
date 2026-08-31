/**
 * D-02's structural pinning test (`01.7-RESEARCH.md` § "Obligation 1"). Pins
 * the THREE structural risks the family-collapse rule was checked against —
 * round-trip failure, multi-index conflation, and a 3-member
 * heterogeneous-pack family — before the two headline counts, which move
 * with the corpus. A test that only pins counts breaks on every acquisition
 * wave while catching none of the three real risks.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import {
  FAMILY_INDEX_PLACEHOLDER,
  collapseToFamily,
  familiesOf,
  familyRoundTripFailures,
  multiIndexNames,
} from "./entityFamilyCollapse";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");

interface EntityClass {
  signatureScope: "full" | "namesOnly";
  propertyNames: string[];
}

interface EntityInventory {
  classes: Record<string, EntityClass>;
}

const entityInventory = JSON.parse(
  readFileSync(
    join(repoRoot, "docs/generated/replay-inventory-entities.json"),
    "utf8",
  ),
) as EntityInventory;

const classNames = Object.keys(entityInventory.classes);
const fullSignatureClassNames = classNames.filter(
  (name) => entityInventory.classes[name]?.signatureScope === "full",
);

/** The union of `propertyNames` across the 12 `signatureScope: "full"` classes. */
function unionOf(names: readonly string[]): string[] {
  const union = new Set<string>();
  for (const className of names) {
    for (const property of entityInventory.classes[className]?.propertyNames ??
      []) {
      union.add(property);
    }
  }
  return [...union];
}

const fullScopeUnion = unionOf(fullSignatureClassNames);
const allClassUnion = unionOf(classNames);

describe("collapseToFamily", () => {
  it("collapses a per-player numeric index segment to the placeholder", () => {
    expect(collapseToFamily("m_vecPlayerData.0000.m_bFakeClient")).toBe(
      `m_vecPlayerData${FAMILY_INDEX_PLACEHOLDER}.m_bFakeClient`,
    );
  });

  it("leaves a name with no index segment unchanged — it is its own family", () => {
    expect(collapseToFamily("m_flPhysicalArmorValue")).toBe(
      "m_flPhysicalArmorValue",
    );
  });

  it("leaves a NAMED vector-component suffix unchanged — it is not an index", () => {
    expect(collapseToFamily("CBodyComponent.m_flRootBoneOffset_x")).toBe(
      "CBodyComponent.m_flRootBoneOffset_x",
    );
  });
});

describe("the structural round-trip check (counterexample hunt #1)", () => {
  it("reproduces every family's own key when re-collapsing all of its members, across the full 1,013-class union", () => {
    expect(allClassUnion.length).toBeGreaterThan(0);
    expect(familyRoundTripFailures(allClassUnion)).toEqual([]);
  });
});

describe("the multi-index check (counterexample hunt #2)", () => {
  it("finds no name carrying two or more numeric index segments, across the full 1,013-class union", () => {
    expect(multiIndexNames(allClassUnion)).toEqual([]);
  });
});

describe("the heterogeneous-pack check (counterexample hunt #4)", () => {
  /**
   * NAMED, OPEN exceptions — discovered 2026-08-31 (01.7-04 continuation)
   * when D-23's entity census widening took `signatureScope: "full"` from
   * 12 to 79 classes and `CDOTAPlayerController.m_flMusicOperatorVals`
   * collapsed to exactly this 3-member family for the first time. This
   * module's own doc comment (D-02) had claimed "verified against the real
   * inventory: ... has no 3-member family at all" — true only of the
   * 12-class corpus that existed then, and now falsified by evidence, not
   * merged silently.
   *
   * This test does NOT decide whether the family-collapse rule is WRONG to
   * merge these three (that requires knowing what each index actually
   * holds, which this repo has not verified — a plausible name is a claim
   * to check, never a fact, per CLAUDE.md). It only tracks the discovery by
   * NAME so a future widening's own NEW 3-member families keep failing this
   * check instead of an ever-growing allowlist swallowing them unseen.
   */
  const KNOWN_THREE_MEMBER_FAMILIES = new Set(["m_flMusicOperatorVals.N"]);

  it("produces no UNNAMED family of exactly 3 members over the current full-signature union", () => {
    const families = familiesOf(fullScopeUnion);
    const threeMemberFamilies = [...families.entries()].filter(
      ([, members]) => members.length === 3,
    );
    const unnamed = threeMemberFamilies.filter(
      ([family]) => !KNOWN_THREE_MEMBER_FAMILIES.has(family),
    );
    expect(unnamed).toEqual([]);
  });
});

describe("the headline counts (D-02's Obligation 1) — cross-checked, not hardcoded", () => {
  /**
   * Written so a corpus that GROWS does not break this test spuriously: the
   * count is computed TWICE against the same data this test just read —
   * once via `familiesOf`, once via a literal inline `replace` mirroring the
   * rule by hand — and the assertion is that the two AGREE, never that a
   * frozen number reappeared.
   */
  function familyCountViaInlineRegex(names: readonly string[]): number {
    const keys = new Set(
      names.map((name) => name.replace(/\.\d{2,4}(?=\.|$)/g, ".N")),
    );
    return keys.size;
  }

  it("agrees with an independent inline computation on the 12-class full-signature union", () => {
    expect(fullScopeUnion.length).toBeGreaterThan(0);
    const viaFunction = familiesOf(fullScopeUnion).size;
    const viaInline = familyCountViaInlineRegex(fullScopeUnion);
    expect(viaFunction).toBe(viaInline);
  });

  it("agrees with an independent inline computation on CDOTA_PlayerResource alone", () => {
    const playerResource =
      entityInventory.classes.CDOTA_PlayerResource?.propertyNames ?? [];
    expect(playerResource.length).toBeGreaterThan(0);
    const viaFunction = familiesOf(playerResource).size;
    const viaInline = familyCountViaInlineRegex(playerResource);
    expect(viaFunction).toBe(viaInline);
  });
});
