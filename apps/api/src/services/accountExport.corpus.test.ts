import { describe, expect, it } from "vitest";

import { createDb } from "../db";
import { loadEnvFiles } from "../env";
import { exportAccount } from "./accountExport";

loadEnvFiles();
const databaseUrl = process.env["DATABASE_URL"];

/** The founder's corpus is the only place with real ten-player payloads. */
const FOUNDER = 1088267496;

/**
 * The projection, checked against real data rather than fixtures (SPEC-0013).
 *
 * A fixture proves the code does what the fixture says. What has to be true
 * here is that no OTHER player's data reaches the output across a thousand
 * real matches, whatever shape the vendor happened to send — and only the
 * corpus can answer that. This is what turns "verified once by hand" into
 * "verified on every run", which is the condition the spec set before the
 * export could become an endpoint.
 */
describe.skipIf(databaseUrl === undefined)(
  "the export projection, over the real corpus",
  () => {
    it("never lets another player's id or metrics out", async () => {
      const db = createDb(databaseUrl!);
      try {
        const document = await exportAccount(db, FOUNDER);
        const matches = document.data.matches as {
          you: { steamAccountId: number };
          others: Record<string, unknown>[];
        }[];

        // Nothing to prove if the corpus is empty — say so rather than pass
        // vacuously, which is the failure mode this whole file exists to fix.
        expect(matches.length).toBeGreaterThan(100);

        const text = JSON.stringify(matches);
        const ids = new Set(
          [...text.matchAll(/"steamAccountId":\s*(\d+)/g)].map((m) => m[1]),
        );
        expect([...ids]).toEqual([String(FOUNDER)]);

        // And the other nine carry exactly two fields, no matter the match.
        for (const match of matches) {
          expect(match.you.steamAccountId).toBe(FOUNDER);
          for (const other of match.others) {
            expect(Object.keys(other).sort()).toEqual(["heroId", "isRadiant"]);
          }
        }
      } finally {
        await db.$client.end();
      }
    }, 120_000);
  },
);
