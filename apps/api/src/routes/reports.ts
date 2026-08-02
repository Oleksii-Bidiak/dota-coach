import { PLAYER_STORY_MAX_CHARS } from "@dotacoach/core";
import type { FastifyInstance, preHandlerHookHandler } from "fastify";
import { z } from "zod";

import { assertOwnAccount } from "../auth/requireSession";
import { recordEvent, type EventStore } from "../events/eventStore";
import { DEFAULT_LOCALE, localeSchema } from "../locale";
import { generateReport, type ReportDeps } from "../services/reportService";
import { parseOr400 } from "./validation";

const bodySchema = z.object({
  steamAccountId: z.number().int().positive(),
  matchId: z.number().int().positive(),
  /**
   * Re-run the pipeline instead of serving the stored report. The stored one
   * is kept — both rows stay readable (SPEC-0006).
   */
  regenerate: z.boolean().optional(),
  /**
   * Language for a NEWLY generated report (SPEC-0007); the server default is
   * Ukrainian. A stored report is served as-is regardless — `regenerate`
   * switches its language.
   */
  locale: localeSchema.optional(),
  /**
   * The player's own account of the match (SPEC-0018) — optional free text,
   * capped; blank collapses to absent. Used only when a report is actually
   * generated (a stored report is served as-is).
   */
  playerStory: z
    .string()
    .trim()
    .max(PLAYER_STORY_MAX_CHARS)
    .optional()
    .transform((story) => (story === "" ? undefined : story)),
});

export function registerReportRoutes(
  app: FastifyInstance,
  deps: ReportDeps,
  requireSession: preHandlerHookHandler,
  events: EventStore,
): void {
  app.post(
    "/api/reports",
    { preHandler: requireSession },
    async (request, reply) => {
      const body = parseOr400(bodySchema, request.body, reply);
      if (body === undefined) return reply;
      if (!assertOwnAccount(request, reply, body.steamAccountId)) return reply;

      const { report, stored, storyAttached } = await generateReport(
        { ...deps, warn: (message) => request.log.warn(message) },
        body.steamAccountId,
        body.matchId,
        {
          regenerate: body.regenerate,
          locale: body.locale ?? DEFAULT_LOCALE,
          playerStory: body.playerStory,
        },
      );
      await recordEvent(
        events,
        {
          steamAccountId: body.steamAccountId,
          type: "report_generated",
          payload: {
            matchId: body.matchId,
            stored,
            locale: report.locale ?? "en",
            hasFocus: report.focus !== undefined,
            narrativeSource: report.narrativeSource,
            // SPEC-0018: whether the SERVED report carries a story (a stored
            // report keeps the one it was generated with).
            hasStory: report.playerStory !== undefined,
          },
        },
        (message) => request.log.warn(message),
      );
      // `stored` + `storyAttached` let the client tell an ordinary re-view
      // from the late-story drop (SPEC-0018 amendment 2026-08-03) instead of
      // the drop staying silent.
      return { report, stored, storyAttached };
    },
  );
}
