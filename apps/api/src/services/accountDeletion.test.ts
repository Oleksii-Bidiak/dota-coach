import { getTableColumns, getTableName, is } from "drizzle-orm";
import { PgTable } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";

import * as schema from "../db/schema";
import { DELETED_TABLES, RETAINED_TABLES } from "./accountDeletion";

/**
 * These run without a database on purpose. The manifest is the contract
 * (SPEC-0010) and the failure it guards against is a table added months from
 * now whose rows are never erased — which no amount of testing the SQL would
 * catch, because the SQL would be correct about the tables it knows.
 */

// `as unknown[]` because Object.values gives a union of the concrete table
// types, and a predicate may only narrow to a subtype — the whole point here
// is to ask drizzle which values are tables rather than to trust the union.
const tables = (Object.values(schema) as unknown[]).filter(
  (value): value is PgTable => is(value, PgTable),
);

const tableName = (table: PgTable): string => getTableName(table);

describe("the deletion manifest vs the live schema", () => {
  it("covers every table with a steam_account_id column", () => {
    const personal = tables
      .filter((table) => "steamAccountId" in getTableColumns(table))
      .map(tableName);

    expect(personal.length).toBeGreaterThan(0);
    for (const name of personal) {
      // A table added with a steam_account_id and no deletion is personal data
      // retained silently and indefinitely — the exact failure the schema's
      // lack of foreign keys makes easy.
      expect(DELETED_TABLES).toContain(name);
    }
  });

  it("accounts for every table in the schema, one way or the other", () => {
    // corpus_labels carries the account inside the cohort VALUE rather than a
    // column, so the check above cannot see it; it is in DELETED_TABLES.
    // Anything genuinely impersonal is in RETAINED_TABLES with a reason.
    const covered = new Set<string>([...DELETED_TABLES, ...RETAINED_TABLES]);
    const uncovered = tables.map(tableName).filter((n) => !covered.has(n));
    expect(uncovered).toEqual([]);
  });

  it("keeps matches, and says so rather than forgetting it", () => {
    // The one row-set that stays: a public match holding nine other players
    // who did not ask to be deleted.
    expect(RETAINED_TABLES).toContain("matches");
    expect(DELETED_TABLES).not.toContain("matches");
  });

  it("deletes sessions last, because it is also the token revocation", () => {
    expect(DELETED_TABLES.at(-1)).toBe("sessions");
  });
});
