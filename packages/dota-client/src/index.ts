/**
 * Typed clients for STRATZ (GraphQL) and OpenDota (REST). Server-side only —
 * never import this package from apps/web. Real queries arrive with Phase 1
 * slice 1 (docs/ROADMAP.md); this skeleton pins the package boundary and the
 * error contract (rule: .claude/rules/dota-data.md).
 */

/** Vendor access configuration. Keys come from env — never hardcoded. */
export interface DotaClientConfig {
  stratzApiToken: string;
  openDotaApiKey?: string;
}

/**
 * The only error shape this package throws. Raw vendor errors/responses are
 * never propagated upward.
 */
export class DotaClientError extends Error {
  constructor(
    readonly code: "RATE_LIMITED" | "NOT_FOUND" | "VENDOR_ERROR",
    message: string,
  ) {
    super(message);
    this.name = "DotaClientError";
  }
}
