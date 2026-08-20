import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/server.ts"],
  format: "esm",
  target: "node22",
  clean: true,
  sourcemap: true,
  /**
   * Bundle the workspace packages INTO the artifact rather than leaving them
   * external.
   *
   * `@dotacoach/core` and `@dotacoach/dota-client` publish raw TypeScript
   * (`"exports": {".": "./src/index.ts"}`) and have no build step — which is the
   * right call for a monorepo whose apps compose them, but it means Node cannot
   * load them at runtime. Left external, `node dist/server.js` died on
   * `ERR_MODULE_NOT_FOUND: .../packages/dota-client/src/errors` (measured
   * 2026-08-20). `pnpm build` stayed green throughout because building a bundle
   * never runs it.
   */
  noExternal: [/^@dotacoach\//],
});
