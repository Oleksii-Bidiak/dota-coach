import { stripRenderRefs, structureReport, type Report } from "@dotacoach/core";
import { getTableColumns, getTableName, is } from "drizzle-orm";
import { PgTable } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";

import * as schema from "../db/schema";
import {
  EXPORT_EXCLUDED,
  EXPORT_INCLUDED,
  renderExportedReport,
} from "./accountExport";

/**
 * The same guard the deletion manifest has, pointed the other way. Deletion
 * fails by keeping something; export fails by handing something over — so
 * every table needs an explicit in-or-out decision, and a table nobody
 * decided about must not compile away quietly.
 */
const tables = (Object.values(schema) as unknown[]).filter(
  (value): value is PgTable => is(value, PgTable),
);

describe("the export manifest vs the live schema", () => {
  it("has a decision for every table", () => {
    const decided = new Set<string>([...EXPORT_INCLUDED, ...EXPORT_EXCLUDED]);
    const undecided = tables
      .map((table) => getTableName(table))
      .filter((name) => !decided.has(name));
    expect(undecided).toEqual([]);
  });

  it("decides each table exactly once", () => {
    const both = EXPORT_INCLUDED.filter((name) =>
      (EXPORT_EXCLUDED as readonly string[]).includes(name),
    );
    expect(both).toEqual([]);
  });

  it("includes every table that holds this account's data", () => {
    // Anything with a steam_account_id is about a person; leaving one out of
    // an export is an incomplete answer to a legal request.
    const personal = tables
      .filter((table) => "steamAccountId" in getTableColumns(table))
      .map((table) => getTableName(table));
    for (const name of personal) {
      // auth_handoff is the one exception and it is excluded on purpose: it
      // holds a live sign-in credential, not a record of anything.
      if (name === "auth_handoff") {
        expect(EXPORT_EXCLUDED).toContain(name);
        continue;
      }
      expect(EXPORT_INCLUDED).toContain(name);
    }
  });

  it("never exports the shared aggregates", () => {
    expect(EXPORT_EXCLUDED).toContain("benchmarks");
    expect(EXPORT_EXCLUDED).toContain("vendor_call_counters");
  });
});

describe("renderExportedReport (SPEC-0031, review 2026-08-02)", () => {
  const refsReport: Report = {
    matchId: 1,
    role: "pos1",
    bracket: "legend",
    locale: "uk",
    // Exactly buildNarrative's output for this insight set — the rendered
    // narrative is REBUILT from the structure, so the fixture must match.
    narrative:
      "Ти закрив гру — Перемога за 38:16. За доступними даними цього матчу суттєвих прогалин не видно.",
    narrativeSource: "template",
    insights: [
      {
        id: "macro.victory",
        phase: "macro",
        severity: "strength",
        kind: "observation",
        title: "Ти закрив гру",
        evidence: "Перемога за 38:16.",
        timestamps: [],
        refs: {
          title: { lit: "Ти закрив гру" },
          evidence: { lit: "Перемога за 38:16." },
        },
      },
    ],
  };

  it("exports a structured row as a RENDERED report, not an internal format", () => {
    const exported = renderExportedReport(structureReport(refsReport));
    expect(exported).toEqual(stripRenderRefs(refsReport));
    // The internal ref format must never reach a portability document.
    expect(JSON.stringify(exported)).not.toContain('"msg"');
    expect(JSON.stringify(exported)).not.toContain('"lit"');
  });

  it("is WIDER than the served report, and keeps the pre-cap facts", () => {
    // This row is Art. 15 completeness, so it answers «what do you hold» — not
    // «what did I see». `outwardShape` in reportService strips `measuredFacts`
    // from the API response because those are numbers the 7-insight display cap
    // kept off the screen; the export deliberately keeps them, and an untested
    // divergence is how one of the two silently follows the other.
    const withFacts: Report = {
      ...refsReport,
      measuredFacts: { laningDeaths: 3, laneCs: { mine: 32, bracket: 62.86 } },
    };
    const exported = renderExportedReport(structureReport(withFacts)) as Report;
    expect(exported.measuredFacts).toEqual(withFacts.measuredFacts);
  });

  it("passes a legacy rendered row through verbatim", () => {
    const legacy = stripRenderRefs(refsReport);
    expect(renderExportedReport(legacy)).toBe(legacy);
  });
});
