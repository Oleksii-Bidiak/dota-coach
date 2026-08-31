import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { afterEach, describe, expect, it } from "vitest";

/**
 * Spawns the REAL `replayDescribe.ts` script against a per-test COPY of a
 * fixture tree, in a fresh temp directory ("Write `replayDescribe.test.ts`
 * against fixture inventory files in a TEMP directory" — `01.3-16-PLAN.md`
 * Task 2) — never a direct run against the checked-in testdata, since this
 * script WRITES an artifact and a direct run would dirty a fixture on every
 * test pass.
 */
const here = dirname(fileURLToPath(import.meta.url));
const scriptPath = join(here, "replayDescribe.ts");
const testdataRoot = join(here, "../../testdata/replay-describe");

const require = createRequire(import.meta.url);
const tsxPackageJsonPath = require.resolve("tsx/package.json");
const tsxPackageJson = require(tsxPackageJsonPath) as { bin: string };
const tsxCliPath = join(dirname(tsxPackageJsonPath), tsxPackageJson.bin);

const tempDirs: string[] = [];

function copyFixture(caseName: string): string {
  const dir = mkdtempSync(join(tmpdir(), `replay-describe-${caseName}-`));
  cpSync(join(testdataRoot, caseName), dir, { recursive: true });
  tempDirs.push(dir);
  return dir;
}

function runDescribeAt(
  root: string,
  extraArgs: string[] = [],
): { status: number | null; output: string } {
  const result = spawnSync(
    process.execPath,
    [tsxCliPath, scriptPath, "--root", root, ...extraArgs],
    { encoding: "utf8" },
  );
  return {
    status: result.status,
    output: `${result.stdout}\n${result.stderr}`,
  };
}

function descriptionsPath(root: string): string {
  return join(root, "docs/generated/replay-field-descriptions.json");
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("replayDescribe.ts (real process)", () => {
  it("mints an entry per distinct name from the index-named layer files", () => {
    const root = copyFixture("basic-mint");
    const { status, output } = runDescribeAt(root);
    expect(status).toBe(0);
    expect(output).toContain("2 names minted");
    const written = JSON.parse(
      readFileSync(descriptionsPath(root), "utf8"),
    ) as { fields: Record<string, unknown> };
    expect(Object.keys(written.fields).sort()).toEqual([
      "m_iTestFlags",
      "test_field",
    ]);
  });

  it("the merge preserves authored prose byte-for-byte while refreshing machine-derived shape", () => {
    const root = copyFixture("merge-preserves-authored");
    const { status } = runDescribeAt(root);
    expect(status).toBe(0);
    const written = JSON.parse(
      readFileSync(descriptionsPath(root), "utf8"),
    ) as {
      fields: Record<
        string,
        {
          description?: string;
          provenance?: string;
          evidence?: unknown;
          observedOn: number;
          shapeCandidate: { kind: string };
          family?: string;
          routes?: unknown[];
          tier?: number | null;
          subject?: string;
          subjectNote?: string;
        }
      >;
    };
    const entry = written.fields.test_field;
    expect(entry).toBeDefined();
    // Authored fields preserved byte-for-byte.
    expect(entry?.description).toBe("A test field, authored by a human.");
    expect(entry?.provenance).toBe("measured");
    expect(entry?.evidence).toBe("cited from a test fixture");
    // D-10 (01.7-01) — the five new authored keys survive the same
    // byte-for-byte discipline as the original three.
    expect(entry?.family).toBe("test_field");
    expect(entry?.routes).toEqual([]);
    expect(entry?.tier).toBeNull();
    expect(entry?.subject).toBe("player");
    expect(entry?.subjectNote).toBe("A test field with no route decided.");
    // Machine-derived fields refreshed from the current inventory.
    expect(entry?.observedOn).toBe(42);
    expect(entry?.shapeCandidate.kind).toBe("unresolvedOnThisSignature");

    // A complete `undecidable` entry sitting alongside it survives too —
    // proving the merge does not treat "undecidable" as a special case that
    // needs its own preservation path.
    const undecidableEntry = written.fields.m_iTestFlags;
    expect(undecidableEntry?.provenance).toBe("undecidable");
    expect(undecidableEntry?.evidence).toEqual({
      refereeAttempted: "probe:modifier-vocabulary, rung 1 (test fixture)",
      rung: 1,
      number: "0/0 — no witness list buildable in this fixture",
      recordedIn:
        "docs/DATA-VERDICTS.md § Corpses — the name promised, the measurement refused",
    });
  });

  it("01.7-07 Task 3 Part A: mints a type: -namespaced entry per combat-log event type, alongside fields, and preserves its authored keys across a re-run", () => {
    const root = copyFixture("type-mint");
    const { status, output } = runDescribeAt(root);
    expect(status).toBe(0);
    // Two named types (one observed, one declared-but-never-observed) plus
    // the one field — three names total, matching the fixture's own count.
    expect(output).toContain("3 names minted");
    const written = JSON.parse(
      readFileSync(descriptionsPath(root), "utf8"),
    ) as {
      fields: Record<
        string,
        {
          layer: string;
          observedOn: number;
          description?: string;
          provenance?: string;
          evidence?: unknown;
          family?: string;
          routes?: unknown[];
          tier?: number | null;
          subject?: string;
          subjectNote?: string;
        }
      >;
    };
    // Namespaced — never colliding with the field literally named `type`
    // that a real combat-log inventory also carries.
    const observedType = written.fields["type:TEST_COMBATLOG_TYPE"];
    expect(observedType).toBeDefined();
    expect(observedType?.layer).toBe("combatLog");
    expect(observedType?.observedOn).toBe(99); // sum of `entries` across builds
    const unseenType = written.fields["type:TEST_COMBATLOG_UNSEEN_TYPE"];
    expect(unseenType).toBeDefined();
    expect(unseenType?.observedOn).toBe(0);
    // The field itself is untouched by the widening.
    expect(written.fields.test_field).toBeDefined();

    // Authored keys on the type entry survive byte-for-byte, on the SAME
    // discipline `merge-preserves-authored` already proves for fields.
    expect(observedType?.description).toBe(
      "A test combat-log type, authored by a human.",
    );
    expect(observedType?.provenance).toBe("measured");
    expect(observedType?.evidence).toBe("cited from a test fixture");
    expect(observedType?.family).toBe("types");
    expect(observedType?.routes).toEqual([]);
    expect(observedType?.tier).toBeNull();
    expect(observedType?.subject).toBe("neutral");
    expect(observedType?.subjectNote).toBe(
      "A structural discriminator; carries no claim about either side.",
    );

    // Re-run: byte-identical, proving the type entries survive a SECOND
    // pass, not just the one that merged them in.
    const before = readFileSync(descriptionsPath(root), "utf8");
    const second = runDescribeAt(root);
    expect(second.status).toBe(0);
    const after = readFileSync(descriptionsPath(root), "utf8");
    expect(after).toBe(before);
  });

  it("an undecidable entry with no evidence object halts non-zero, naming the entry", () => {
    const root = copyFixture("undecidable-without-evidence-halts");
    const { status, output } = runDescribeAt(root);
    expect(status).not.toBe(0);
    expect(output).toContain("test_field");
    expect(output).toContain("undecidable");
    expect(output).toContain("no evidence object");
  });

  it("a tier-4 route with a blank rule halts non-zero, naming the entry", () => {
    const root = copyFixture("tier4-route-no-rule-halts");
    const { status, output } = runDescribeAt(root);
    expect(status).not.toBe(0);
    expect(output).toContain("test_field");
    expect(output).toContain("tier-4 route");
    expect(output).toContain("unrefereed-tier4-route");
  });

  it("a fifth provenance tag halts non-zero, naming the entry", () => {
    const root = copyFixture("fifth-tag-halts");
    const { status, output } = runDescribeAt(root);
    expect(status).not.toBe(0);
    expect(output).toContain("test_field");
    expect(output).toContain("guessed");
  });

  it("a measured tag with no evidence field halts non-zero, naming the entry", () => {
    const root = copyFixture("measured-no-evidence-halts");
    const { status, output } = runDescribeAt(root);
    expect(status).not.toBe(0);
    expect(output).toContain("test_field");
    expect(output).toContain("no evidence field");
  });

  it("an inferred tag carrying evidence halts non-zero, naming the entry", () => {
    const root = copyFixture("inferred-with-evidence-halts");
    const { status, output } = runDescribeAt(root);
    expect(status).not.toBe(0);
    expect(output).toContain("test_field");
    expect(output).toContain("carries an evidence field");
  });

  it("a name absent from every layer file halts non-zero, naming the entry", () => {
    const root = copyFixture("invented-name-halts");
    const { status, output } = runDescribeAt(root);
    expect(status).not.toBe(0);
    expect(output).toContain("m_iNeverExistedAnywhere");
    expect(output).toContain("never in any layer file");
  });

  it("a name that left the inventory is retained with its last-seen build, never deleted", () => {
    const root = copyFixture("retained-name-kept");
    const { status } = runDescribeAt(root);
    expect(status).toBe(0);
    const written = JSON.parse(
      readFileSync(descriptionsPath(root), "utf8"),
    ) as {
      fields: Record<
        string,
        {
          lastSeenBuild?: number;
          description?: string;
          retainedSinceMissingFromInventory?: boolean;
        }
      >;
    };
    const retained = written.fields.old_gone_field;
    expect(retained).toBeDefined();
    expect(retained?.lastSeenBuild).toBe(999);
    expect(retained?.description).toBe(
      "A field that has since left the inventory.",
    );
    expect(retained?.retainedSinceMissingFromInventory).toBe(true);
    // The names still in the inventory are ALSO present — retention adds, never replaces.
    expect(written.fields.test_field).toBeDefined();
    expect(written.fields.m_iTestFlags).toBeDefined();
  });

  it("01.7-13 Task 1: mints a msg: -namespaced entry per distinct message leaf path, carries no excludedLayers, and preserves its authored keys across a re-run", () => {
    const root = copyFixture("message-mint");
    const { status } = runDescribeAt(root);
    expect(status).toBe(0);
    const written = JSON.parse(
      readFileSync(descriptionsPath(root), "utf8"),
    ) as {
      excludedLayers?: unknown;
      fields: Record<
        string,
        {
          layer: string;
          observedOn: number;
          callbacks?: string[];
          description?: string;
          provenance?: string;
          evidence?: unknown;
          family?: string;
          routes?: unknown[];
          tier?: number | null;
          subject?: string;
          subjectNote?: string;
        }
      >;
    };
    // The layer-3 exclusion is entirely gone from the artifact.
    expect(written.excludedLayers).toBeUndefined();

    const msgEntry = written.fields["msg:metadata.teams.players.custom_score"];
    expect(msgEntry).toBeDefined();
    expect(msgEntry?.layer).toBe("messages");
    expect(msgEntry?.observedOn).toBe(5);
    expect(msgEntry?.callbacks).toEqual(["OnCTestScoreboardCallback"]);
    // The field itself is untouched by the widening.
    expect(written.fields.test_field).toBeDefined();

    // Authored keys on the message entry survive byte-for-byte, on the SAME
    // discipline `merge-preserves-authored` already proves for combat-log
    // fields and `type-mint` proves for combat-log types.
    expect(msgEntry?.description).toBe(
      "A test message-layer field, authored by a human.",
    );
    expect(msgEntry?.provenance).toBe("measured");
    expect(msgEntry?.evidence).toBe("cited from a test fixture");
    expect(msgEntry?.family).toBe("msg:metadata.teams.players.custom_score");
    expect(msgEntry?.routes).toEqual([]);
    expect(msgEntry?.tier).toBeNull();
    expect(msgEntry?.subject).toBe("enemy");
    expect(msgEntry?.subjectNote).toBe(
      "A test scoreboard field with no route decided.",
    );

    // Re-run: byte-identical, proving the message entry survives a SECOND
    // pass, not just the one that merged it in.
    const before = readFileSync(descriptionsPath(root), "utf8");
    const second = runDescribeAt(root);
    expect(second.status).toBe(0);
    const after = readFileSync(descriptionsPath(root), "utf8");
    expect(after).toBe(before);
  });

  it("01.7-13 Task 1: the 67-inheriting-path rule — a message leaf path under OnCMsgDOTACombatLogEntry inherits its full verdict from the combat-log entry, and re-resolves after the source is corrected", () => {
    const root = copyFixture("message-inheritance");
    const { status } = runDescribeAt(root);
    expect(status).toBe(0);
    const firstWritten = JSON.parse(
      readFileSync(descriptionsPath(root), "utf8"),
    ) as {
      fields: Record<
        string,
        {
          layer: string;
          inheritsFrom?: string;
          description?: string;
          provenance?: string;
          evidence?: unknown;
          family?: string;
          routes?: unknown[];
          tier?: number | null;
          subject?: string;
          subjectNote?: string;
        }
      >;
    };
    const inheriting = firstWritten.fields["msg:stun_duration"];
    expect(inheriting).toBeDefined();
    expect(inheriting?.layer).toBe("messages");
    expect(inheriting?.inheritsFrom).toBe("stun_duration");
    // The full verdict, resolved from the combat-log source entry.
    expect(inheriting?.description).toBe(
      "The original, first-authored description of stun_duration.",
    );
    expect(inheriting?.provenance).toBe("measured");
    expect(inheriting?.evidence).toBe("cited from a test fixture");
    expect(inheriting?.family).toBe("modifierEvent.durations");
    expect(inheriting?.tier).toBe(3);
    expect(inheriting?.subject).toBe("pair");
    expect(inheriting?.subjectNote).toBe(
      "Describes an interaction between two units.",
    );
    expect(inheriting?.routes).toEqual([
      {
        id: "per-hero-stun-accounting",
        statement: "A candidate route.",
        tier: 3,
        status: "candidate",
      },
    ]);
    // The non-inheriting message entry sitting alongside it still mints,
    // proving inheritance does not swallow the general minting path.
    expect(
      firstWritten.fields["msg:metadata.teams.players.custom_score"],
    ).toBeDefined();

    // Now a human corrects the combat-log SOURCE entry's description —
    // proving the inheriting message entry is RESOLVED at generation time,
    // never copied once and left to drift.
    firstWritten.fields.stun_duration!.description =
      "A CORRECTED description of stun_duration, edited by a human.";
    writeFileSync(
      descriptionsPath(root),
      JSON.stringify(firstWritten, null, 2),
    );

    const { status: secondStatus } = runDescribeAt(root);
    expect(secondStatus).toBe(0);
    const secondWritten = JSON.parse(
      readFileSync(descriptionsPath(root), "utf8"),
    ) as { fields: Record<string, { description?: string }> };
    expect(secondWritten.fields["msg:stun_duration"]?.description).toBe(
      "A CORRECTED description of stun_duration, edited by a human.",
    );
  });

  it("--coverage prints two counts and does not write the artifact", () => {
    const root = copyFixture("basic-mint");
    const { status, output } = runDescribeAt(root, ["--coverage"]);
    expect(status).toBe(0);
    expect(output).toContain("priority:");
    expect(output).toContain("total:");
    expect(output).toMatch(/RATE/);
    expect(existsSync(descriptionsPath(root))).toBe(false);
  });
});
