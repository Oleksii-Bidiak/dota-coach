import { buildApp } from "./app";
import { loadEnv } from "./env";

const env = loadEnv();
const app = buildApp({ logger: true });

app.listen({ port: env.API_PORT, host: "0.0.0.0" }).catch((error) => {
  app.log.error(error);
  process.exit(1);
});
