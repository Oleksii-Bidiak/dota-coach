import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/**
 * D-14/D-15 (01.7-01) — the half that WATCHES THE GATE FAIL, mirroring
 * `docsFieldAuditGate.test.ts` exactly: spawn the REAL
 * `inventoryMeaningAudit.ts` script against a throwaway fixture tree and
 * assert both the exit code and that the output names the offending field.
 */
const here = dirname(fileURLToPath(import.meta.url));
const scriptPath = join(here, "inventoryMeaningAudit.ts");
const testdataRoot = join(here, "../../testdata/inventory-meaning-audit");

const require = createRequire(import.meta.url);
const tsxPackageJsonPath = require.resolve("tsx/package.json");
const tsxPackageJson = require(tsxPackageJsonPath) as { bin: string };
const tsxCliPath = join(dirname(tsxPackageJsonPath), tsxPackageJson.bin);

function runAuditAt(fixtureName: string): {
  status: number | null;
  output: string;
} {
  const root = join(testdataRoot, fixtureName);
  const result = spawnSync(
    process.execPath,
    [tsxCliPath, scriptPath, "--root", root],
    { encoding: "utf8" },
  );
  return {
    status: result.status,
    output: `${result.stdout}\n${result.stderr}`,
  };
}

function coveragePairLine(output: string): string | undefined {
  return output
    .split("\n")
    .find((line) => line.includes("modifierEvent.stateBooleans:"));
}

describe("inventoryMeaningAudit.ts — the gate (real process, watched to fail)", () => {
  it("the complete fixture (all 8 family names recorded) exits 0", () => {
    const { status, output } = runAuditAt("complete");
    expect(status).toBe(0);
    expect(output).toContain(
      "combatlog:modifierEvent.stateBooleans: 8/8 covered",
    );
  });

  it("a name removed from the descriptions artifact exits non-zero, naming it", () => {
    const { status, output } = runAuditAt("record-removed");
    expect(status).not.toBe(0);
    expect(output).toContain("hidden_modifier");
    expect(output).toContain("missingMeaning");
  });

  it("an undecidable record with no number in its evidence exits non-zero, naming it", () => {
    const { status, output } = runAuditAt("undecidable-without-number");
    expect(status).not.toBe(0);
    expect(output).toContain("hidden_modifier");
    expect(output).toContain("malformedUndecidable");
  });

  it("records authored for a group outside the coverage ledger exit non-zero with a ratchet message", () => {
    const { status, output } = runAuditAt("records-outside-ledger");
    expect(status).not.toBe(0);
    expect(output).toContain("ratchet");
    expect(output).toContain("someOtherFamily.notInLedger");
  });

  it("fifty invented, inventory-absent entries exit 0 and move NO printed number — the self-invalidation guard", () => {
    const complete = runAuditAt("complete");
    const inflated = runAuditAt("inflated-artifact");
    expect(inflated.status).toBe(0);
    const completePair = coveragePairLine(complete.output);
    const inflatedPair = coveragePairLine(inflated.output);
    expect(completePair).toBeDefined();
    expect(inflatedPair).toBe(completePair);
  });

  it("with no --root flag the default scan resolves the real repo root — the seam cannot point the gate at nothing", () => {
    const result = spawnSync(process.execPath, [tsxCliPath, scriptPath], {
      encoding: "utf8",
    });
    const output = `${result.stdout}\n${result.stderr}`;
    expect(output).toMatch(/^root /m);
    expect(output).toContain(join(here, "../../../.."));
  });

  // D-16 (01.7-03) — the build-drift mode: a name arriving in a build newer
  // than every DESCRIBED entry goes RED until an acknowledgement names it.
  it("a name arriving in a new build with no acknowledgement exits non-zero, naming the build and the name", () => {
    const { status, output } = runAuditAt("new-build-unacknowledged");
    expect(status).not.toBe(0);
    expect(output).toContain("6999");
    expect(output).toContain("new_valve_field");
    expect(output).toContain("unacknowledgedNewBuildName");
  });

  it("the SAME new-build name with a matching acknowledgement exits 0 — the discriminating pair", () => {
    const { status } = runAuditAt("new-build-acknowledged");
    expect(status).toBe(0);
  });

  it("an acknowledgement naming a difference that no longer matches exits non-zero, containing the literal 'stale'", () => {
    const { status, output } = runAuditAt("stale-acknowledgement");
    expect(status).not.toBe(0);
    expect(output).toContain("stale");
  });
});
