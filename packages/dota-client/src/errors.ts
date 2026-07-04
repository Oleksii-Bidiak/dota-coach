/**
 * The only error shape this package throws. Raw vendor errors/responses are
 * never propagated upward: `message` is safe for API clients, while `detail`
 * may carry a summarized vendor diagnostic — for server logs and the
 * verify:live script only, never for response bodies (rule: api.md).
 */
export class DotaClientError extends Error {
  constructor(
    readonly code: "RATE_LIMITED" | "NOT_FOUND" | "VENDOR_ERROR",
    message: string,
    readonly detail?: string,
  ) {
    super(message);
    this.name = "DotaClientError";
  }
}
