import type { FastifyInstance, preHandlerHookHandler } from "fastify";
import { z } from "zod";

import { accountCohort } from "../corpus/ingest";
import type { PlaybackStore } from "../corpus/playbackStore";
import { capacityReport } from "../entitlements/capacity";
import {
  CAPTURE_PLANS,
  isEntitled,
  type EntitlementStore,
} from "../entitlements/entitlementStore";
import { coverageOf, coverageWindowStart } from "../services/captureCoverage";
import { parseOr400 } from "./validation";

/**
 * Editing WHO we have promised capture to (SPEC-0036 §a, §e).
 *
 * Its own module, and its own deps type, for one structural reason: these
 * handlers must be incapable of spending a vendor call. `EntitlementDeps`
 * carries no `CorpusContextFactory`, so "rights edits make zero vendor calls"
 * is a property of the wiring rather than a rule someone has to remember —
 * only `POST /api/admin/capture`, over in `admin.ts`, gets a context.
 */
export interface EntitlementDeps {
  entitlements: EntitlementStore;
  /** Read-only: the coverage column of the listing. */
  playback: PlaybackStore;
  /** `CAPTURE_DAILY_CALL_CAP` — the input the capacity formula is sized on. */
  captureCallCap: number;
  now?: () => number;
}

const grantSchema = z.object({
  plan: z.enum(CAPTURE_PLANS),
  // Coerced rather than kept as a string: an `activeUntil` the server cannot
  // turn into an instant is not a subscription, it is a typo.
  activeUntil: z.coerce.date(),
});

const paramsSchema = z.object({
  steamAccountId: z.coerce.number().int().positive(),
});

export function registerEntitlementRoutes(
  app: FastifyInstance,
  deps: EntitlementDeps,
  requireOperator: preHandlerHookHandler,
): void {
  const now = deps.now ?? (() => Date.now());

  app.get(
    "/api/admin/entitlements",
    { preHandler: requireOperator },
    async () => {
      const nowMs = now();
      const rows = await deps.entitlements.list();
      const since = coverageWindowStart(nowMs);
      const entitlements = [];
      for (const row of rows) {
        const counts = await deps.playback.coverage(
          accountCohort(row.steamAccountId),
          since,
        );
        entitlements.push({
          steamAccountId: row.steamAccountId,
          plan: row.plan,
          activeUntil: row.activeUntil,
          entitled: isEntitled(row, nowMs),
          coverage: coverageOf(counts),
          lastCaptureAt: row.lastDrainedAt,
        });
      }
      return {
        entitlements,
        // Expired rows are listed but do not count: the capacity formula prices
        // ongoing capture load, and an expired row generates none.
        capacity: capacityReport(
          rows.filter((row) => isEntitled(row, nowMs)).length,
          deps.captureCallCap,
        ),
      };
    },
  );

  app.put<{ Params: { steamAccountId: string } }>(
    "/api/admin/entitlements/:steamAccountId",
    { preHandler: requireOperator },
    async (request, reply) => {
      const params = parseOr400(paramsSchema, request.params, reply);
      if (params === undefined) return reply;
      const body = parseOr400(grantSchema, request.body, reply);
      if (body === undefined) return reply;

      const nowMs = now();
      const rows = await deps.entitlements.list();
      const existing = rows.find(
        (row) => row.steamAccountId === params.steamAccountId,
      );
      const capacity = capacityReport(
        rows.filter((row) => isEntitled(row, nowMs)).length,
        deps.captureCallCap,
      );
      // A RENEWAL never trips capacity — the account is already counted, and
      // refusing to renew someone we are already serving would be saying no at
      // the wrong end. Only a NEW promise can oversell.
      if (existing === undefined && capacity.granted >= capacity.max) {
        return reply.status(422).send({
          error: {
            code: "CAPACITY_EXCEEDED",
            message: `Capture capacity is full: ${capacity.granted} of ${capacity.max} accounts are entitled at the current daily call cap. Raise CAPTURE_DAILY_CALL_CAP (which moves the formula) rather than overselling — an uncaptured match is permanently lost data for that customer.`,
            details: { granted: capacity.granted, max: capacity.max },
          },
        });
      }

      const entitlement = await deps.entitlements.upsert({
        steamAccountId: params.steamAccountId,
        plan: body.plan,
        activeUntil: body.activeUntil,
      });
      request.log.warn(
        `operator set capture entitlement ${body.plan} for account ${params.steamAccountId} until ${body.activeUntil.toISOString()}`,
      );
      return reply.send({ entitlement });
    },
  );

  app.delete<{ Params: { steamAccountId: string } }>(
    "/api/admin/entitlements/:steamAccountId",
    { preHandler: requireOperator },
    async (request, reply) => {
      const params = parseOr400(paramsSchema, request.params, reply);
      if (params === undefined) return reply;
      const removed = await deps.entitlements.remove(params.steamAccountId);
      if (!removed) {
        return reply.status(404).send({
          error: { code: "NOT_FOUND", message: "No such entitlement" },
        });
      }
      request.log.warn(
        `operator revoked capture entitlement for account ${params.steamAccountId}`,
      );
      return reply.send({ revoked: params.steamAccountId });
    },
  );
}
