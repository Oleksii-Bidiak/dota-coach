/**
 * Unit tests for `pnpm probe:message-ties`'s pure verdict logic
 * (`classifyTie`, `apps/api/src/scripts/messageTiesProbe.ts`) — the five
 * verdict boundaries 01.5-07's own plan pins:
 *
 * 1. A 0-denominator tie reads UNBUILDABLE (never a vacuous PASS).
 * 2. A 99-sample tie (below the >=100 minimum) reads UNBUILDABLE.
 * 3. A 4-replay tie (below the >=5 minimum) reads UNBUILDABLE.
 * 4. A 150-sample, 5-replay tie at 91% agreement reads PASS.
 * 5. The same population at 89% agreement reads KILL.
 *
 * Deliberately imports `classifyTie` from `./messageTiesProbe` directly —
 * that module's DB-touching code (env load, `createDb`, every query) lives
 * inside `main()`, guarded behind the SAME `isMainModule` check
 * `undecidableBatchMint.ts`/`replayDriftCheck.ts` already use, so importing
 * it for its pure exports never opens a database connection, reads
 * `DATABASE_URL`, or calls `process.exit()`. No Postgres touched here —
 * every count below is injected.
 */
import { describe, expect, it } from "vitest";

import {
  AGREEMENT_BAR,
  classifyTie,
  MIN_REPLAYS,
  MIN_SAMPLES,
} from "./messageTiesProbe";

describe("classifyTie", () => {
  it("reads a 0-denominator tie as UNBUILDABLE, never a vacuous PASS", () => {
    const result = classifyTie(0, 0, 0);
    expect(result.verdict).toBe("UNBUILDABLE");
    expect(result.agreementRate).toBeNull();
  });

  it("reads a 99-sample tie as UNBUILDABLE — below the >=100 minimum", () => {
    // Every sample agrees (99/99 = 100%), and it still must not PASS: the
    // minimum is checked BEFORE the ratio, per the plan's own ordering rule.
    const result = classifyTie(99, 99, MIN_REPLAYS);
    expect(MIN_SAMPLES).toBe(100);
    expect(result.verdict).toBe("UNBUILDABLE");
    expect(result.agreementRate).toBeCloseTo(1, 5);
  });

  it("reads a 4-replay tie as UNBUILDABLE — below the >=5 minimum", () => {
    const result = classifyTie(150, 150, 4);
    expect(result.verdict).toBe("UNBUILDABLE");
    expect(result.agreementRate).toBeCloseTo(1, 5);
  });

  it("reads a 150-sample, 5-replay tie at 91% agreement as PASS", () => {
    expect(AGREEMENT_BAR).toBe(0.9);
    const denominator = 150;
    const agreed = Math.round(denominator * 0.91); // 137
    const result = classifyTie(agreed, denominator, MIN_REPLAYS);
    expect(result.verdict).toBe("PASS");
    expect(result.agreementRate).toBeGreaterThanOrEqual(AGREEMENT_BAR);
  });

  it("reads the SAME population at 89% agreement as KILL", () => {
    const denominator = 150;
    const agreed = Math.round(denominator * 0.89); // 134
    const result = classifyTie(agreed, denominator, MIN_REPLAYS);
    expect(result.verdict).toBe("KILL");
    expect(result.agreementRate).toBeLessThan(AGREEMENT_BAR);
    // Both minimums are cleared here — the KILL is a real measured failure,
    // not a minimum-driven UNBUILDABLE wearing a different name.
    expect(denominator).toBeGreaterThanOrEqual(MIN_SAMPLES);
  });
});
