import type { FastifyInstance, preHandlerHookHandler } from "fastify";
import { z } from "zod";

import type { VendorCallBudget } from "../budget/callBudget";
import type { CorpusStore } from "../corpus/corpusStore";
import {
  RunInProgressError,
  type IngestRunStore,
} from "../corpus/ingestRunStore";
import type { SessionStore } from "../auth/sessionStore";
import type { PlaybackStore } from "../corpus/playbackStore";
import { BUDGET_SAFETY_FLOOR } from "../corpus/run";
import type { EntitlementStore } from "../entitlements/entitlementStore";
import type { EventStore } from "../events/eventStore";
import { computeFunnel } from "../events/funnel";
import {
  startCaptureDrain,
  type CaptureRequest,
} from "../services/captureDrainService";
import {
  startIngestRun,
  type CorpusContextFactory,
  type IngestRequest,
} from "../services/ingestRunService";
import { registerEntitlementRoutes } from "./entitlements";
import { parseOr400 } from "./validation";

/**
 * Operator console endpoints (SPEC-0011). Registered only when
 * `OPERATOR_TOKEN` is set — a deployment that forgot the secret gets no admin
 * surface rather than an open one.
 */

const startSchema = z.discriminatedUnion("cohort", [
  z.object({
    cohort: z.literal("account"),
    steamAccountId: z.number().int().positive(),
    maxCalls: z.number().int().positive().optional(),
  }),
  z.object({
    cohort: z.literal("public"),
    count: z.number().int().positive(),
    maxCalls: z.number().int().positive().optional(),
  }),
  z.object({
    cohort: z.literal("high-mmr"),
    count: z.number().int().positive(),
    maxCalls: z.number().int().positive().optional(),
  }),
]);

const operatorSessionSchema = z.object({
  steamAccountId: z.number().int().positive(),
});

/**
 * The capture drain's three shapes (SPEC-0036 §e). Not a discriminated union:
 * each arm is identified by which key is present, which is what the console's
 * three buttons naturally send.
 */
const captureSchema = z.union([
  z.object({ steamAccountId: z.number().int().positive() }),
  z.object({ cohort: z.literal("high-mmr") }),
  z.object({ all: z.literal(true) }),
]);

/** Recent runs shown on the page — enough to see the last few days. */
const RECENT_RUNS = 20;
/** Vendor-usage window on the stats endpoint, in days. */
const USAGE_DAYS = 7;

export interface AdminDeps {
  runs: IngestRunStore;
  sessions: SessionStore;
  corpus: CorpusStore;
  budget: VendorCallBudget;
  events: EventStore;
  /** Injected so a route test cannot start a run against the real vendors. */
  createContext: CorpusContextFactory;
  /** Who capture is promised to (SPEC-0036). */
  entitlements: EntitlementStore;
  /** Read-only, for the coverage column of the entitlements listing. */
  playback: PlaybackStore;
  /** `CAPTURE_DAILY_CALL_CAP` — capacity input and the drain's tick ceiling. */
  captureCallCap: number;
}

export function registerAdminRoutes(
  app: FastifyInstance,
  deps: AdminDeps,
  requireOperator: preHandlerHookHandler,
): void {
  // Rights editing lives behind its own deps type, which has no context
  // factory — see `routes/entitlements.ts`. Passing `deps` wholesale here
  // would quietly hand those handlers the ability to spend vendor calls.
  registerEntitlementRoutes(
    app,
    {
      entitlements: deps.entitlements,
      playback: deps.playback,
      captureCallCap: deps.captureCallCap,
    },
    requireOperator,
  );

  app.post(
    "/api/admin/ingest",
    { preHandler: requireOperator },
    async (request, reply) => {
      const body = parseOr400(startSchema, request.body, reply);
      if (body === undefined) return reply;
      try {
        const { run } = await startIngestRun(
          {
            runs: deps.runs,
            createContext: deps.createContext,
            log: (message) => {
              request.log.info(message);
            },
          },
          body as IngestRequest,
        );
        // 202: the run is accepted and now has an id to watch. Waiting for it
        // inside the request would mean holding a connection open for up to an
        // hour.
        return reply.status(202).send({ runId: run.id, run });
      } catch (error) {
        if (error instanceof RunInProgressError) {
          return reply.status(409).send({
            error: {
              code: "RUN_IN_PROGRESS",
              message: error.message,
              details: { activeRunId: error.activeRunId },
            },
          });
        }
        throw error;
      }
    },
  );

  app.get("/api/admin/ingest", { preHandler: requireOperator }, async () => ({
    runs: await deps.runs.recent(RECENT_RUNS),
  }));

  app.get<{ Params: { runId: string } }>(
    "/api/admin/ingest/:runId",
    { preHandler: requireOperator },
    async (request, reply) => {
      const run = await deps.runs.get(request.params.runId);
      if (run === undefined) {
        return reply.status(404).send({
          error: { code: "NOT_FOUND", message: "No such ingest run" },
        });
      }
      return reply.send({ run });
    },
  );

  app.post(
    "/api/admin/capture",
    { preHandler: requireOperator },
    async (request, reply) => {
      const body = parseOr400(captureSchema, request.body, reply);
      if (body === undefined) return reply;
      // Checked HERE, before the run row exists, because the drain runs
      // detached: `createCorpusContext` would refuse the same thing, but by
      // then the request has answered 202 and the refusal is only visible as
      // a failed run half an hour later.
      const stratzCap = deps.budget.caps["stratz"] ?? 0;
      const spentToday = await deps.budget.used("stratz");
      if (stratzCap - spentToday <= BUDGET_SAFETY_FLOOR) {
        return reply.status(429).send({
          error: {
            code: "QUOTA_BUDGET",
            message: `Only ${stratzCap - spentToday} STRATZ calls are left today and ${BUDGET_SAFETY_FLOOR} stay reserved for interactive use — no capture was started. Resume after midnight UTC.`,
            details: { spentToday, cap: stratzCap, floor: BUDGET_SAFETY_FLOOR },
          },
        });
      }
      try {
        const { run } = await startCaptureDrain(
          {
            runs: deps.runs,
            entitlements: deps.entitlements,
            playback: deps.playback,
            createContext: deps.createContext,
            maxCalls: deps.captureCallCap,
            log: (message) => {
              request.log.info(message);
            },
          },
          body as CaptureRequest,
        );
        // 202, exactly like the ingest button: a full drain is up to two hours
        // of paced sequential calls, and the run id is what an operator
        // watches instead of a held-open connection.
        return reply.status(202).send({ runId: run.id, run });
      } catch (error) {
        if (error instanceof RunInProgressError) {
          // Shared with the ingest lock on purpose — both spend the same quota.
          return reply.status(409).send({
            error: {
              code: "RUN_IN_PROGRESS",
              message: error.message,
              details: { activeRunId: error.activeRunId },
            },
          });
        }
        throw error;
      }
    },
  );

  app.post(
    "/api/admin/sessions",
    { preHandler: requireOperator },
    async (request, reply) => {
      const body = parseOr400(operatorSessionSchema, request.body, reply);
      if (body === undefined) return reply;
      // Deliberately UNVERIFIED: this is the operator looking at someone
      // else's account, and no amount of operator privilege makes that a
      // claim Steam vouched for. So it reads, and it cannot erase — erasure
      // still goes through the CLI with its two-id confirmation.
      const session = await deps.sessions.create(body.steamAccountId);
      request.log.warn(
        `operator opened a session for account ${body.steamAccountId}`,
      );
      return reply.status(201).send({ session });
    },
  );

  app.get(
    "/api/admin/stats",
    { preHandler: requireOperator },
    // Reads only — zero vendor calls, which is what makes it safe to poll.
    async () => ({
      corpus: await deps.corpus.stats(),
      usage: await deps.budget.usage(USAGE_DAYS),
      // Additive (SPEC-0036 §e): the console's burn-down bars need a
      // denominator, and per-vendor caps are the only honest one.
      caps: deps.budget.caps,
      beta: computeFunnel(await deps.events.all()),
    }),
  );
}
