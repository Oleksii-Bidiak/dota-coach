import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * Tailwind v4 emits only the classes it finds by scanning source files, and it
 * scans this app only. A class that lives solely in packages/ui is dropped
 * from the bundle — silently, and only in `pnpm build`: dev and tests keep
 * working because they never purge. Measured when Card was extracted
 * (2026-07-28): the three palette classes it carried then disappeared from
 * dist until the directive existed.
 *
 * Since SPEC-0059 there are TWO lines of this kind, and the second fails in a
 * larger way: without the theme import every token in packages/ui/src/theme.css
 * is undefined, so the app renders with no colour at all rather than with one
 * unstyled component.
 */
function indexCss(): string {
  // From cwd, not import.meta.url: vite rewrites the latter to a non-file
  // URL in the test transform. Both vitest and turbo run the task with the
  // package root as cwd.
  return readFileSync(resolve(process.cwd(), "src/index.css"), "utf8");
}

describe("the Tailwind source directive", () => {
  it("still points at packages/ui", () => {
    expect(indexCss()).toMatch(/@source\s+"[^"]*packages\/ui\/src"/);
  });

  it("still imports the design tokens", () => {
    expect(indexCss()).toMatch(
      /@import\s+"[^"]*packages\/ui\/src\/theme\.css"/,
    );
  });
});

describe("the fonts", () => {
  /**
   * Self-hosting is the whole point (SPEC-0059): a Google Fonts @import would
   * be this app's first runtime request to a third party. That line has to
   * break automatically — the design system it was ported from still carries
   * the CDN import, so the tempting one-line "fix" is always in reach.
   */
  it("are served from this origin, never a CDN", () => {
    expect(indexCss()).not.toMatch(/url\(\s*["']?https?:/i);
    expect(indexCss()).not.toMatch(/@import\s+url\(/i);
  });

  it("declare a Cyrillic range for every family", () => {
    // Two of the three families the design drew carry no Cyrillic at all, and
    // the default locale is uk. A family that lost its Cyrillic @font-face
    // would fall back per-character — visible to a reader, invisible to jsdom.
    const css = indexCss();
    for (const family of ["Playfair Display", "Inter", "JetBrains Mono"]) {
      const blocks = css
        .split("@font-face")
        .filter((block) => block.includes(`"${family}"`));
      expect(
        blocks.some((block) => block.includes("U+0400-045F")),
        `${family} has no Cyrillic @font-face`,
      ).toBe(true);
    }
  });
});
