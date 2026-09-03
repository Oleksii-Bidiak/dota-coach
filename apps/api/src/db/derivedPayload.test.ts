import { describe, expect, it } from "vitest";

import { DERIVED_STREAMS } from "../corpus/streamManifest";
import {
  derivedRowSelection,
  derivedStreamSelection,
  foldDerivedRow,
} from "./derivedPayload";

/**
 * `foldDerivedRow` is the JS twin of `derivedPayload()`'s SQL fold, and the
 * production readers switched to it on 2026-09-03 because the SQL fold got
 * the backend killed on ONE current-parser row. These cases pin the three
 * equivalences the switch depends on — legacy row, decomposed row, absent
 * column — so a reader cannot quietly start seeing a shape `readParsedReplay`
 * never had.
 */
describe("foldDerivedRow", () => {
  it("reconstructs a LEGACY row (whole payload in raw, every stream column null) as raw itself", () => {
    const raw = { positions: [{ t: 1 }], heroDeaths: [], other: "residue" };
    const row: Record<string, unknown> = { raw };
    for (const { key } of DERIVED_STREAMS) row[key] = null;
    expect(foldDerivedRow(row)).toEqual(raw);
  });

  it("adds every non-null stream column to the residue, and a null column contributes no key at all", () => {
    const row: Record<string, unknown> = {
      raw: { other: "residue" },
      positions: [{ t: 1 }],
      damage: null,
    };
    const folded = foldDerivedRow(row);
    expect(folded.other).toBe("residue");
    expect(folded.positions).toEqual([{ t: 1 }]);
    expect("damage" in folded).toBe(false);
    // Never a key holding null — readParsedReplay reads that as present-but-empty.
    expect(Object.values(folded)).not.toContain(null);
  });

  it("lets a stream column OVERWRITE a same-named key left in raw, mirroring ||'s right-hand precedence", () => {
    const folded = foldDerivedRow({
      raw: { positions: [{ stale: true }] },
      positions: [{ fresh: true }],
    });
    expect(folded.positions).toEqual([{ fresh: true }]);
  });

  it("folds only the keys it is told the row was selected with, from an empty object when raw is absent", () => {
    const folded = foldDerivedRow(
      { positions: [{ t: 1 }], damage: [{ x: 1 }] },
      ["positions"],
    );
    expect(folded).toEqual({ positions: [{ t: 1 }] });
  });

  it("does not mutate the row it folds", () => {
    const row = { raw: { other: 1 }, positions: [{ t: 1 }] };
    const before = JSON.stringify(row);
    foldDerivedRow(row);
    expect(JSON.stringify(row)).toBe(before);
  });
});

describe("derivedRowSelection / derivedStreamSelection", () => {
  it("selects raw plus one column per registered stream, so a stream registered in DERIVED_STREAMS joins the read with no edit here", () => {
    const selection = derivedRowSelection();
    expect(Object.keys(selection).sort()).toEqual(
      ["raw", ...DERIVED_STREAMS.map((s) => s.key)].sort(),
    );
  });

  it("narrows to exactly the requested streams", () => {
    expect(
      Object.keys(derivedStreamSelection(["positions", "damage"])),
    ).toEqual(["positions", "damage"]);
  });
});
