import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { extractEntityPropertyLiterals, isPropertyRead } from "./entityReadSet";

describe("extractEntityPropertyLiterals", () => {
  it("returns a dotted key path from a getUint call", () => {
    const source = `cellX, okX := getUint(e, "CBodyComponent.m_cellX")`;
    expect(extractEntityPropertyLiterals(source)).toEqual([
      "CBodyComponent.m_cellX",
    ]);
  });

  it("returns both the printf verb form and a bare literal, keeping both", () => {
    const source = `
      if h, ok := getUint(e, fmt.Sprintf("m_hItems.%04d", slot)); ok {
        _ = h
      }
      census.keys["m_hItems"] = "seen"
    `;
    const literals = extractEntityPropertyLiterals(source);
    expect(literals).toContain("m_hItems.%04d");
    expect(literals).toContain("m_hItems");
  });

  it("ignores literals with no m_-prefixed segment", () => {
    const source = `
      fmt.Fprintf(w, "container: %s\\n", container)
      x := "CBodyComponent"
    `;
    // "container: %s" fails the key-path shape (contains a space and a
    // colon); "CBodyComponent" has key-path shape but no m_-prefixed
    // segment, so neither is credited.
    expect(extractEntityPropertyLiterals(source)).toEqual([]);
  });

  it("dedupes and sorts, so two runs over the same source agree", () => {
    const source = `"m_iHealth" "m_flMana" "m_iHealth"`;
    expect(extractEntityPropertyLiterals(source)).toEqual([
      "m_flMana",
      "m_iHealth",
    ]);
  });

  // Anti-vacuity floor (Task 3, 01.3-11): a matcher that silently extracts
  // nothing marks every property unread and makes the gap look maximal for
  // the wrong reason. This test reads the REAL parser sources via its own
  // node:fs call — the module itself stays pure and never touches a
  // filesystem. Measured 2026-08-23: 35 unique literals, of which three are
  // `Dump`'s needles; the floor is deliberately below that and fails only
  // on a real collapse.
  it("extracts at least 25 literals from the real parser sources", () => {
    const repoRoot = join(
      dirname(fileURLToPath(import.meta.url)),
      "../../../..",
    );
    const dir = join(repoRoot, "services/replay-parser/internal/parse");
    const goFiles = readdirSync(dir).filter(
      (name) => name.endsWith(".go") && !name.endsWith("_test.go"),
    );
    const all = new Set<string>();
    for (const file of goFiles) {
      const source = readFileSync(join(dir, file), "utf8");
      for (const literal of extractEntityPropertyLiterals(source)) {
        all.add(literal);
      }
    }
    expect(all.size).toBeGreaterThanOrEqual(25);
  });
});

describe("isPropertyRead", () => {
  it("credits an exact match", () => {
    expect(isPropertyRead("m_iHealth", ["m_iHealth"])).toBe(true);
  });

  it("does not credit a prefix as a read", () => {
    expect(isPropertyRead("m_iHealthMax", ["m_iHealth"])).toBe(false);
  });

  it("credits an array-indexed key path against its base literal", () => {
    expect(isPropertyRead("m_hItems.0007", ["m_hItems"])).toBe(true);
  });

  it("credits an array-indexed key path against a printf-verb literal", () => {
    expect(isPropertyRead("m_hItems.0007", ["m_hItems.%04d"])).toBe(true);
  });

  it("refuses every one of Dump's three needles by substring", () => {
    const needles = ["m_cell", "m_vec", "m_h"];
    expect(isPropertyRead("CBodyComponent.m_cellX", needles)).toBe(false);
    expect(isPropertyRead("CBodyComponent.m_vecX", needles)).toBe(false);
    expect(isPropertyRead("m_hOwnerEntity", needles)).toBe(false);
    expect(isPropertyRead("m_hItems.0007", needles)).toBe(false);
  });

  it("credits a key path against any one of several patterns", () => {
    expect(
      isPropertyRead("m_vecAbilities.0012", [
        "m_hItems",
        "m_vecAbilities.%04d",
      ]),
    ).toBe(true);
  });

  it("refuses when no pattern matches under any of the three rules", () => {
    expect(isPropertyRead("m_flMana", ["m_iHealth", "m_hItems.%04d"])).toBe(
      false,
    );
  });
});
