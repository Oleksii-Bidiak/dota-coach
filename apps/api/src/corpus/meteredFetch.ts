/**
 * Per-run call metering for the corpus ingest (SPEC-0004). The daily budget
 * (ADR-0007) protects the quota across the whole day; this protects a single
 * bulk run: it stops at `maxCalls` and paces the calls so a long sequential
 * ingest never trips the vendor's per-minute/hour limits.
 *
 * It wraps `fetch` for the same reason the budget does: retries inside the
 * dota-client are real vendor calls, and only the transport sees them.
 */
export class MaxCallsReachedError extends Error {
  constructor(maxCalls: number) {
    super(
      `Run limit reached (${maxCalls} calls) — stopping cleanly; re-run to continue where this left off`,
    );
    this.name = "MaxCallsReachedError";
  }
}

export interface MeteredFetchOptions {
  maxCalls: number;
  /** Pause before every call after the first — keeps a bulk run polite. */
  throttleMs: number;
  sleep?: (ms: number) => Promise<void>;
}

export interface MeteredFetch {
  fetch: typeof fetch;
  /** Calls actually made, retries included. */
  callsSpent(): number;
}

export function createMeteredFetch(
  fetchImpl: typeof fetch,
  options: MeteredFetchOptions,
): MeteredFetch {
  const sleep =
    options.sleep ??
    ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  let calls = 0;

  const metered = async (
    input: Parameters<typeof fetch>[0],
    init?: Parameters<typeof fetch>[1],
  ): Promise<Response> => {
    if (calls >= options.maxCalls)
      throw new MaxCallsReachedError(options.maxCalls);
    if (calls > 0 && options.throttleMs > 0) await sleep(options.throttleMs);
    calls += 1;
    return fetchImpl(input, init);
  };

  return {
    fetch: metered as typeof fetch,
    callsSpent: () => calls,
  };
}
