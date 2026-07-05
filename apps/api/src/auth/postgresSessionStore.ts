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
    async create(steamAccountId) {
      const session: Session = { token: newSessionToken(), steamAccountId };
      await db.insert(sessions).values(session);
      return session;
    },
    async get(token) {
      const rows = await db
        .select({
          token: sessions.token,
          steamAccountId: sessions.steamAccountId,
        })
        .from(sessions)
        .where(eq(sessions.token, token))
        .limit(1);
      return rows[0];
    },
  };
}
