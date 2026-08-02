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
  /**
   * Operator console secret (SPEC-0011, ADR-0009). Optional: unset means the
   * admin routes are not registered at all. A minimum length because the harm
   * it guards against — a stranger burning the day vendor quota — costs the
   * attacker nothing to attempt.
   */
  OPERATOR_TOKEN: z.string().min(24).optional(),
  /**
   * Origin the browser reaches this app on, e.g. http://localhost:5173 in dev.
   * Steam signs it as the realm and return_to, so it must be a fixed value —
   * NEVER derived from Host or X-Forwarded-*, which the client controls.
   * Unset means Steam sign-in is not registered (SPEC-0012).
   */
  STEAM_OPENID_REALM: z.string().url().optional(),
  /**
   * Hard daily cap on outgoing STRATZ calls (measured token ceiling is
   * 15 000/day, 1 500/hour — SPEC-0022, 2026-07-29; 8 000 leaves interactive
   * headroom). Calls past the cap are refused.
   */
  STRATZ_DAILY_CALL_BUDGET: z.coerce.number().int().positive().default(8000),
  /**
   * LLM narrative provider (ADR-0002). "none" = deterministic template
   * narrative only. "local" = OpenAI-compatible server (LM Studio/Ollama).
   * The anthropic adapter is deferred until there is API budget (SPEC-0001).
   */
  LLM_PROVIDER: z.enum(["none", "local"]).default("none"),
  /** LM Studio default; Ollama uses http://127.0.0.1:11434/v1. */
  LLM_BASE_URL: z.string().default("http://127.0.0.1:1234/v1"),
  /** Required when LLM_PROVIDER=local (Ollama needs an exact model name). */
  LLM_MODEL: z.string().optional(),
  LLM_TIMEOUT_MS: z.coerce.number().int().positive().default(20000),
});

export type Env = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const env = envSchema.parse(source);
  if (env.LLM_PROVIDER === "local" && env.LLM_MODEL === undefined) {
    throw new Error(
      "LLM_PROVIDER=local requires LLM_MODEL (the model name loaded in LM Studio/Ollama)",
    );
  }
  return env;
}
