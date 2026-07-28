import type { FastifyInstance, preHandlerHookHandler } from "fastify";
import { z } from "zod";

import type { SessionStore } from "../auth/sessionStore";
import { recordEvent, type EventStore } from "../events/eventStore";
import { parseOr400 } from "./validation";

const bodySchema = z.object({
  steamAccountId: z.number().int().positive(),
});

/**
 * Issues the bearer token the data routes require (SPEC-0001 v1b). Session
 * plumbing only — Steam identity verification is a future slice, so this
 * endpoint stays public.
 */
export function registerSessionRoutes(
  app: FastifyInstance,
  sessions: SessionStore,
  events: EventStore,
  requireSession: preHandlerHookHandler,
): void {
  app.post("/api/sessions", async (request, reply) => {
    const body = parseOr400(bodySchema, request.body, reply);
    if (body === undefined) return reply;

    const session = await sessions.create(body.steamAccountId);
    await recordEvent(
      events,
      {
        steamAccountId: body.steamAccountId,
        type: "session_created",
        payload: {},
      },
      (message) => request.log.warn(message),
    );
    return reply.status(201).send({ session });
  });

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
