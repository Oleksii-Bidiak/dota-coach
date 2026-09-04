import { AnalysisError, PeriodAnalysisError } from "@dotacoach/core";
import { DotaClientError } from "@dotacoach/dota-client";
import Fastify, {
  type FastifyInstance,
  type FastifyServerOptions,
} from "fastify";

import type { HandoffStore } from "./auth/handoffStore";
import { createMemoryHandoffStore } from "./auth/handoffStore";
import { createRequireOperator } from "./auth/requireOperator";
import {
  createRequireSession,
  createRequireVerifiedSession,
} from "./auth/requireSession";
import {
  createMemorySessionStore,
  type SessionStore,
} from "./auth/sessionStore";
import { BudgetExhaustedError } from "./budget/callBudget";
import { createNoopEventStore, type EventStore } from "./events/eventStore";
import { createMemoryFocusStore, type FocusStore } from "./focuses/focusStore";
import {
  createMemoryReportStore,
  type ReportStore,
} from "./reports/reportStore";
import type { createDb } from "./db";
import { registerAccountRoutes } from "./routes/account";
import { registerAdminRoutes, type AdminDeps } from "./routes/admin";
import { registerSteamAuthRoutes } from "./routes/authSteam";
import { registerFeedbackRoutes } from "./routes/feedback";
import {
  createMemoryPlaybackStore,
  type PlaybackStore,
} from "./corpus/playbackStore";
import type { DerivedReplayReader } from "./corpus/derivedReplayReader";
import {
  createMemoryEntitlementStore,
  type EntitlementStore,
} from "./entitlements/entitlementStore";
import { registerDamageRoutes } from "./routes/damage";
import { registerEffectsRoutes } from "./routes/effects";
import { registerHealingRoutes } from "./routes/healing";
import { registerMatchRecordRoutes } from "./routes/matchRecord";
import { registerRoomRoutes } from "./routes/rooms";
import { registerTeamLayerRoutes } from "./routes/teamLayer";
import { createMemoryRoomStore, type RoomStore } from "./rooms/roomStore";
import { registerPeriodReportRoutes } from "./routes/periodReports";
import { registerPlayerRoutes } from "./routes/players";
import { registerFocusRoutes } from "./routes/focuses";
import { registerMetricsRoutes } from "./routes/metrics";
import { registerProgressRoutes } from "./routes/progress";
import { registerReconstructionRoutes } from "./routes/reconstruction";
import { registerReportRoutes } from "./routes/reports";
import { registerSessionRoutes } from "./routes/sessions";
import type { ReportDeps } from "./services/deps";
import { ReportRequestError } from "./services/reportService";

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
  /** Fastify logger options — server.ts passes a serializer that keeps query
   * strings (and the signed Steam assertion in them) out of the log. */
  logger?: FastifyServerOptions["logger"];
  /** Omit to boot without vendor access — data routes then answer 503. */
  deps?: AppDeps;
  /** Omit for the in-memory store (dev/tests); Postgres in server.ts. */
  sessions?: SessionStore;
  /** Persisted reports (SPEC-0006). Omit for the in-memory store (dev/tests). */
  reports?: ReportStore;
  /** Match rooms (SPEC-0073). Omit for the in-memory store (dev/tests). */
  rooms?: RoomStore;
  /** Chosen focuses (SPEC-0017). Omit for the in-memory store (dev/tests). */
  focuses?: FocusStore;
  /**
   * Captured playback (SPEC-0026). Omit and the reconstruction route
   * honestly answers `coverage: "no-positions"` for everything — absence of
   * data, never an error.
   */
  playback?: PlaybackStore;
  /**
   * Our own parse of the replay (SPEC-0039). Narrowed to the single GETTER on
   * purpose: a request path may read a banked parse and must never be able to
   * start one, write a derived row, or touch the attempt table — acquisition
   * is an operator CLI and stays one. Omit and reports simply carry no duel
   * finding, exactly as they do for a match nobody parsed.
   */
  replays?: DerivedReplayReader;
  /** Closed-beta event log (SPEC-0008). Omit to skip event writes (no DB). */
  events?: EventStore;
  /**
   * Who playback capture is promised to (SPEC-0036). Omit and the coverage
   * route answers "not entitled" for everyone, which is the truth without a
   * database.
   */
  entitlements?: EntitlementStore;
  /**
   * Operator console (SPEC-0011). BOTH must be present to register the admin
   * routes: without the secret there is nothing to check, and a deployment
   * that forgot it gets no admin surface rather than an open one.
   *
   * `entitlements` and `playback` are filled in from the options above — they
   * are shared with the user-facing coverage route, and two copies would be
   * two answers to the same question.
   */
  admin?: Omit<AdminDeps, "events" | "sessions" | "entitlements" | "playback">;
  operatorToken?: string;
  /**
   * Steam sign-in (SPEC-0012). Without a realm the routes are not registered
   * — same rule as the operator console: no half-configured auth surface.
   */
  steamRealm?: string;
  handoff?: HandoffStore;
  /** Stubbed in tests so a sign-in never reaches steamcommunity.com. */
  steamFetch?: typeof fetch;
  /** Erasure needs real SQL, so the endpoint appears only with a database. */
  db?: ReturnType<typeof createDb>;
}

/**
 * How stale a Steam verification may be before a destructive action asks for
 * it again. Long enough to click through a confirmation, short enough that a
 * borrowed laptop is not an erasure.
 */
const VERIFICATION_MAX_AGE_MS = 15 * 60 * 1000;

export function buildApp(options: BuildAppOptions = {}): FastifyInstance {
  const app = Fastify({ logger: options.logger ?? false });

  app.get("/api/health", async () => ({ status: "ok" as const }));

  const sessions = options.sessions ?? createMemorySessionStore();
  const events = options.events ?? createNoopEventStore();
  const requireSession = createRequireSession(sessions);
  registerSessionRoutes(app, sessions, requireSession);
  if (options.steamRealm !== undefined && options.steamRealm !== "") {
    registerSteamAuthRoutes(app, {
      sessions,
      events,
      handoff: options.handoff ?? createMemoryHandoffStore(),
      realm: options.steamRealm,
      fetchImpl: options.steamFetch,
    });
  }
  // Both surfaces read the same two stores, so they are resolved once. The
  // empty fallbacks answer honestly rather than 404: no rows means nobody is
  // entitled and nothing is captured, which is exactly true without a database.
  const entitlements = options.entitlements ?? createMemoryEntitlementStore();
  const coveragePlayback = options.playback ?? createMemoryPlaybackStore([]);
  if (options.db !== undefined) {
    registerAccountRoutes(
      app,
      options.db,
      requireSession,
      createRequireVerifiedSession(VERIFICATION_MAX_AGE_MS),
      { playback: coveragePlayback, entitlements },
    );
  }
  if (
    options.admin !== undefined &&
    options.operatorToken !== undefined &&
    options.operatorToken !== ""
  ) {
    registerAdminRoutes(
      app,
      {
        ...options.admin,
        events,
        sessions,
        entitlements,
        playback: coveragePlayback,
      },
      createRequireOperator(options.operatorToken),
    );
  }
  // Feedback needs only a session and the event log — it works even when
  // vendor deps are absent (SPEC-0008).
  registerFeedbackRoutes(app, requireSession, events);

  if (options.deps !== undefined) {
    // ONE store instance for every consumer: the catalog writes selections,
    // the metrics table joins against them (SPEC-0071 §B), and progress judges
    // the chosen goal (SPEC-0017 §F).
    const focuses = options.focuses ?? createMemoryFocusStore();
    const deps: ReportDeps = {
      ...options.deps,
      reports: options.reports ?? createMemoryReportStore(),
      // The same store the reconstruction route reads: reports gain tier-3
      // findings exactly where playback was captured (SPEC-0028).
      playback: options.playback,
      // …and the duel finding exactly where the replay was parsed
      // (SPEC-0039). Without this line the seam is unreachable from a real
      // request and the detector only ever runs in the offline harness.
      replays: options.replays,
      // Found 2026-08-16 (SPEC-0071 wave): this line was MISSING, so
      // `generateProgressReport`'s chosen-focus branch — SPEC-0017 §F, a
      // ticked criterion — was unreachable from a real request: progress kept
      // judging the report-derived focus after the player chose their own.
      // Pinned by a progress-route test now.
      focuses,
    };
    registerPlayerRoutes(app, deps, requireSession);
    registerReportRoutes(app, deps, requireSession, events);
    registerPeriodReportRoutes(app, deps, requireSession, events);
    registerProgressRoutes(app, deps, requireSession, events);
    registerFocusRoutes(app, deps, focuses, requireSession);
    registerMetricsRoutes(app, deps, focuses, requireSession);
    registerReconstructionRoutes(app, deps, requireSession, events);
    // SPEC-0046. Takes `deps` rather than a store of its own, so it reads
    // `deps.replays` — the seam SPEC-0039 proved is the one that goes missing
    // on a live request while every unit test stays green.
    registerDamageRoutes(app, deps, requireSession);
    // Phase 7, 07-06. Same scope shape as damage — 0 vendor calls, own
    // coverage member, session-gated WHO-may-ask over all ten players.
    registerHealingRoutes(app, deps, requireSession);
    // The `/mitigation` route registered here is RETIRED (07.1-05, D-10, the
    // founder's ruling of 2026-09-04): the view it served called a stun
    // landing ON a hero a protection window. `summariseMitigation` survives
    // in `packages/core` as the effects matrix's raw material — only the
    // endpoint, its service and its scoreboard column are gone.
    // Phase 7, 07-06. Declared-vs-actual control durations, hero→hero, both
    // teams — the unverified flag rides through to the wire unchanged.
    registerEffectsRoutes(app, deps, requireSession);
    // SPEC-0075: the match page's team layer — the room composer's second
    // home, session-scoped the way damage is (WHO may ask, not WHAT).
    registerTeamLayerRoutes(app, deps, requireSession);
    // Phase 7 (D-07): «Табло», the Dota-client parity floor. Same scope
    // shape as damage/team-layer — 0 vendor calls, floor rows survive a
    // missing replay (D-05).
    registerMatchRecordRoutes(app, deps, requireSession);
    // SPEC-0073. Reads `deps` for the same reason as damage: the guest doors
    // serve the reconstruction and damage views off the SAME seams the match
    // page uses, and 0 vendor calls on every path is asserted by test.
    registerRoomRoutes(
      app,
      deps,
      options.rooms ?? createMemoryRoomStore(),
      requireSession,
      events,
    );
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
    app.get("/api/players/:steamAccountId/progress", async (_request, reply) =>
      reply.status(503).send(notConfigured),
    );
    app.get(
      "/api/players/:steamAccountId/matches/:matchId/reconstruction",
      async (_request, reply) => reply.status(503).send(notConfigured),
    );
    // The two room entry doors (SPEC-0073): a guest link and a create click
    // should say «not configured», not «no such room», on a vendorless boot.
    app.post("/api/rooms", async (_request, reply) =>
      reply.status(503).send(notConfigured),
    );
    app.get("/api/rooms/:token", async (_request, reply) =>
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
