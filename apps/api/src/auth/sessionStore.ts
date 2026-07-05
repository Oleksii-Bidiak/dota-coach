import { randomBytes } from "node:crypto";

/** An issued bearer session — one token, one Steam account. */
export interface Session {
  token: string;
  steamAccountId: number;
}

/**
 * Session port (SPEC-0001 v1b). Postgres adapter for persistence, in-memory
 * for dev/tests — same split as the vendor cache.
 */
export interface SessionStore {
  create(steamAccountId: number): Promise<Session>;
  get(token: string): Promise<Session | undefined>;
}

/** 256 bits of randomness, URL-safe — opaque by construction. */
export function newSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

/** In-memory adapter — dev without Postgres and integration tests. */
export function createMemorySessionStore(): SessionStore {
  const sessions = new Map<string, Session>();
  return {
    create: (steamAccountId) => {
      const session = { token: newSessionToken(), steamAccountId };
      sessions.set(session.token, session);
      return Promise.resolve(session);
    },
    get: (token) => Promise.resolve(sessions.get(token)),
  };
}
