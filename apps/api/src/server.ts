import { createStratzClient } from "@dotacoach/dota-client";

import { buildApp, type AppDeps } from "./app";
import { createMemoryVendorCache } from "./cache/vendorCache";
import { createPostgresVendorCache } from "./cache/postgresVendorCache";
import { createDb } from "./db";
import { loadEnv, loadEnvFiles, type Env } from "./env";

function buildDeps(env: Env): AppDeps | undefined {
  if (env.STRATZ_API_TOKEN === undefined) return undefined;
  return {
    dotaClient: createStratzClient({ stratzApiToken: env.STRATZ_API_TOKEN }),
    cache:
      env.DATABASE_URL !== undefined
        ? createPostgresVendorCache(createDb(env.DATABASE_URL))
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
