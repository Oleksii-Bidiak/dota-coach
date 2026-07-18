import type { Locale } from "@dotacoach/core";
import { z } from "zod";

/**
 * The PRODUCT default language (SPEC-0007): the first beta users read
 * Ukrainian. Core itself defaults to "en" (zero-behavior extraction); this
 * constant is the single place the api flips that at the request boundary.
 * A plain constant on purpose — an env var is speculative until a deployment
 * actually needs an English default.
 */
export const DEFAULT_LOCALE: Locale = "uk";

/** Request-boundary schema for the optional locale field/query. */
export const localeSchema = z.enum(["en", "uk"]);
