import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { parseHashRoute } from "../routing";

/**
 * The design preview is the one place in the app where a number does not come
 * from a live report — it comes from a frozen `dumpCase` transcription. That is
 * fine while it stays in a dev build, and it is the "no invented numbers, ever,
 * including mockups" rule broken the moment it does not.
 *
 * Two independent guards, because either alone can be defeated by a plausible
 * edit: the route must not resolve in a production build, and nothing outside
 * `design/` may import the preview statically (a static import would put the
 * fixture in the bundle even with the route dead).
 */
describe("the design preview route", () => {
  it("resolves under vitest, which runs as a dev build", () => {
    // Pins the mechanism rather than the value: if this stops being true the
    // gate has changed shape and the assertion below needs re-reading.
    expect(import.meta.env.DEV).toBe(true);
    expect(parseHashRoute("#/design")).toEqual({ name: "design" });
  });

  it("is gated on the build, not on a hand-written flag", () => {
    const routing = readFileSync(
      resolve(process.cwd(), "src/routing.ts"),
      "utf8",
    );
    expect(routing).toMatch(
      /DESIGN_PREVIEW_ENABLED\s*=\s*import\.meta\.env\.DEV/,
    );
    expect(routing).toMatch(/#\/design"\s*&&\s*DESIGN_PREVIEW_ENABLED/);
  });

  it("keeps the lazy import behind the same build gate", () => {
    // Measured, not assumed: a bare `lazy(() => import(…))` DOES emit a chunk
    // in a production build. The first version of this route shipped
    // `DesignPreview-*.js` — unreachable, but present in dist with every mock
    // number in it. Only the guarded call site lets Rollup fold it away.
    const app = readFileSync(resolve(process.cwd(), "src/App.tsx"), "utf8");
    expect(app).toMatch(/DESIGN_PREVIEW_ENABLED\s*\?\s*\n?\s*lazy\(/);
    // A static `import … from "./design/…"` anywhere outside the folder would
    // defeat the gate; the fixture would ship even with the route dead.
    expect(app).not.toMatch(/^import .* from "\.\/design\//m);
  });

  it("is not linked from anywhere in the app", () => {
    // An operator bookmark is fine; a link is how a tester lands on mock data
    // and reports it as a bug in their own report.
    const app = readFileSync(resolve(process.cwd(), "src/App.tsx"), "utf8");
    expect(app).not.toMatch(/href="#\/design"/);
  });
});
