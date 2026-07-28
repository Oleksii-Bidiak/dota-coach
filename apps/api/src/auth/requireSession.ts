import type {
  FastifyReply,
  FastifyRequest,
  preHandlerHookHandler,
} from "fastify";

import type { SessionStore } from "./sessionStore";

declare module "fastify" {
  interface FastifyRequest {
    /** Set by the requireSession preHandler; absent on public routes. */
    sessionAccountId?: number;
    /**
     * When Steam asserted this token's ownership, or null when nobody did.
     * Set alongside `sessionAccountId`, so a route that reads one always has
     * the other (SPEC-0012).
     */
    sessionVerifiedAt?: Date | null;
  }
}

/**
 * Bearer-token gate for data routes (SPEC-0001 v1b): no token or an unknown
 * token → 401 in the uniform envelope. On success the session's account id is
 * attached for the per-route ownership check.
 */
export function createRequireSession(
  sessions: SessionStore,
): preHandlerHookHandler {
  return async (request, reply) => {
    const header = request.headers.authorization;
    const token = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
    const session =
      token !== undefined && token !== ""
        ? await sessions.get(token)
        : undefined;
    if (session === undefined) {
      return reply.status(401).send({
        error: {
          code: "UNAUTHORIZED",
          message:
            "Missing or invalid bearer token — create a session via POST /api/sessions first",
        },
      });
    }
    request.sessionAccountId = session.steamAccountId;
    request.sessionVerifiedAt = session.verifiedAt;
  };
}

/**
 * Destructive routes need a session Steam vouched for, not one someone typed
 * an account id into (ADR-0009 rule 2, ADR-0010). Chain it AFTER
 * `requireSession`, which is what puts the value on the request.
 *
 * The check is an explicit positive — a date that exists and is recent —
 * rather than `!== false`, so a field that failed to load reads as "not
 * verified" instead of as "fine".
 */
export function createRequireVerifiedSession(
  maxAgeMs: number,
  now: () => number = () => Date.now(),
): preHandlerHookHandler {
  return async (request, reply) => {
    const verifiedAt = request.sessionVerifiedAt;
    const fresh =
      verifiedAt instanceof Date && now() - verifiedAt.getTime() <= maxAgeMs;
    if (!fresh) {
      return reply.status(403).send({
        error: {
          code: "VERIFICATION_REQUIRED",
          message:
            "Sign in through Steam to confirm this account is yours — this action cannot be undone",
        },
      });
    }
  };
}

/**
 * A session may only query its own account (403 otherwise). Returns false
 * after sending the envelope — the handler then just returns the reply.
 */
export function assertOwnAccount(
  request: FastifyRequest,
  reply: FastifyReply,
  steamAccountId: number,
): boolean {
  if (request.sessionAccountId === steamAccountId) return true;
  void reply.status(403).send({
    error: {
      code: "FORBIDDEN",
      message: "This session is linked to a different Steam account",
    },
  });
  return false;
}
