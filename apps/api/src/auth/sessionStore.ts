import { randomBytes } from "node:crypto";

/**
 * An issued bearer session — one token, one Steam account.
 *
 * `verifiedAt` is REQUIRED rather than optional on purpose. The Postgres
 * adapter selects an explicit column list, so an optional field would compile
 * while every session silently read `undefined` — and the memory adapter,
 * which is what every route test uses, would keep behaving correctly and hide
 * it. Required turns that omission into a type error.
 *
 * Null means "someone asserted this account id"; a date means Steam itself
 * asserted it, at that moment (ADR-0010).
 */
export interface Session {
  token: string;
  steamAccountId: number;
  verifiedAt: Date | null;
}

/**
 * Session port (SPEC-0001 v1b). Postgres adapter for persistence, in-memory
 * for dev/tests — same split as the vendor cache.
 */
export interface SessionStore {
  /**
   * Always INSERTS. There is deliberately no "mark this token verified":
   * upgrading a token in place is account takeover — an attacker mints one,
   * gets the victim to complete a Steam login carrying it, and the flip binds
   * the attacker’s token to the victim’s account (ADR-0010).
   */
  create(
    steamAccountId: number,
    options?: { verifiedAt?: Date },
  ): Promise<Session>;
  get(token: string): Promise<Session | undefined>;
  /**
   * Revokes one token. Without this, signing out only forgets the token in the
   * browser while it stays valid on the server forever — nothing else deletes
   * a session row except erasing the whole account.
   */
  revoke(token: string): Promise<void>;
}

/** 256 bits of randomness, URL-safe — opaque by construction. */
export function newSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

/** In-memory adapter — dev without Postgres and integration tests. */
export function createMemorySessionStore(): SessionStore {
  const sessions = new Map<string, Session>();
  return {
    create: (steamAccountId, options) => {
      const session: Session = {
        token: newSessionToken(),
        steamAccountId,
        verifiedAt: options?.verifiedAt ?? null,
      };
      sessions.set(session.token, session);
      return Promise.resolve(session);
    },
    get: (token) => Promise.resolve(sessions.get(token)),
    revoke: (token) => {
      sessions.delete(token);
      return Promise.resolve();
    },
  };
}
