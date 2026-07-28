import { eq } from "drizzle-orm";

import type { createDb } from "../db";
import { sessions } from "../db/schema";
import {
  newSessionToken,
  type Session,
  type SessionStore,
} from "./sessionStore";

/** Postgres adapter — sessions survive API restarts (SPEC-0001 v1b). */
export function createPostgresSessionStore(
  db: ReturnType<typeof createDb>,
): SessionStore {
  return {
    async create(steamAccountId, options) {
      const session: Session = {
        token: newSessionToken(),
        steamAccountId,
        verifiedAt: options?.verifiedAt ?? null,
      };
      await db.insert(sessions).values(session);
      return session;
    },
    async get(token) {
      // Explicit projection, so `verifiedAt` MUST be listed here. Session
      // makes it required precisely so forgetting this line does not compile.
      const rows = await db
        .select({
          token: sessions.token,
          steamAccountId: sessions.steamAccountId,
          verifiedAt: sessions.verifiedAt,
        })
        .from(sessions)
        .where(eq(sessions.token, token))
        .limit(1);
      return rows[0];
    },
    async revoke(token) {
      await db.delete(sessions).where(eq(sessions.token, token));
    },
  };
}
