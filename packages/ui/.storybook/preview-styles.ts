/**
 * The stylesheet, imported from `main.ts` rather than from `preview.tsx`.
 *
 * Not cosmetic bookkeeping: the design-system sync bundles `.storybook/preview`
 * with esbuild to reuse its decorators as the preview wrapper, and esbuild
 * cannot resolve `@import "tailwindcss"` — the engine is a Vite plugin, not a
 * package with a stylesheet. Keeping the CSS out of that module's import graph
 * lets the decorators bundle while Storybook still loads the styles.
 */
import "./preview.css";
