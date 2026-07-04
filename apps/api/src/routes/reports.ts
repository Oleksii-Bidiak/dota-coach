import type { FastifyInstance } from "fastify";
import { z } from "zod";

import { generateReport, type ReportDeps } from "../services/reportService";
import { parseOr400 } from "./validation";

const bodySchema = z.object({
  steamAccountId: z.number().int().positive(),
  matchId: z.number().int().positive(),
});

export function registerReportRoutes(
  app: FastifyInstance,
  deps: ReportDeps,
): void {
  app.post("/api/reports", async (request, reply) => {
    const body = parseOr400(bodySchema, request.body, reply);
    if (body === undefined) return reply;

    const report = await generateReport(
      { ...deps, warn: (message) => request.log.warn(message) },
      body.steamAccountId,
      body.matchId,
    );
    return { report };
  });
}
