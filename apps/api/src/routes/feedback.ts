import type { FastifyInstance, preHandlerHookHandler } from "fastify";
import { z } from "zod";

import type { EventStore } from "../events/eventStore";
import { DEFAULT_LOCALE, localeSchema } from "../locale";
import { parseOr400 } from "./validation";

const bodySchema = z.object({
  text: z.string().trim().min(1).max(2000),
  /** Which language the tester wrote in — context for reading, not routing. */
  locale: localeSchema.optional(),
});

/**
 * Closed-beta feedback (SPEC-0008): stored as a `feedback_submitted` event so
 * it sits next to the tester's actions in one table. Needs only a session —
 * deliberately registered even when vendor deps are absent.
 */
export function registerFeedbackRoutes(
  app: FastifyInstance,
  requireSession: preHandlerHookHandler,
  events: EventStore,
): void {
  app.post(
    "/api/feedback",
    { preHandler: requireSession },
    async (request, reply) => {
      const body = parseOr400(bodySchema, request.body, reply);
      if (body === undefined) return reply;

      // requireSession ran, so the account id is present; feedback always
      // belongs to the session's own account — no body id, no ownership check.
      const steamAccountId = request.sessionAccountId as number;
      // Unlike instrumentation events, storing the text IS the request — a
      // failure must surface (500) so the client keeps what the tester typed.
      await events.record({
        steamAccountId,
        type: "feedback_submitted",
        payload: { text: body.text, locale: body.locale ?? DEFAULT_LOCALE },
      });
      return reply.status(201).send({ ok: true });
    },
  );
}
