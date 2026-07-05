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
