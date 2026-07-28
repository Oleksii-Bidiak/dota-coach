import { timingSafeEqual } from "node:crypto";

import type { preHandlerHookHandler } from "fastify";

/**
 * The operator gate (SPEC-0011, ADR-0009). A server-held secret, compared
 * server-side — deliberately NOT a session check.
 *
 * `POST /api/sessions` mints a bearer token for any steam32 anyone types, so a
 * gate of the form `sessionAccountId === FOUNDER_STEAM32` is defeated by one
 * curl. And the harm here is not data theft: it is a stranger starting a
 * 5000-game ingest and burning the day's STRATZ quota, which denies service to
 * every real user at no cost to themselves.
 */
export function createRequireOperator(
  operatorToken: string,
): preHandlerHookHandler {
  const expected = Buffer.from(operatorToken);
  return async (request, reply) => {
    const header = request.headers.authorization;
    const token = header?.startsWith("Bearer ") ? header.slice(7) : "";
    const given = Buffer.from(token);
    // Constant-time, and length-checked first because timingSafeEqual throws
    // on a length mismatch. A plain `===` leaks the correct prefix through
    // response timing, which is worth avoiding for a secret with no rotation
    // story yet.
    const ok =
      given.length === expected.length && timingSafeEqual(given, expected);
    if (!ok) {
      // One message for missing and for wrong: telling them apart is a free
      // oracle for whoever is guessing.
      return reply.status(401).send({
        error: {
          code: "UNAUTHORIZED",
          message: "Operator credentials required",
        },
      });
    }
  };
}
