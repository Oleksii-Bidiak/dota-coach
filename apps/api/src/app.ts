import { AnalysisError, PeriodAnalysisError } from "@dotacoach/core";
import { DotaClientError } from "@dotacoach/dota-client";
import Fastify, { type FastifyInstance } from "fastify";

import { createRequireSession } from "./auth/requireSession";
import {
  createMemorySessionStore,
  type SessionStore,
} from "./auth/sessionStore";
import { BudgetExhaustedError } from "./budget/callBudget";
import { registerPeriodReportRoutes } from "./routes/periodReports";
import { registerPlayerRoutes } from "./routes/players";
import { registerReportRoutes } from "./routes/reports";
import { registerSessionRoutes } from "./routes/sessions";
import { ReportRequestError, type ReportDeps } from "./services/reportService";

/** Uniform error envelope — the only error shape clients ever see. */
interface ErrorEnvelope {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

const envelope = (code: string, message: string): ErrorEnvelope => ({
  error: { code, message },
});

/** Vendor error codes → HTTP status. Vendor responses never pass through verbatim. */
const DOTA_CLIENT_STATUS: Record<DotaClientError["code"], number> = {
  NOT_FOUND: 404,
  RATE_LIMITED: 429,
  VENDOR_ERROR: 502,
};

export type AppDeps = Pick<ReportDeps, "dotaClient" | "cache" | "llm">;

export interface BuildAppOptions {
  logger?: boolean;
  /** Omit to boot without vendor access — data routes then answer 503. */
  deps?: AppDeps;
  /** Omit for the in-memory store (dev/tests); Postgres in server.ts. */
  sessions?: SessionStore;
}

export function buildApp(options: BuildAppOptions = {}): FastifyInstance {
  const app = Fastify({ logger: options.logger ?? false });

  app.get("/api/health", async () => ({ status: "ok" as const }));

  const sessions = options.sessions ?? createMemorySessionStore();
  registerSessionRoutes(app, sessions);
  const requireSession = createRequireSession(sessions);

  if (options.deps !== undefined) {
    registerPlayerRoutes(app, options.deps, requireSession);
    registerReportRoutes(app, options.deps, requireSession);
    registerPeriodReportRoutes(app, options.deps, requireSession);
  } else {
    const notConfigured = envelope(
      "NOT_CONFIGURED",
      "Match data is disabled — set STRATZ_API_TOKEN and restart the API",
    );
    app.get("/api/players/:steamAccountId/matches", async (_request, reply) =>
      reply.status(503).send(notConfigured),
    );
    app.post("/api/reports", async (_request, reply) =>
      reply.status(503).send(notConfigured),
    );
    app.post("/api/period-reports", async (_request, reply) =>
      reply.status(503).send(notConfigured),
    );
  }

  app.setNotFoundHandler((request, reply) => {
    void reply
      .status(404)
      .send(
        envelope(
          "NOT_FOUND",
          `Route ${request.method} ${request.url} not found`,
        ),
      );
  });

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof DotaClientError) {
      if (error.detail !== undefined) {
        // Vendor diagnostics go to the log; the envelope stays generic.
        request.log.warn(`vendor detail: ${error.detail}`);
      }
      void reply
        .status(DOTA_CLIENT_STATUS[error.code])
        .send(envelope(error.code, error.message));
      return;
    }
    if (error instanceof ReportRequestError) {
      void reply.status(422).send(envelope(error.code, error.message));
      return;
    }
    if (
      error instanceof AnalysisError ||
      error instanceof PeriodAnalysisError
    ) {
      // These codes describe an unprocessable request, not a server fault —
      // 422 with the actionable message.
      void reply.status(422).send(envelope(error.code, error.message));
      return;
    }
    if (error instanceof BudgetExhaustedError) {
      // Self-imposed quota cap (SPEC-0002): same client experience as a
      // vendor rate limit, but the message names the real cause.
      void reply.status(429).send(envelope("QUOTA_BUDGET", error.message));
      return;
    }
    app.log.error(error);
    void reply.status(500).send(envelope("INTERNAL", "Internal server error"));
  });

  return app;
}
