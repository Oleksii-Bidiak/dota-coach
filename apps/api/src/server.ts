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
import { createCorpusContext } from "./corpus/run";
import { createMemoryVendorCache } from "./cache/vendorCache";
import { createPostgresVendorCache } from "./cache/postgresVendorCache";
import { createDb } from "./db";
import { loadEnv, loadEnvFiles, type Env } from "./env";
import { createPostgresEventStore } from "./events/postgresEventStore";
import { createLocalLlmCoach } from "./llm/localLlm";
import { createPostgresFocusStore } from "./focuses/postgresFocusStore";
import { createPostgresReportStore } from "./reports/postgresReportStore";

type Db = ReturnType<typeof createDb>;

function buildDeps(env: Env, db: Db | undefined): AppDeps | undefined {
  if (env.STRATZ_API_TOKEN === undefined) return undefined;
  // Every outgoing STRATZ call consumes from a hard daily budget — the
  // counter survives restarts when Postgres is around (SPEC-0002).
  const budget =
    db !== undefined
      ? createPostgresCallBudget(db, env.STRATZ_DAILY_CALL_BUDGET)
      : createMemoryCallBudget(env.STRATZ_DAILY_CALL_BUDGET);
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
  focuses: db !== undefined ? createPostgresFocusStore(db) : undefined,
  playback: db !== undefined ? createPostgresPlaybackStore(db) : undefined,
  events: db !== undefined ? createPostgresEventStore(db) : undefined,
  // The operator console needs BOTH a database (a run is a row) and the
  // secret. Missing either means the admin routes are never registered —
  // SPEC-0011 wants no admin surface rather than an unguarded one.
  admin:
    db !== undefined
      ? {
          runs: createPostgresIngestRunStore(db),
          corpus: createPostgresCorpusStore(db),
          budget: createPostgresCallBudget(db, env.STRATZ_DAILY_CALL_BUDGET),
          createContext: createCorpusContext,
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
if (deps !== undefined && deps.llm === undefined) {
  app.log.info(
    "LLM_PROVIDER=none — narratives use the deterministic template (set LLM_PROVIDER=local + LLM_MODEL for LLM phrasing)",
  );
}

app.listen({ port: env.API_PORT, host: "0.0.0.0" }).catch((error) => {
  app.log.error(error);
  process.exit(1);
});
