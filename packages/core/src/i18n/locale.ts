/**
 * Product locales (SPEC-0007). Core renders all user-facing text through
 * per-module message catalogs keyed by this type; TypeScript enforces that
 * every catalog covers every locale with identically-typed formatters.
 *
 * Core functions default to "en" so the catalog extraction was a
 * zero-behavior change; the PRODUCT default ("uk") is the API's decision at
 * the request boundary, never core's.
 */
export type Locale = "en" | "uk";

/** Runtime mirror for validating deserialized payloads (zod enums, guards). */
export const LOCALES: readonly Locale[] = ["en", "uk"];
