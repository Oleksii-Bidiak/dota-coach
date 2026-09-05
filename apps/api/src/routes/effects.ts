import type { FastifyInstance, preHandlerHookHandler } from "fastify";
import { z } from "zod";

import { assertOwnAccount } from "../auth/requireSession";
import type { ReportDeps } from "../services/deps";
import { buildMatchEffects } from "../services/effectsService";
import { parseOr400 } from "./validation";

const paramsSchema = z.object({
  steamAccountId: z.coerce.number().int().positive(),
  matchId: z.coerce.number().int().positive(),
});

/**
 * D-07's page-wide window (07.1-04, ROADMAP criterion 8) — optional, and
 * bounded. Absent (neither `from` nor `to`) means «the whole match», the
 * byte-identical shipped behaviour.
 *
 * The bounds below are a coarse SANITY check, not a game constant
 * (`.claude/rules/analysis-quality.md` category 3 — a calibrated threshold,
 * not a fact about Dota): no real match runs 4 hours and no pre-horn
 * strategy period runs 10 minutes, so a value outside `[-600, 14_400]`
 * is a malformed request (a typo, an overflowed timestamp) refused at the
 * boundary rather than carried into the clip. `clipSpanToWindow` itself
 * would answer any such value safely (never throws), but a value this
 * obviously wrong is a better 400 than a silent, confusing empty table.
 */
const MIN_WINDOW_SECONDS = -600;
const MAX_WINDOW_SECONDS = 14_400;

const windowSchema = z
  .object({
    from: z.coerce
      .number()
      .min(MIN_WINDOW_SECONDS)
      .max(MAX_WINDOW_SECONDS)
      .optional(),
    to: z.coerce
      .number()
      .min(MIN_WINDOW_SECONDS)
      .max(MAX_WINDOW_SECONDS)
      .optional(),
  })
  .refine(
    (value) =>
      value.from === undefined ||
      value.to === undefined ||
      value.from <= value.to,
    {
      // `clipSpanToWindow` answers an inverted window safely (no overlap for
      // any span), but a silent empty table is a worse answer to the reader
      // than a 400 that names the mistake.
      message: "from must not be after to",
      path: ["from"],
    },
  );

/**
 * The match effects view (Phase 7, 07-06) — declared-vs-actual control
 * durations, hero→hero, for both teams. Session-scoped like every data
 * route and as cheap as `mitigation`: zero vendor calls by contract, reading
 * the match cache and `match_replay_derived`, answering `coverage` when
 * either is absent.
 *
 * The account in the path is checked but is NOT a filter on the response:
 * the view is all ten players, which is what the Dota client shows anybody
 * who loads the replay of a finished match — `damage.ts`'s own contract,
 * copied verbatim. `params.steamAccountId` also reaches `buildMatchEffects`
 * as the viewer id (07.1-06.2 Task 2) — it marks `roster`'s `isViewer` entry
 * for the client's hero selector's default, and still never narrows the
 * response.
 */
export function registerEffectsRoutes(
  app: FastifyInstance,
  deps: ReportDeps,
  requireSession: preHandlerHookHandler,
): void {
  app.get(
    "/api/players/:steamAccountId/matches/:matchId/effects",
    { preHandler: requireSession },
    async (request, reply) => {
      const params = parseOr400(paramsSchema, request.params, reply);
      if (params === undefined) return reply;
      // Parsed BEFORE the account assertion, on `players.ts`'s own order —
      // a malformed request is refused before any work happens, session or
      // not.
      const query = parseOr400(windowSchema, request.query, reply);
      if (query === undefined) return reply;
      if (!assertOwnAccount(request, reply, params.steamAccountId))
        return reply;

      return buildMatchEffects(
        { cache: deps.cache, replays: deps.replays },
        params.matchId,
        params.steamAccountId,
        query.from === undefined && query.to === undefined
          ? undefined
          : { fromSeconds: query.from, toSeconds: query.to },
      );
    },
  );
}
