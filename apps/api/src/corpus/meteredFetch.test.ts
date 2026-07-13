import { describe, expect, it } from "vitest";

import { createMeteredFetch, MaxCallsReachedError } from "./meteredFetch";

const okResponse = (): Response => new Response("{}", { status: 200 });

describe("createMeteredFetch", () => {
  it("stops the run at maxCalls — the call past the cap is never made", async () => {
    let made = 0;
    const metered = createMeteredFetch(
      () => {
        made += 1;
        return Promise.resolve(okResponse());
      },
      { maxCalls: 2, throttleMs: 0 },
    );

    await metered.fetch("https://api.stratz.com/graphql");
    await metered.fetch("https://api.stratz.com/graphql");
    await expect(
      metered.fetch("https://api.stratz.com/graphql"),
    ).rejects.toBeInstanceOf(MaxCallsReachedError);

    expect(made).toBe(2);
    expect(metered.callsSpent()).toBe(2);
  });

  it("paces every call after the first (retries included — the transport sees them)", async () => {
    const sleeps: number[] = [];
    const metered = createMeteredFetch(() => Promise.resolve(okResponse()), {
      maxCalls: 10,
      throttleMs: 1500,
      sleep: (ms) => {
        sleeps.push(ms);
        return Promise.resolve();
      },
    });

    await metered.fetch("https://api.stratz.com/graphql");
    await metered.fetch("https://api.stratz.com/graphql");
    await metered.fetch("https://api.stratz.com/graphql");

    // No pause before the first call — the run starts immediately.
    expect(sleeps).toEqual([1500, 1500]);
  });
});
