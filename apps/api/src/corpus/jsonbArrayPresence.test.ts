import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import { createDb } from "../db";
import { loadEnvFiles } from "../env";
import {
  anyPlayerStatsArrayNonEmpty,
  anyPlayerStatsKeyPresent,
  jsonbArrayFieldNonEmpty,
} from "./jsonbArrayPresence";

/**
 * Regression test for the LAX-mode `jsonb_path_exists` bug found during
 * `01-01`'s adversarial verification pass (2026-08-21). PostgreSQL's default
 * LAX jsonpath mode auto-wraps a scalar in a single-element array before
 * applying an array-index accessor, so `jsonb_path_exists(x, '$.field[0]')`
 * reads a JSON `null` (STRATZ's shallow-fetch placeholder) as PRESENT. STRATZ
 * never writes `[]` on a shallow-fetched match — it writes `null` — so this
 * predicate shape reported `networthPerMinute`/`killEvents` at 100% coverage
 * when the honest figure was ~62%.
 *
 * This is a database integration test (`describe.skipIf`, the same house
 * pattern `postgresCorpusStore.test.ts` uses) because the bug lives in SQL
 * evaluation semantics, not in TypeScript logic — no unit test over plain JS
 * objects can reproduce a Postgres jsonpath quirk. Guarded on `DATABASE_URL`;
 * run with `docker compose up -d && pnpm db:migrate`. 0 vendor calls: every
 * fixture below is a JSON literal, never a row read from the corpus.
 */

loadEnvFiles();
const databaseUrl = process.env["DATABASE_URL"];

describe.skipIf(databaseUrl === undefined)(
  "jsonbArrayFieldNonEmpty / anyPlayerStatsArrayNonEmpty / anyPlayerStatsKeyPresent",
  () => {
    const db = createDb(databaseUrl!);

    /** A jsonb literal, bound as a text parameter and cast — never string-concatenated. */
    const literal = (value: unknown) => sql`${JSON.stringify(value)}::jsonb`;

    async function evaluate(expr: ReturnType<typeof sql>): Promise<boolean> {
      const rows = await db.execute<{ result: boolean }>(
        sql`select ${expr} as result`,
      );
      return rows[0]!.result;
    }

    describe("documented reproduction of the LAX-mode bug (old predicate)", () => {
      it("jsonb_path_exists(x, '$.players[*].stats.nw[0]') reads a JSON null as PRESENT — the bug", async () => {
        const buggy = sql`jsonb_path_exists(${literal({
          players: [{ stats: { nw: null } }],
        })}, '$.players[*].stats.nw[0]')`;
        expect(await evaluate(buggy)).toBe(true);
      });

      it("the same old predicate correctly reads an empty array as absent (why the bug survived review)", async () => {
        const buggy = sql`jsonb_path_exists(${literal({
          players: [{ stats: { nw: [] } }],
        })}, '$.players[*].stats.nw[0]')`;
        expect(await evaluate(buggy)).toBe(false);
      });
    });

    describe("anyPlayerStatsArrayNonEmpty (the fixed per-player predicate)", () => {
      it("counts a JSON null field as ABSENT, not present", async () => {
        const container = literal({ players: [{ stats: { nw: null } }] });
        expect(
          await evaluate(anyPlayerStatsArrayNonEmpty(container, "nw")),
        ).toBe(false);
      });

      it("counts an empty array as ABSENT", async () => {
        const container = literal({ players: [{ stats: { nw: [] } }] });
        expect(
          await evaluate(anyPlayerStatsArrayNonEmpty(container, "nw")),
        ).toBe(false);
      });

      it("counts a missing key as ABSENT", async () => {
        const container = literal({ players: [{ stats: {} }] });
        expect(
          await evaluate(anyPlayerStatsArrayNonEmpty(container, "nw")),
        ).toBe(false);
      });

      it("counts a non-empty array as PRESENT", async () => {
        const container = literal({ players: [{ stats: { nw: [1, 2] } }] });
        expect(
          await evaluate(anyPlayerStatsArrayNonEmpty(container, "nw")),
        ).toBe(true);
      });

      it("checks every player, not just index 0 — player 1 carries the array, player 0 does not", async () => {
        const container = literal({
          players: [{ stats: { nw: [] } }, { stats: { nw: [1] } }],
        });
        expect(
          await evaluate(anyPlayerStatsArrayNonEmpty(container, "nw")),
        ).toBe(true);
      });

      it("does not crash and reads absent when the players array itself is missing", async () => {
        const container = literal({});
        expect(
          await evaluate(anyPlayerStatsArrayNonEmpty(container, "nw")),
        ).toBe(false);
      });
    });

    describe("anyPlayerStatsKeyPresent (keyKnown, across every player)", () => {
      it("is true when the key exists with a null value (we looked, found nothing)", async () => {
        const container = literal({ players: [{ stats: { nw: null } }] });
        expect(await evaluate(anyPlayerStatsKeyPresent(container, "nw"))).toBe(
          true,
        );
      });

      it("is false when the key is genuinely missing from every player", async () => {
        const container = literal({ players: [{ stats: {} }] });
        expect(await evaluate(anyPlayerStatsKeyPresent(container, "nw"))).toBe(
          false,
        );
      });

      it("checks every player, not just index 0", async () => {
        const container = literal({
          players: [{ stats: {} }, { stats: { nw: null } }],
        });
        expect(await evaluate(anyPlayerStatsKeyPresent(container, "nw"))).toBe(
          true,
        );
      });
    });

    describe("jsonbArrayFieldNonEmpty (the top-level form, for match_replay_derived fields)", () => {
      it("counts a JSON null field as ABSENT", async () => {
        expect(
          await evaluate(
            jsonbArrayFieldNonEmpty(
              literal({ heroDeaths: null }),
              "heroDeaths",
            ),
          ),
        ).toBe(false);
      });

      it("counts an empty array as ABSENT", async () => {
        expect(
          await evaluate(
            jsonbArrayFieldNonEmpty(literal({ heroDeaths: [] }), "heroDeaths"),
          ),
        ).toBe(false);
      });

      it("counts a missing key as ABSENT, without crashing on the NULL jsonb_typeof", async () => {
        expect(
          await evaluate(jsonbArrayFieldNonEmpty(literal({}), "heroDeaths")),
        ).toBe(false);
      });

      it("counts a non-empty array as PRESENT", async () => {
        expect(
          await evaluate(
            jsonbArrayFieldNonEmpty(literal({ heroDeaths: [1] }), "heroDeaths"),
          ),
        ).toBe(true);
      });
    });
  },
);
