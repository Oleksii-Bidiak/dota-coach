import { existsSync } from "node:fs";
import { resolve } from "node:path";

import { z } from "zod";

import type { VendorCaps } from "./budget/callBudget";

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
   * Hard daily cap on outgoing OpenDota calls. 3000 is the vendor's documented
   * free-tier limit (checked 2026-08-03) — a game constant about someone
   * else's service, so it is named and dated rather than tuned. Purely
   * protective: OpenDota serves match-id discovery only (ADR-0012), a handful
   * of calls per corpus run.
   */
  OPENDOTA_DAILY_CALL_BUDGET: z.coerce.number().int().positive().default(3000),
  /**
   * Hard daily cap on Steam Game Coordinator match-details requests
   * (SPEC-0038). The resource this protects is not a quota — it is a
   * **bannable account**, which is why the number is deliberately small and
   * why `api.md`'s "an unknown limit means the cap must be LOW, not absent"
   * applies at its strongest here.
   *
   * 12 sits above the probe's whole need (8: two for the A2 oracle, six for
   * A3) and above the modelled operator need (~3 replays/day), and far below
   * the folklore figure of 100/day/account from OpenDota's 2015 architecture
   * post — which stays **deliberately unmeasured**, because the only way to
   * measure a ceiling is to spend the asset against it.
   */
  STEAM_GC_DAILY_CALL_BUDGET: z.coerce.number().int().positive().default(12),
  /**
   * Hard daily cap on Steam Web API calls (SPEC-0038). NOT exempt the way
   * Valve's `dota2.com/datafeed` is: that exemption states its own two
   * conditions — needs no key, calls are free — and the Web API fails both,
   * carrying a revocable key bound to an account and a documented
   * 100 000/day ToU ceiling (checked 2026-08-04). A documented number is
   * exactly what this map exists to hold.
   *
   * 30 is the probe's budget, not a production figure: Stage B0 deferred
   * Route B on B-H0b, so nothing ships against this yet. Raising it is a
   * decision, which is the point of it being here at all.
   */
  STEAM_WEB_API_DAILY_CALL_BUDGET: z.coerce
    .number()
    .int()
    .positive()
    .default(30),
  /**
   * The capture drain's daily timer (SPEC-0036 §c.1). Default `off`: no timer
   * is registered at all, so a parked deploy has zero background vendor
   * activity — the drain then runs only when an operator asks for it.
   */
  CAPTURE_SCHEDULER: z.enum(["off", "daily"]).default("off"),
  /** UTC hour the daily drain fires at. 4 is off-peak for our traffic. */
  CAPTURE_SCHEDULER_UTC_HOUR: z.coerce.number().int().min(0).max(23).default(4),
  /**
   * Ceiling on ONE drain tick. 1500 = `DEFAULT_RUN_CALL_CAP` (corpus/run.ts);
   * duplicated as a literal rather than imported because that module reads
   * this one. It is also the `A` input of the SPEC-0036 §d capacity formula —
   * raising it raises `MAX_ENTITLED`, which is the sanctioned lever.
   */
  CAPTURE_DAILY_CALL_CAP: z.coerce.number().int().positive().default(1500),
  /**
   * Disk ceiling for ALL DotaCoach data (SPEC-0037 ⚠ Q4), against the
   * founder's 80 GB machine. A replay acquisition run refuses BEFORE
   * downloading anything when this is exceeded, names what ate the space, and
   * exits non-zero.
   *
   * This is the only lever, and there is deliberately no per-run override: a
   * silent overrun on the disk that holds the corpus is the exact failure mode
   * the SPEC-0036 refusal precedent was written against.
   *
   * What it protects against is NOT the replays — a `.dem` is transient and
   * peaks at ~155 MB. It is `backups/`, where `pnpm db:backup` writes a full
   * dump every time and nothing prunes them.
   */
  DOTACOACH_DATA_BUDGET_GB: z.coerce.number().positive().default(20),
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

/**
 * The per-vendor daily caps the budget is built from (ADR-0012, SPEC-0036 §b).
 * One place assembles them so a new vendor cannot reach `consume()` without a
 * cap — which the budget refuses outright rather than treating as unlimited.
 */
export function vendorCaps(env: Env): VendorCaps {
  return {
    stratz: env.STRATZ_DAILY_CALL_BUDGET,
    opendota: env.OPENDOTA_DAILY_CALL_BUDGET,
    steamgc: env.STEAM_GC_DAILY_CALL_BUDGET,
    steamapi: env.STEAM_WEB_API_DAILY_CALL_BUDGET,
  };
}

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const env = envSchema.parse(source);
  if (env.LLM_PROVIDER === "local" && env.LLM_MODEL === undefined) {
    throw new Error(
      "LLM_PROVIDER=local requires LLM_MODEL (the model name loaded in LM Studio/Ollama)",
    );
  }
  return env;
}
