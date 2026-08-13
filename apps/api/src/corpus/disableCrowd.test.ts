import { describe, expect, it } from "vitest";

import {
  CROWD_BUCKETS,
  coPresentByRadius,
  coPresentByRegion,
  crowdBucketOf,
  emptyCrowdDistribution,
  freshSampleAt,
  isTailDeath,
  livingSampleAt,
  recordCrowd,
  sharesOf,
  verdictOf,
  type FreshSample,
} from "./disableCrowd";

/**
 * §D's thresholds are pre-registered — «fixed here so the data cannot pick
 * them». That promise is only worth something if a change to them fails
 * something, which is what the boundary cases below are for.
 */

const sample = (x: number, y: number, timeSeconds = 100): FreshSample => ({
  timeSeconds,
  x,
  y,
});

describe("freshSampleAt", () => {
  const positions = [
    { timeSeconds: 98, x: 10, y: 10 },
    { timeSeconds: 99, x: 11, y: 11 },
    { timeSeconds: 100, x: 12, y: 12 },
  ];

  it("takes the last sample at or before the moment", () => {
    expect(freshSampleAt(positions, 99.4)).toEqual({
      timeSeconds: 99,
      x: 11,
      y: 11,
    });
  });

  it("refuses a sample older than the parser's emission period", () => {
    // A hero killed at 96 has no sample after it: at 100 the newest is 98,
    // two seconds stale, and reading it would put a corpse in the fight.
    const dead = [{ timeSeconds: 98, x: 10, y: 10 }];

    expect(freshSampleAt(dead, 100)).toBeUndefined();
    expect(freshSampleAt(dead, 98.9)).toEqual({
      timeSeconds: 98,
      x: 10,
      y: 10,
    });
  });

  it("answers nothing before the hero's first sample, and on no stream", () => {
    expect(freshSampleAt(positions, 50)).toBeUndefined();
    expect(freshSampleAt(undefined, 100)).toBeUndefined();
    expect(freshSampleAt([], 100)).toBeUndefined();
  });
});

describe("livingSampleAt — freshness is not the alive test on its own", () => {
  // Samples land on whole seconds, so a hero killed at 99.6 keeps the 99.0
  // sample. At a victim's death at 99.9 it is 0.9 s old — fresh — and the
  // hero is a corpse.
  const positions = [
    { timeSeconds: 98, x: 10, y: 10 },
    { timeSeconds: 99, x: 11, y: 11 },
  ];

  it("rejects a hero who died after their last sample and before the moment", () => {
    expect(freshSampleAt(positions, 99.9)).toBeDefined();
    expect(livingSampleAt(positions, [99.6], 99.9)).toBeUndefined();
  });

  it("keeps a hero whose death is the moment itself — that is the victim", () => {
    expect(livingSampleAt(positions, [99.9], 99.9)).toEqual({
      timeSeconds: 99,
      x: 11,
      y: 11,
    });
  });

  it("keeps a hero who died earlier and has respawned since", () => {
    // The death is before the last sample, so the sample IS post-respawn.
    expect(livingSampleAt(positions, [40], 99.9)).toEqual({
      timeSeconds: 99,
      x: 11,
      y: 11,
    });
  });

  it("is `freshSampleAt` when the hero never died", () => {
    expect(livingSampleAt(positions, [], 99.5)).toEqual(
      freshSampleAt(positions, 99.5),
    );
    expect(livingSampleAt(positions, undefined, 99.5)).toEqual(
      freshSampleAt(positions, 99.5),
    );
  });
});

describe("the two crowd measures", () => {
  // Mid runs along the main diagonal; the corners are the bases. Two points
  // far apart ON the diagonal share a region while being nowhere near each
  // other — which is the whole reason the region model and the rejected
  // proximity model are printed side by side.
  const midLow = sample(90, 90);
  const midHigh = sample(140, 140);
  const jungle = sample(60, 130);

  it("counts region co-presence off the shipped vocabulary", () => {
    expect(coPresentByRegion(midLow, [midHigh, jungle])).toBe(1);
  });

  it("counts radius co-presence, and it disagrees with the region", () => {
    expect(coPresentByRadius(midLow, [midHigh, jungle])).toBe(0);
    expect(coPresentByRadius(midLow, [sample(95, 95)])).toBe(1);
  });

  it("puts a hero exactly on the radius inside it", () => {
    expect(coPresentByRadius(sample(100, 100), [sample(116, 100)])).toBe(1);
    expect(coPresentByRadius(sample(100, 100), [sample(116.1, 100)])).toBe(0);
  });
});

describe("isTailDeath", () => {
  it("is SPEC-0049's `5–10 s` bucket, whose edge is an inclusive upper bound", () => {
    // 5.000 belongs to `2–5 s` there, so it is NOT in the 9.6% being reprinted.
    expect(isTailDeath(5)).toBe(false);
    expect(isTailDeath(5.001)).toBe(true);
    expect(isTailDeath(4.9)).toBe(false);
    expect(isTailDeath(10)).toBe(true);
  });
});

describe("crowdBucketOf", () => {
  it("splits at the spec's own edges", () => {
    expect(crowdBucketOf(0)).toBe("0–1");
    expect(crowdBucketOf(1)).toBe("0–1");
    expect(crowdBucketOf(2)).toBe("2");
    expect(crowdBucketOf(3)).toBe("3+");
    expect(crowdBucketOf(5)).toBe("3+");
  });
});

describe("a distribution", () => {
  it("partitions its deaths — the buckets sum to the denominator", () => {
    const distribution = emptyCrowdDistribution();

    recordCrowd(distribution, 0, 6);
    recordCrowd(distribution, 2, 7);
    recordCrowd(distribution, 4, 8);

    const summed = CROWD_BUCKETS.reduce(
      (total, bucket) => total + distribution.counts[bucket],
      0,
    );
    expect(summed).toBe(distribution.total);
    expect(distribution.disabledSeconds["3+"]).toEqual([8]);
  });
});

describe("verdictOf — §D, pre-registered", () => {
  it("(i) fires at exactly 70% in 3+ with the solo bucket under 15%", () => {
    expect(verdictOf({ threePlusShare: 0.7, soloShare: 0.14 })).toBe(
      "teamfight",
    );
  });

  it("(i) does NOT fire one notch below either half", () => {
    expect(verdictOf({ threePlusShare: 0.69, soloShare: 0.14 })).toBe(
      "neither",
    );
    // 15% exactly is not «under 15%», and 0.15 is also below the 30% that
    // would make it (ii) — so the middle ground is where it lands.
    expect(verdictOf({ threePlusShare: 0.9, soloShare: 0.15 })).toBe("neither");
  });

  it("(ii) fires at exactly 30% in the solo bucket", () => {
    expect(verdictOf({ threePlusShare: 0.5, soloShare: 0.3 })).toBe(
      "solo-catch",
    );
    expect(verdictOf({ threePlusShare: 0.5, soloShare: 0.29 })).toBe("neither");
  });

  it("(iii) is the honest middle, not a nudge toward either side", () => {
    expect(verdictOf({ threePlusShare: 0.6, soloShare: 0.2 })).toBe("neither");
  });

  it("decides nothing on an empty tail", () => {
    expect(verdictOf(sharesOf(emptyCrowdDistribution()))).toBe("neither");
  });
});

describe("sharesOf", () => {
  it("reads the two shares §D votes on", () => {
    const distribution = emptyCrowdDistribution();
    recordCrowd(distribution, 0, 6);
    recordCrowd(distribution, 3, 6);
    recordCrowd(distribution, 4, 6);
    recordCrowd(distribution, 5, 6);

    expect(sharesOf(distribution)).toEqual({
      threePlusShare: 0.75,
      soloShare: 0.25,
    });
  });
});
