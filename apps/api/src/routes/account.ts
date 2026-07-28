import type { FastifyInstance, preHandlerHookHandler } from "fastify";

import type { createDb } from "../db";
import { deleteAccount } from "../services/accountDeletion";

/**
 * Self-service erasure (SPEC-0010 + SPEC-0012). ADR-0009 said this endpoint
 * waits for a verified identity; SPEC-0012 delivered one, so here it is —
 * a thin wrapper over the service the CLI has been using since day one.
 *
 * Two gates, in order: `requireSession` proves there is a session and which
 * account it claims, `requireVerifiedSession` proves Steam vouched for that
 * claim recently. Deleting is irreversible, and a claim is not proof.
 */
export function registerAccountRoutes(
  app: FastifyInstance,
  db: ReturnType<typeof createDb>,
  requireSession: preHandlerHookHandler,
  requireVerifiedSession: preHandlerHookHandler,
): void {
  app.delete(
    "/api/account",
    { preHandler: [requireSession, requireVerifiedSession] },
    async (request, reply) => {
      // The account comes from the SESSION, never from the request body:
      // a body parameter would be an open invitation to delete someone else.
      const steamAccountId = request.sessionAccountId!;
      const report = await deleteAccount(db, steamAccountId, {
        dryRun: false,
      });
      request.log.warn(
        `account ${steamAccountId} erased on request: ${JSON.stringify(report.deleted)}`,
      );
      return reply.send({ deleted: report.deleted });
    },
  );
}
