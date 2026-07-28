import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * Tailwind v4 emits only the classes it finds by scanning source files, and it
 * scans this app only. A class that lives solely in packages/ui is dropped
 * from the bundle — silently, and only in `pnpm build`: dev and tests keep
 * working because they never purge. Measured when Card was extracted
 * (2026-07-28): border-amber-900, border-emerald-900 and bg-slate-900/60
 * disappeared from dist.
 *
 * Deleting the `@source` line is therefore a change nothing else would catch
 * until someone opened production and found unstyled cards.
 */
describe("the Tailwind source directive", () => {
  it("still points at packages/ui", () => {
    // From cwd, not import.meta.url: vite rewrites the latter to a non-file
    // URL in the test transform. Both vitest and turbo run the task with the
    // package root as cwd.
    const css = readFileSync(resolve(process.cwd(), "src/index.css"), "utf8");
    expect(css).toMatch(/@source\s+"[^"]*packages\/ui\/src"/);
  });
});
