import type { FastifyInstance } from "fastify";
import { z } from "zod";

import type { SessionStore } from "../auth/sessionStore";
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
): void {
  app.post("/api/sessions", async (request, reply) => {
    const body = parseOr400(bodySchema, request.body, reply);
    if (body === undefined) return reply;

    const session = await sessions.create(body.steamAccountId);
    return reply.status(201).send({ session });
  });
}
