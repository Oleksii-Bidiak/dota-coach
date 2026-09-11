import { join } from "node:path";

import tailwindcss from "@tailwindcss/vite";

import type { StorybookConfig } from "@storybook/react-vite";

/**
 * Storybook for `packages/ui` — the render harness this package never had.
 *
 * Two jobs, and the second is why it exists at all:
 *
 * 1. A place to see a shared component on its own, without booting the app
 *    and navigating to a screen that happens to use it.
 * 2. **The source of truth for the design-system sync** (`/design-sync`). The
 *    sync uploads this library to claude.ai/design so the design agent builds
 *    with the components that actually ship; with a Storybook it verifies each
 *    preview against this render, instead of grading an authored guess. A
 *    story here is therefore not decoration — it is the reference image for
 *    every design that component will ever appear in.
 *
 * `staticDirs` points at the app's `public/` for one reason: the fonts. The
 * package names the families (`theme.css`), the app supplies the bytes
 * (`apps/web/public/fonts`), and a story rendered in a fallback face is a
 * story that lies about the type — which the width work of 07.1 showed is
 * exactly the kind of lie that survives into layout decisions.
 */
const config: StorybookConfig = {
  stories: ["../src/**/*.stories.tsx"],
  // Absolute: Storybook resolves previewAnnotations against the PACKAGE root,
  // not this config dir, so a "./" path here silently points one level up.
  previewAnnotations: [join(import.meta.dirname, "preview-styles.ts")],
  framework: { name: "@storybook/react-vite", options: {} },
  staticDirs: ["../../../apps/web/public"],
  viteFinal: (viteConfig) => {
    // Tailwind v4 is a Vite plugin, not a PostCSS config — the same way
    // `apps/web` loads it. Without this, `preview.css` reaches the browser
    // with its `@import "tailwindcss"` unresolved and nothing is styled.
    viteConfig.plugins = [...(viteConfig.plugins ?? []), tailwindcss()];
    return viteConfig;
  },
};

export default config;
