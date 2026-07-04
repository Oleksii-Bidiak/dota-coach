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
