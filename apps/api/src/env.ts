import { z } from "zod";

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
