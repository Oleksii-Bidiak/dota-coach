import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * Parity between the themes is strict, and the design system states it as a
 * rule with teeth: _"sizes, weights, radii, spacing and hierarchy are
 * identical. Only material and contrast move"_, and rule 9 — _"if a size,
 * weight or radius differs between themes, that is a bug"_.
 *
 * That is checkable, so it is checked (SPEC-0063 decision 2). The STRICT form:
 * anything in the light block that is not a colour or a glow fails. It needs no
 * maintained list of property families — which is the version that would rot —
 * it matches the design system's sentence word for word, and it passes as the
 * file stands today, so the gate breaks nothing on arrival.
 */
// From the package root, the way `designTokens.test.ts` reaches its trees:
// `import.meta.url` is not a file URL once vitest has transformed the module.
const THEME_CSS = resolve(process.cwd(), "src/theme.css");

const LIGHT_BLOCK = /\[data-theme="light"\]\s*\{([^}]*)\}/;
const DECLARED_PROPERTY = /^\s*(--[a-z0-9-]+)\s*:/gim;

describe("the light theme", () => {
  it("moves material and contrast, and nothing else", () => {
    const css = readFileSync(THEME_CSS, "utf8");
    const block = LIGHT_BLOCK.exec(css);
    // A renamed selector must fail loudly rather than turn this into a test
    // that passes because it found nothing to check.
    expect(block, 'no [data-theme="light"] block in theme.css').not.toBeNull();

    const declared = [...block![1]!.matchAll(DECLARED_PROPERTY)].map(
      (match) => match[1]!,
    );
    expect(declared.length).toBeGreaterThan(0);

    const offenders = declared.filter(
      (property) =>
        !property.startsWith("--color-") && !property.startsWith("--glow-"),
    );
    expect(offenders).toEqual([]);
  });
});
