import { existsSync } from "node:fs";
import { resolve } from "node:path";

import { z } from "zod";

/**
 * Loads .env files into process.env before parsing. `process.loadEnvFile`
 * never overrides variables that are already set, so real environment
 * variables always win, and among files the first hit wins:
 * app `.env.local` → app `.env` → repo-root `.env.local` → repo-root `.env`
 * (the app runs with cwd = apps/api under turbo/pnpm --filter).
 */
export function loadEnvFiles(cwd: string = process.cwd()): void {
  const candidates = [".env.local", ".env", "../../.env.local", "../../.env"];
  for (const candidate of candidates) {
    const path = resolve(cwd, candidate);
    if (existsSync(path)) process.loadEnvFile(path);
  }
}

const envSchema = z.object({
  API_PORT: z.coerce.number().int().positive().default(3001),
  /** Optional: without it the vendor cache falls back to in-memory (dev only). */
  DATABASE_URL: z.string().optional(),
  /** Optional: without it the data routes answer 503 NOT_CONFIGURED. */
  STRATZ_API_TOKEN: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  return envSchema.parse(source);
}
