import { defineConfig } from "drizzle-kit";

import { loadEnvFiles } from "./src/env";

// drizzle-kit runs standalone, so it needs the same .env loading as the server.
loadEnvFiles();

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: {
    url:
      process.env.DATABASE_URL ??
      // Dev default — matches docker-compose.yml (host port 5433).
      "postgres://dotacoach:dotacoach@localhost:5433/dotacoach",
  },
});
