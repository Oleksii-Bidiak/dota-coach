import { and, eq, gt, lt } from "drizzle-orm";

import type { createDb } from "../db";
import { authHandoff, openidNonces } from "../db/schema";

/**
 * Two single-use records the Steam sign-in needs (SPEC-0012), kept together
 * because they share one property: both are claimed exactly once, and the
 * database is what makes "once" true rather than a check in application code.
 */

export interface HandoffRecord {
  code: string;
  token: string;
  steamAccountId: number;
  expiresAt: Date;
}

export interface HandoffStore {
  /**
   * Records an assertion nonce. Returns false if it was already seen — that
   * is a replayed callback, and the caller must stop before minting anything.
   */
  claimNonce(nonce: string): Promise<boolean>;
  put(record: HandoffRecord): Promise<void>;
  /** Returns the record and destroys it. A second call gets nothing. */
  take(code: string, now: Date): Promise<HandoffRecord | undefined>;
}

/** Nonces older than this cannot be replayed anyway — the assertion is stale. */
const NONCE_RETENTION_MS = 60 * 60 * 1000;

export function createPostgresHandoffStore(
  db: ReturnType<typeof createDb>,
  now: () => number = () => Date.now(),
): HandoffStore {
  return {
    async claimNonce(nonce) {
      // Prune opportunistically: the table would otherwise grow forever for
      // rows that stopped mattering after five minutes.
      await db
        .delete(openidNonces)
        .where(lt(openidNonces.seenAt, new Date(now() - NONCE_RETENTION_MS)));
      const inserted = await db
        .insert(openidNonces)
        .values({ nonce, seenAt: new Date(now()) })
        .onConflictDoNothing()
        .returning({ nonce: openidNonces.nonce });
      return inserted.length === 1;
    },

    async put(record) {
      await db.insert(authHandoff).values(record);
    },

    async take(code, at) {
      // DELETE … RETURNING is the claim: two concurrent exchanges cannot both
      // come back with the row.
      const rows = await db
        .delete(authHandoff)
        .where(and(eq(authHandoff.code, code), gt(authHandoff.expiresAt, at)))
        .returning();
      return rows[0];
    },
  };
}

/** In-memory adapter — dev without Postgres, and route tests. */
export function createMemoryHandoffStore(): HandoffStore {
  const nonces = new Set<string>();
  const codes = new Map<string, HandoffRecord>();
  return {
    claimNonce: (nonce) => {
      if (nonces.has(nonce)) return Promise.resolve(false);
      nonces.add(nonce);
      return Promise.resolve(true);
    },
    put: (record) => {
      codes.set(record.code, record);
      return Promise.resolve();
    },
    take: (code, at) => {
      const record = codes.get(code);
      codes.delete(code);
      return Promise.resolve(
        record !== undefined && record.expiresAt > at ? record : undefined,
      );
    },
  };
}
