import { AnalysisError } from "@dotacoach/core";
import { DotaClientError } from "@dotacoach/dota-client";
import Fastify, { type FastifyInstance } from "fastify";

import { registerPlayerRoutes } from "./routes/players";
import { registerReportRoutes } from "./routes/reports";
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

export type AppDeps = Pick<ReportDeps, "dotaClient" | "cache">;

export interface BuildAppOptions {
  logger?: boolean;
  /** Omit to boot without vendor access — data routes then answer 503. */
  deps?: AppDeps;
}

export function buildApp(options: BuildAppOptions = {}): FastifyInstance {
  const app = Fastify({ logger: options.logger ?? false });

  app.get("/api/health", async () => ({ status: "ok" as const }));

  if (options.deps !== undefined) {
    registerPlayerRoutes(app, options.deps);
    registerReportRoutes(app, options.deps);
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

  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof DotaClientError) {
      void reply
        .status(DOTA_CLIENT_STATUS[error.code])
        .send(envelope(error.code, error.message));
      return;
    }
    if (error instanceof ReportRequestError) {
      void reply.status(422).send(envelope(error.code, error.message));
      return;
    }
    if (error instanceof AnalysisError) {
      // Both AnalysisError codes describe an unprocessable request, not a
      // server fault — 422 with the actionable message.
      void reply.status(422).send(envelope(error.code, error.message));
      return;
    }
    app.log.error(error);
    void reply.status(500).send(envelope("INTERNAL", "Internal server error"));
  });

  return app;
}
