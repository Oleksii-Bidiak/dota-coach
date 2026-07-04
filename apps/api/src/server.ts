import { createStratzClient } from "@dotacoach/dota-client";

import { buildApp, type AppDeps } from "./app";
import {
  createBudgetedFetch,
  createMemoryCallBudget,
  createPostgresCallBudget,
} from "./budget/callBudget";
import { createMemoryVendorCache } from "./cache/vendorCache";
import { createPostgresVendorCache } from "./cache/postgresVendorCache";
import { createDb } from "./db";
import { loadEnv, loadEnvFiles, type Env } from "./env";

function buildDeps(env: Env): AppDeps | undefined {
  if (env.STRATZ_API_TOKEN === undefined) return undefined;
  const db =
    env.DATABASE_URL !== undefined ? createDb(env.DATABASE_URL) : undefined;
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
  };
}

loadEnvFiles();
const env = loadEnv();
const deps = buildDeps(env);
const app = buildApp({ logger: true, deps });

if (deps === undefined) {
  app.log.warn("STRATZ_API_TOKEN not set — data routes answer 503");
} else if (env.DATABASE_URL === undefined) {
  app.log.warn(
    "DATABASE_URL not set — vendor cache is in-memory and empties on restart (ADR-0006 wants Postgres)",
  );
}

app.listen({ port: env.API_PORT, host: "0.0.0.0" }).catch((error) => {
  app.log.error(error);
  process.exit(1);
});
