import { createStratzClient } from "@dotacoach/dota-client";

import { buildApp, type AppDeps } from "./app";
import { createPostgresHandoffStore } from "./auth/handoffStore";
import { createPostgresSessionStore } from "./auth/postgresSessionStore";
import {
  createBudgetedFetch,
  createMemoryCallBudget,
  createPostgresCallBudget,
} from "./budget/callBudget";
import { createPostgresIngestRunStore } from "./corpus/ingestRunStore";
import { createPostgresCorpusStore } from "./corpus/postgresCorpusStore";
import { createPostgresPlaybackStore } from "./corpus/postgresPlaybackStore";
import { createPostgresDerivedReplayReader } from "./corpus/derivedReplayReader";
import { createCorpusContext } from "./corpus/run";
import { createMemoryVendorCache } from "./cache/vendorCache";
import { createPostgresVendorCache } from "./cache/postgresVendorCache";
import { createDb } from "./db";
import { createPostgresEntitlementStore } from "./entitlements/postgresEntitlementStore";
import { startCaptureScheduler } from "./services/captureScheduler";
import { loadEnv, loadEnvFiles, vendorCaps, type Env } from "./env";
import { createPostgresEventStore } from "./events/postgresEventStore";
import { createLocalLlmCoach } from "./llm/localLlm";
import { createPostgresFocusStore } from "./focuses/postgresFocusStore";
import { createPostgresReportStore } from "./reports/postgresReportStore";
import { createPostgresRoomStore } from "./rooms/postgresRoomStore";

type Db = ReturnType<typeof createDb>;

function buildDeps(env: Env, db: Db | undefined): AppDeps | undefined {
  if (env.STRATZ_API_TOKEN === undefined) return undefined;
  // Every outgoing STRATZ call consumes from a hard daily budget — the
  // counter survives restarts when Postgres is around (SPEC-0002).
  const caps = vendorCaps(env);
  const budget =
    db !== undefined
      ? createPostgresCallBudget(db, caps)
      : createMemoryCallBudget(caps);
  return {
    dotaClient: createStratzClient(
      { stratzApiToken: env.STRATZ_API_TOKEN },
      { fetchImpl: createBudgetedFetch(fetch, budget, "stratz") },
    ),
    cache:
      db !== undefined
        ? createPostgresVendorCache(db)
        : createMemoryVendorCache(),
    llm:
      // loadEnv rejects LLM_PROVIDER=local without a model; the second
      // check narrows the type instead of asserting it.
      env.LLM_PROVIDER === "local" && env.LLM_MODEL !== undefined
        ? createLocalLlmCoach({
            baseUrl: env.LLM_BASE_URL,
            model: env.LLM_MODEL,
            timeoutMs: env.LLM_TIMEOUT_MS,
          })
        : undefined,
  };
}

loadEnvFiles();
const env = loadEnv();
const db =
  env.DATABASE_URL !== undefined ? createDb(env.DATABASE_URL) : undefined;
const deps = buildDeps(env, db);
const app = buildApp({
  logger: {
    // The default serializer logs req.url with its query string, and the
    // Steam callback carries a signed assertion there. Path only.
    serializers: {
      req: (request: { method: string; url: string }) => ({
        method: request.method,
        url: request.url.split("?")[0],
      }),
    },
  },
  deps,
  sessions: db !== undefined ? createPostgresSessionStore(db) : undefined,
  reports: db !== undefined ? createPostgresReportStore(db) : undefined,
  rooms: db !== undefined ? createPostgresRoomStore(db) : undefined,
  focuses: db !== undefined ? createPostgresFocusStore(db) : undefined,
  playback: db !== undefined ? createPostgresPlaybackStore(db) : undefined,
  // Read-only by type (SPEC-0039): the report path reads a banked parse and
  // cannot reach any of the acquisition writers on the same store.
  replays: db !== undefined ? createPostgresDerivedReplayReader(db) : undefined,
  events: db !== undefined ? createPostgresEventStore(db) : undefined,
  // The operator console needs BOTH a database (a run is a row) and the
  // secret. Missing either means the admin routes are never registered —
  // SPEC-0011 wants no admin surface rather than an unguarded one.
  entitlements:
    db !== undefined ? createPostgresEntitlementStore(db) : undefined,
  admin:
    db !== undefined
      ? {
          runs: createPostgresIngestRunStore(db),
          corpus: createPostgresCorpusStore(db),
          budget: createPostgresCallBudget(db, vendorCaps(env)),
          createContext: createCorpusContext,
          captureCallCap: env.CAPTURE_DAILY_CALL_CAP,
        }
      : undefined,
  operatorToken: env.OPERATOR_TOKEN,
  steamRealm: env.STEAM_OPENID_REALM,
  handoff: db !== undefined ? createPostgresHandoffStore(db) : undefined,
  // Erasure is real SQL over real rows; without a database there is nothing
  // to erase and the endpoint stays unregistered.
  db,
});

if (deps === undefined) {
  app.log.warn("STRATZ_API_TOKEN not set — data routes answer 503");
} else if (env.DATABASE_URL === undefined) {
  app.log.warn(
    "DATABASE_URL not set — vendor cache and served reports are in-memory and empty on restart (ADR-0006 wants Postgres; SPEC-0006 treats reports as user data)",
  );
}
if (env.STEAM_OPENID_REALM === undefined) {
  app.log.info(
    "STEAM_OPENID_REALM not set — Steam sign-in is not registered (SPEC-0012), so no session can become verified and self-service erasure stays closed",
  );
}
if (env.OPERATOR_TOKEN === undefined) {
  app.log.info(
    "OPERATOR_TOKEN not set — the operator console is not registered (SPEC-0011); the CLI scripts still work",
  );
}
// The capture drain's daily timer (SPEC-0036 §c.1). Registered only when the
// operator asked for it AND there is a database to hold the run lock —
// default `off` means literally no timer exists, which is the parked-deploy
// safety: no background vendor call can happen by accident.
if (env.CAPTURE_SCHEDULER === "daily" && db !== undefined) {
  startCaptureScheduler(
    {
      runs: createPostgresIngestRunStore(db),
      entitlements: createPostgresEntitlementStore(db),
      playback: createPostgresPlaybackStore(db),
      createContext: createCorpusContext,
      maxCalls: env.CAPTURE_DAILY_CALL_CAP,
      log: (message) => {
        app.log.info(message);
      },
    },
    { utcHour: env.CAPTURE_SCHEDULER_UTC_HOUR },
  );
  app.log.info(
    `capture drain scheduled daily at ${env.CAPTURE_SCHEDULER_UTC_HOUR}:00 UTC, up to ${env.CAPTURE_DAILY_CALL_CAP} calls per tick`,
  );
} else if (env.CAPTURE_SCHEDULER === "daily") {
  app.log.warn(
    "CAPTURE_SCHEDULER=daily but DATABASE_URL is not set — the drain's lock is a row, so no timer was registered",
  );
}

if (deps !== undefined && deps.llm === undefined) {
  app.log.info(
    "LLM_PROVIDER=none — narratives use the deterministic template (set LLM_PROVIDER=local + LLM_MODEL for LLM phrasing)",
  );
}

app.listen({ port: env.API_PORT, host: "0.0.0.0" }).catch((error) => {
  app.log.error(error);
  process.exit(1);
});
