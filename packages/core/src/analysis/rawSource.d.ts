// Ambient module declaration for Vite's built-in `?raw` asset-import query —
// used ONLY by `unverifiedFence.test.ts` to read `controlDurations.ts`'s own
// source text for the criterion-5 "single home" guard. A `.d.ts` file with no
// top-level import/export is a global script as far as TypeScript is
// concerned, which is what lets a wildcard ambient module declaration like
// this one register as a NEW declaration rather than an "augmentation" of an
// already-resolvable module (the error a `declare module` inside a regular
// `.ts` module file hits: TS2664).
declare module "*?raw" {
  const content: string;
  export default content;
}
