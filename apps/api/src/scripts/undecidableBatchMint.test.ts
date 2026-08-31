/**
 * Unit tests for `pnpm replay:mint-undecidable`'s pure logic
 * (`apps/api/src/scripts/undecidableBatchMint.ts`) — pins the four
 * `<behavior>` bullets from `01.7-11`'s own plan:
 *
 * 1. Missing any one of the four evidence flags refuses and names it.
 * 2. With all flags present, the plan (families to write) is computed
 *    BEFORE any write — `planMint`'s own return value is what the CLI
 *    prints before touching disk.
 * 3. A family whose record already carries a `provenance` is SKIPPED, never
 *    overwritten.
 * 4. `--dry-run` is a CLI-level concern (write vs no-write) built on top of
 *    the SAME pure `planMint` result — pinned here by asserting the plan
 *    itself never mutates anything (no `fs` import in this file).
 *
 * Deliberately imports the pure, exported functions directly. The CLI body
 * is guarded behind an `isMainModule` check (the SAME pattern
 * `entityCensusWiden.ts`/`replayDriftCheck.ts`/`replayInventory.ts` already
 * use), so importing this module for its pure functions never runs the CLI
 * or calls `process.exit()`.
 */
import { describe, expect, it } from "vitest";

import {
  buildRecord,
  planMint,
  resolveScope,
  terminalLeaf,
  validateFlags,
  validateRecordedIn,
  type MintFlags,
} from "./undecidableBatchMint";

const FULL_FLAGS: MintFlags = {
  referee: "entity census widening, tier T3/T4",
  rung: "1",
  number:
    "117 / 929 families unreached (T3+T4 alone 109/117); pnpm replay:families",
  recordedIn:
    "docs/REPLAY-FIELD-BARS.md § What the frozen entity inventory caps, in numbers",
  scope: "namesOnly-unreachable",
  note: "A family with no banked detail cannot be routed.",
};

function omitting(flag: keyof MintFlags): MintFlags {
  const clone: MintFlags = { ...FULL_FLAGS };
  delete clone[flag];
  return clone;
}

describe("validateFlags", () => {
  it("accepts a fully populated flag set", () => {
    expect(validateFlags(FULL_FLAGS)).toEqual({ ok: true, rung: 1 });
  });

  it("refuses and names --referee when missing", () => {
    expect(validateFlags(omitting("referee"))).toEqual({
      ok: false,
      missingFlag: "--referee",
    });
  });

  it("refuses and names --rung when missing", () => {
    expect(validateFlags(omitting("rung"))).toEqual({
      ok: false,
      missingFlag: "--rung",
    });
  });

  it("refuses and names --number when missing", () => {
    expect(validateFlags(omitting("number"))).toEqual({
      ok: false,
      missingFlag: "--number",
    });
  });

  it("refuses and names --recorded-in when missing", () => {
    expect(validateFlags(omitting("recordedIn"))).toEqual({
      ok: false,
      missingFlag: "--recorded-in",
    });
  });

  it("refuses and names --scope when missing", () => {
    expect(validateFlags(omitting("scope"))).toEqual({
      ok: false,
      missingFlag: "--scope",
    });
  });

  it("refuses and names --note when missing", () => {
    expect(validateFlags(omitting("note"))).toEqual({
      ok: false,
      missingFlag: "--note",
    });
  });

  it("refuses a rung outside 1|2|3", () => {
    const result = validateFlags({ ...FULL_FLAGS, rung: "4" });
    expect(result.ok).toBe(false);
  });

  it("refuses a blank string as if the flag were absent", () => {
    expect(validateFlags({ ...FULL_FLAGS, referee: "   " })).toEqual({
      ok: false,
      missingFlag: "--referee",
    });
  });
});

describe("validateRecordedIn", () => {
  it("refuses an anchor inside the descriptions artifact itself", () => {
    const result = validateRecordedIn(
      "docs/generated/replay-field-descriptions.json",
      () => true,
    );
    expect(result.ok).toBe(false);
  });

  it("refuses an anchor whose file part is a heading form pointing at the artifact", () => {
    const result = validateRecordedIn(
      "docs/generated/replay-field-descriptions.json § anything",
      () => true,
    );
    expect(result.ok).toBe(false);
  });

  it("refuses when the named file does not exist", () => {
    const result = validateRecordedIn(
      "docs/REPLAY-FIELD-BARS.md § Bars",
      () => false,
    );
    expect(result.ok).toBe(false);
  });

  it("accepts an external, existing anchor", () => {
    const result = validateRecordedIn(
      "docs/REPLAY-FIELD-BARS.md § Bars",
      () => true,
    );
    expect(result.ok).toBe(true);
  });
});

describe("terminalLeaf", () => {
  it("strips a leaf-index .N suffix", () => {
    expect(terminalLeaf("m_hItems.N")).toBe("m_hItems");
  });

  it("takes the last dot segment of a container-index family", () => {
    expect(terminalLeaf("m_vecPlayerTeamData.N.m_unFowTeam")).toBe(
      "m_unFowTeam",
    );
  });

  it("leaves a bare name unchanged", () => {
    expect(terminalLeaf("m_bGamePaused")).toBe("m_bGamePaused");
  });
});

describe("planMint", () => {
  it("computes the plan (toMint/skipped) BEFORE any write is attempted", () => {
    const families = ["fam_a", "fam_b", "fam_c"];
    const hasProvenance = (leaf: string) => leaf === "fam_b";
    const plan = planMint(families, hasProvenance);
    expect(plan.toMint).toEqual(["fam_a", "fam_c"]);
    expect(plan.skipped).toEqual(["fam_b"]);
  });

  it("never mutates its inputs — a batch mint can never overwrite a measured verdict", () => {
    const families = ["already_measured", "fresh_one"];
    const provenanced = new Set(["already_measured"]);
    const plan = planMint(families, (leaf) => provenanced.has(leaf));
    expect(plan.skipped).toEqual(["already_measured"]);
    expect(plan.toMint).toEqual(["fresh_one"]);
    // the predicate set itself is untouched
    expect(provenanced.size).toBe(1);
  });

  it("dedupes by record key, keeping the first occurrence's plan-membership", () => {
    const families = ["m_vecPlayerTeamData.N.m_iFoo", "CBodyComponent.m_iFoo"];
    const plan = planMint(families, () => false);
    // both families share the SAME bare-leaf key m_iFoo — only one should
    // ever be minted, since docs/generated/replay-field-descriptions.json
    // is keyed by bare leaf (CLAUDE.md: 0 dotted keys of 1057)
    expect(plan.toMint.length + plan.skipped.length).toBe(1);
  });

  it("returns an empty plan for an empty scope", () => {
    expect(planMint([], () => false)).toEqual({ toMint: [], skipped: [] });
  });
});

describe("buildRecord", () => {
  const opts = {
    referee: "entity census widening, tier T3/T4",
    rung: 1 as const,
    number: "117 / 929 families unreached",
    recordedIn:
      "docs/REPLAY-FIELD-BARS.md § What the frozen entity inventory caps, in numbers",
    note: "A family with no banked detail cannot be routed.",
  };

  it("mints an undecidable record with routes: [], tier: null, subject: neutral", () => {
    const record = buildRecord("some_family", opts);
    expect(record.provenance).toBe("undecidable");
    expect(record.routes).toEqual([]);
    expect(record.tier).toBeNull();
    expect(record.subject).toBe("neutral");
    expect(record.subjectNote).toBe(opts.note);
  });

  it("carries all four required evidence fields, non-empty", () => {
    const record = buildRecord("some_family", opts);
    expect(record.evidence.refereeAttempted).toBe(opts.referee);
    expect(record.evidence.rung).toBe(1);
    expect(record.evidence.number).toBe(opts.number);
    expect(record.evidence.recordedIn).toBe(opts.recordedIn);
  });

  it("sets family to the full family key, not the bare leaf", () => {
    const record = buildRecord("m_vecPlayerTeamData.N.m_someField", opts);
    expect(record.family).toBe("m_vecPlayerTeamData.N.m_someField");
  });
});

describe("resolveScope", () => {
  it("splits a comma-separated literal list, trimming whitespace", () => {
    expect(resolveScope("fam_a, fam_b ,fam_c", undefined)).toEqual([
      "fam_a",
      "fam_b",
      "fam_c",
    ]);
  });

  it("drops empty entries from a trailing comma", () => {
    expect(resolveScope("fam_a,fam_b,", undefined)).toEqual(["fam_a", "fam_b"]);
  });

  it("throws for the namesOnly-unreachable selector without an inventory", () => {
    expect(() => resolveScope("namesOnly-unreachable", undefined)).toThrow();
  });

  it("reads a newline-separated family list from a file when scope starts with @", () => {
    const fakeRead = (path: string) => {
      expect(path).toBe("families.txt");
      return "fam_a\nfam_b\n\nfam_c\n";
    };
    expect(resolveScope("@families.txt", undefined, fakeRead)).toEqual([
      "fam_a",
      "fam_b",
      "fam_c",
    ]);
  });

  it("throws for an @file scope without a file reader supplied", () => {
    expect(() => resolveScope("@families.txt", undefined)).toThrow();
  });
});
