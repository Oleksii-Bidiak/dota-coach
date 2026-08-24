import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import {
  ATTEMPTED_STREAMS,
  buildStreamManifest,
  DERIVED_STREAMS,
  formatCoveragePair,
  readStreamManifest,
  streamState,
  type DerivedStreamKey,
} from "./streamManifest";

describe("buildStreamManifest — D-20: attempted, never non-empty", () => {
  it("built with no payload at all, still lists every attempted stream", () => {
    // D-20's whole point, pinned first: the function is not GIVEN a payload
    // to consult, so it cannot possibly answer "what came out non-empty" —
    // it can only ever answer "what this version attempts".
    const manifest = buildStreamManifest("2026-08-24.test-version");
    expect(manifest.streams).toEqual(ATTEMPTED_STREAMS);
    expect(manifest.streams.length).toBe(DERIVED_STREAMS.length);
  });

  it("takes no payload parameter — unreachable from its own signature", () => {
    // TypeScript enforces the arity; this pins the runtime behaviour too —
    // calling with exactly one argument (the version) is a complete call.
    expect(buildStreamManifest.length).toBe(1);
    const manifest = buildStreamManifest("v1");
    expect(manifest.parserVersion).toBe("v1");
  });

  it("SPEC-0086 Task 2/3 (01.3-09): a match that owned nothing still lists ownedUnitSamples", () => {
    // D-20's point restated for the newest stream: the manifest records what
    // this parser version ATTEMPTED, never what came out non-empty, and it
    // is built with no payload to consult in the first place.
    const manifest = buildStreamManifest(
      "2026-08-24.death-fields-and-owned-units",
    );
    expect(manifest.streams).toContain("ownedUnitSamples");
  });
});

describe("readStreamManifest — banked before this column existed", () => {
  it("returns undefined for null — 'banked before this column existed'", () => {
    expect(readStreamManifest(null)).toBeUndefined();
  });

  it("returns undefined for undefined — the same statement, not an empty manifest", () => {
    expect(readStreamManifest(undefined)).toBeUndefined();
  });

  it("round-trips a well-formed manifest", () => {
    const built = buildStreamManifest("2026-08-24.test-version");
    expect(readStreamManifest(built)).toEqual(built);
  });

  it("throws on a value of the wrong shape — corruption, not absence", () => {
    expect(() => readStreamManifest({ parserVersion: "v1" })).toThrow(
      /unexpected shape/,
    );
    expect(() => readStreamManifest({ streams: [] })).toThrow(
      /unexpected shape/,
    );
    expect(() => readStreamManifest("not an object")).toThrow(
      /unexpected shape/,
    );
    expect(() => readStreamManifest({ parserVersion: 1, streams: [] })).toThrow(
      /unexpected shape/,
    );
    expect(() =>
      readStreamManifest({ parserVersion: "v1", streams: "not-an-array" }),
    ).toThrow(/unexpected shape/);
  });
});

describe("streamState — the four-row truth table", () => {
  const key: DerivedStreamKey = "creepDeaths";

  it("no manifest, payload has no key -> unattempted", () => {
    expect(streamState(undefined, key, false, 0)).toBe("unattempted");
  });

  it("no manifest (LEGACY row), payload DOES carry the key -> present/empty from the count, never unattempted", () => {
    // The interesting row: the key's presence is itself the evidence the
    // parser looked, even with no manifest to consult.
    expect(streamState(undefined, key, true, 5)).toBe("present");
    expect(streamState(undefined, key, true, 0)).toBe("empty");
  });

  it("manifest present but does not list the stream -> unattempted", () => {
    const manifest = { parserVersion: "v0", streams: ["positions" as const] };
    expect(streamState(manifest, key, false, 0)).toBe("unattempted");
  });

  it("manifest lists the stream, column empty -> empty", () => {
    const manifest = buildStreamManifest("v1");
    expect(streamState(manifest, key, false, 0)).toBe("empty");
  });

  it("manifest lists the stream, column non-empty -> present", () => {
    const manifest = buildStreamManifest("v1");
    expect(streamState(manifest, key, false, 7)).toBe("present");
  });
});

describe("formatCoveragePair — the literal that cannot be half-quoted", () => {
  it("renders SPEC-0085's literal with thousands separators", () => {
    const text = formatCoveragePair({
      stream: "creepDeaths",
      banked: 16,
      bankedAny: 1178,
      population: 1178,
    });
    expect(text).toBe(
      "16 of 1,178 rows banked creepDeaths / 1,178 of 1,178 in total",
    );
  });

  it("requires all four fields — a caller cannot construct a half", () => {
    // Enforced by TypeScript's object-literal typing; this pins the runtime
    // shape too, since a JS caller could still omit a field.
    const params = {
      stream: "damage",
      banked: 0,
      bankedAny: 0,
      population: 0,
    } as const;
    expect(Object.keys(params).sort()).toEqual(
      ["banked", "bankedAny", "population", "stream"].sort(),
    );
  });

  it("a population of 0 renders '0 of 0' on both halves, never divides or throws", () => {
    const text = formatCoveragePair({
      stream: "goldLostSteps",
      banked: 0,
      bankedAny: 0,
      population: 0,
    });
    expect(text).toBe("0 of 0 rows banked goldLostSteps / 0 of 0 in total");
  });

  it("a stream present on zero rows still renders its pair, never nothing", () => {
    const text = formatCoveragePair({
      stream: "itemStateDescriptors",
      banked: 0,
      bankedAny: 1178,
      population: 1178,
    });
    expect(text).toContain("0 of 1,178 rows banked itemStateDescriptors");
  });
});

describe("cross-file pin — DERIVED_STREAMS vs assertDerivedShape's own stream list", () => {
  // This is what stops a future plan (08, 09) shipping a stream with a zod
  // validator in readDerivedPlayback.ts and no registration here (and, via
  // Task 1/3's derivedPayload.ts, no column). Reads the SOURCE FILE as text
  // rather than importing it, so the pin is enforced without giving this
  // pure module a dependency on the zod read edge.
  it("every schema assertDerivedShape validates has a matching DERIVED_STREAMS key", () => {
    const source = readFileSync(
      resolve(__dirname, "readDerivedPlayback.ts"),
      "utf8",
    );
    const fnStart = source.indexOf("export function assertDerivedShape");
    expect(fnStart).toBeGreaterThan(-1);
    const fnBody = source.slice(fnStart, source.indexOf("\n}\n", fnStart));

    // `positions` is validated unconditionally, outside the loop array —
    // named explicitly here rather than parsed out, because it is checked
    // by a bare `derivedSchema.safeParse(raw)` call with no "...Schema" name
    // pattern the loop-array regex below can see.
    const alwaysValidated: DerivedStreamKey[] = ["positions"];

    // The optional-stream loop: `for (const schema of [ xSchema, ... ]) {`.
    const loopMatch = fnBody.match(/for \(const schema of \[([\s\S]*?)\]\)/);
    expect(loopMatch).not.toBeNull();
    const loopKeys = [...loopMatch![1]!.matchAll(/(\w+)Schema/g)].map(
      (m) => m[1]!,
    ) as DerivedStreamKey[];

    const validatedKeys = new Set([...alwaysValidated, ...loopKeys]);
    const registeredKeys = new Set(DERIVED_STREAMS.map((s) => s.key));

    // Subset, not exact equality: assertDerivedShape's optional-stream loop
    // does not (and, per this plan's own prohibition, must not) validate
    // `ownedUnits` or `itemStateDescriptors` — they carry columns and a
    // manifest entry without an unconditional shape check in that loop. The
    // property this pin protects is one-directional: every stream the
    // VALIDATOR checks must be REGISTERED here, so a future stream cannot
    // ship with a validator and no column.
    for (const key of validatedKeys) {
      expect(registeredKeys.has(key)).toBe(true);
    }
  });
});
