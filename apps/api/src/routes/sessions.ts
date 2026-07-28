import type { FastifyInstance, preHandlerHookHandler } from "fastify";

import type { SessionStore } from "../auth/sessionStore";

/**
 * What is left of the session routes after SPEC-0014.
 *
 * `POST /api/sessions` used to mint a bearer token for any steam32 anyone
 * typed. That was the deliberate closed-beta trade recorded in ADR-0009, and
 * ADR-0009 named its own exit: once Steam sign-in exists, the public mint is
 * the thing to remove rather than to guard with a second half-measure. It is
 * removed. Sessions are created by the Steam callback, or by an operator
 * through `POST /api/admin/sessions`.
 */
export function registerSessionRoutes(
  app: FastifyInstance,
  sessions: SessionStore,
  requireSession: preHandlerHookHandler,
): void {
  app.delete(
    "/api/sessions/current",
    { preHandler: requireSession },
    async (request, reply) => {
      // Signing out has to revoke the token, not just forget it: an
      // exfiltrated one would otherwise stay valid until the account is
      // erased (SPEC-0012).
      const header = request.headers.authorization ?? "";
      await sessions.revoke(header.slice("Bearer ".length));
      return reply.status(204).send();
    },
  );
}
