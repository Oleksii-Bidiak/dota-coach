import { timingSafeEqual } from "node:crypto";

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
  /** When Steam vouched — the client needs it to know when to re-authenticate. */
  verifiedAt: Date;
  /**
   * Binds the code to the browser that started the sign-in. Without it, an
   * attacker who obtains a code (their own callback returns one in a Location
   * header, unspent) can hand a victim `#code=…` and the victim's app will
   * adopt the ATTACKER's session — everything the victim then writes files
   * under the attacker's account.
   */
  binding: string;
  expiresAt: Date;
}

export interface HandoffStore {
  /**
   * Records an assertion nonce. Returns false if it was already seen — that
   * is a replayed callback, and the caller must stop before minting anything.
   */
  claimNonce(nonce: string): Promise<boolean>;
  put(record: HandoffRecord): Promise<void>;
  /**
   * Returns the record and destroys it. A second call gets nothing, and a
   * caller whose `binding` does not match gets nothing either — the row is
   * still consumed, so a wrong guess cannot be retried.
   */
  take(
    code: string,
    binding: string,
    now: Date,
  ): Promise<HandoffRecord | undefined>;
}

/** Nonces older than this cannot be replayed anyway — the assertion is stale. */
const NONCE_RETENTION_MS = 60 * 60 * 1000;

/** Constant-time, and length-checked first because timingSafeEqual throws. */
function sameBinding(stored: string, given: string): boolean {
  const a = Buffer.from(stored);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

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
      // Prune first: an abandoned code otherwise leaves a plaintext session
      // token sitting in the table indefinitely, and nothing else deletes it.
      await db.delete(authHandoff).where(lt(authHandoff.expiresAt, new Date(now())));
      await db.insert(authHandoff).values(record);
    },

    async take(code, binding, at) {
      // DELETE … RETURNING is the claim: two concurrent exchanges cannot both
      // come back with the row. The binding is compared AFTER the delete so a
      // wrong guess still burns the code.
      const rows = await db
        .delete(authHandoff)
        .where(and(eq(authHandoff.code, code), gt(authHandoff.expiresAt, at)))
        .returning();
      const row = rows[0];
      if (row === undefined) return undefined;
      return sameBinding(row.binding, binding) ? row : undefined;
    },
  };
}

/** In-memory adapter — dev without Postgres, and route tests. */
export function createMemoryHandoffStore(
  now: () => number = () => Date.now(),
): HandoffStore {
  // Pruned like the Postgres one. Without it, an unauthenticated GET to the
  // callback grows this set forever — the endpoint is reachable before the
  // nonce is claimed, so every hostile request would cost memory permanently.
  const nonces = new Map<string, number>();
  const codes = new Map<string, HandoffRecord>();
  return {
    claimNonce: (nonce) => {
      for (const [seen, at] of nonces) {
        if (at < now() - NONCE_RETENTION_MS) nonces.delete(seen);
      }
      if (nonces.has(nonce)) return Promise.resolve(false);
      nonces.set(nonce, now());
      return Promise.resolve(true);
    },
    put: (record) => {
      for (const [code, held] of codes) {
        if (held.expiresAt.getTime() < now()) codes.delete(code);
      }
      codes.set(record.code, record);
      return Promise.resolve();
    },
    take: (code, binding, at) => {
      const record = codes.get(code);
      codes.delete(code);
      if (record === undefined || record.expiresAt <= at) {
        return Promise.resolve(undefined);
      }
      return Promise.resolve(
        sameBinding(record.binding, binding) ? record : undefined,
      );
    },
  };
}
