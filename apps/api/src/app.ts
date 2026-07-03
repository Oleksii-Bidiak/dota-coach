import Fastify, { type FastifyInstance } from "fastify";

/** Uniform error envelope — the only error shape clients ever see. */
interface ErrorEnvelope {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface BuildAppOptions {
  logger?: boolean;
}

export function buildApp(options: BuildAppOptions = {}): FastifyInstance {
  const app = Fastify({ logger: options.logger ?? false });

  app.get("/api/health", async () => ({ status: "ok" as const }));

  app.setNotFoundHandler((request, reply) => {
    const body: ErrorEnvelope = {
      error: {
        code: "NOT_FOUND",
        message: `Route ${request.method} ${request.url} not found`,
      },
    };
    void reply.status(404).send(body);
  });

  app.setErrorHandler((error, _request, reply) => {
    app.log.error(error);
    const body: ErrorEnvelope = {
      error: { code: "INTERNAL", message: "Internal server error" },
    };
    void reply.status(500).send(body);
  });

  return app;
}
