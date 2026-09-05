// Ambient module declaration for Vite's built-in `?raw` asset-import query —
// used by `unverifiedFence.test.ts` to read `controlDurations.ts`'s own
// source text for the criterion-5 "single home" guard, and by
// `polarityFence.test.ts` for its own raw imports of `effectMatrix.ts` /
// `abilityMatrix.ts` / `AbilityMatrixTable.tsx`. A `.d.ts` file with no
// top-level import/export is a global script as far as TypeScript is
// concerned, which is what lets a wildcard ambient module declaration like
// this one register as a NEW declaration rather than an "augmentation" of an
// already-resolvable module (the error a `declare module` inside a regular
// `.ts` module file hits: TS2664).
declare module "*?raw" {
  const content: string;
  export default content;
}

/**
 * A narrow augmentation of `ImportMeta.glob` — `polarityFence.test.ts`'s
 * eager-raw discovery of every `packages/ui/src` module that reads the
 * caster-relation colour map (07.1-06.1 Task 3). `packages/core` has no
 * direct dependency on `vite` (only `vitest`, transitively), so a
 * `/// <reference types="vite/client" />` is not reliably resolvable here;
 * this augments only the one call shape actually used, rather than pulling
 * in Vite's whole client ambient surface for one method.
 */
interface ImportMeta {
  glob(
    pattern: string,
    options: { eager: true; query: string; import: string },
  ): Record<string, string>;
}
