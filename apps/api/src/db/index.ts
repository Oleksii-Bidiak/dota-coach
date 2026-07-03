import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import * as schema from "./schema";

/**
 * Creates the Drizzle client on demand so the API can boot without a database
 * (nothing needs one until Phase 1 slice 1).
 */
export function createDb(databaseUrl: string) {
  const sql = postgres(databaseUrl);
  return drizzle(sql, { schema });
}
