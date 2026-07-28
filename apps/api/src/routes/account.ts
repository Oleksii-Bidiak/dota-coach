import type { FastifyInstance, preHandlerHookHandler } from "fastify";

import type { createDb } from "../db";
import { deleteAccount } from "../services/accountDeletion";
import { exportAccount } from "../services/accountExport";

/**
 * Self-service erasure and export (SPEC-0010, SPEC-0012, SPEC-0013). ADR-0009
 * said both wait for a verified identity; SPEC-0012 delivered one, so here
 * they are — thin wrappers over the services the CLIs have been using.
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

  app.get(
    "/api/account/export",
    { preHandler: [requireSession, requireVerifiedSession] },
    async (request, reply) => {
      // Same gate as erasure, for a sharper reason: a mistaken disclosure is
      // worse than a mistaken deletion — invisible to its victim, unbounded
      // and permanent, where a deletion is visible and restorable from a
      // backup (SPEC-0013).
      const steamAccountId = request.sessionAccountId!;
      const document = await exportAccount(db, steamAccountId);
      return reply
        .header("cache-control", "no-store")
        .header(
          "content-disposition",
          `attachment; filename="dotacoach-${steamAccountId}.json"`,
        )
        .send(document);
    },
  );
}
